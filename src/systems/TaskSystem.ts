import { controls, type Task } from '../config/GameConfig'
import { distSq, type Point } from '../utils/math'
import type { CityPlan, Site } from '../world/CityPlan'
import type { VehicleController } from '../entities/Vehicle/VehicleController'

export type TaskState = 'available' | 'active' | 'completed' | 'failed' | 'claimed'
export const taskLabels: Record<TaskState,string>={
  available:'未接取',active:'进行中',completed:'已完成',failed:'失败',claimed:'已领取奖励',
}
export interface Entry { task: Task; state: TaskState; stamps: string[] }
export interface Goal extends Point { name: string; kind: 'point'|'landmark'|'bus'|'vehicle'|'custom' }
export interface Snapshot {
  version: 1; tracking: string|null
  entries: {id:string;state:TaskState;stamps:string[]}[]
}
export interface Result { message: string; reward?: number; complete?: boolean }
export type Action = 'start'|'claim'|'abandon'

/** 任务配置是唯一奖励和目标来源，存档只记录状态、印章和追踪项。 */
export class TaskSystem {
  readonly entries: Entry[]
  readonly landmarks: Site[]
  tracked: Entry|null
  selectedStamp: Site|null=null
  onChange=()=>{}
  constructor(readonly plan: CityPlan, saved?: unknown) {
    this.entries=plan.config.tasks.map(task=>({task,state:'available',stamps:[]}))
    this.landmarks=plan.sites.filter(s=>s.kind==='landmark')
    this.tracked=this.entries[0]
    this.tracked.state='active'
    this.restore(saved)
  }
  get balance() { return this.entries.reduce((sum,e)=>sum+(e.state==='claimed'?e.task.reward:0),0) }
  get finished() { return this.entries.every(e=>e.state==='claimed') }
  get index() { return this.tracked ? this.entries.indexOf(this.tracked) : -1 }
  get pending() { return this.entries.filter(e=>e.state==='completed').length }
  get progress() {
    const e=this.tracked
    if(!e) return ''
    return e.task.type==='collect' ? e.stamps.length+' / '+e.task.targetCount : ''
  }
  snapshot(): Snapshot {
    return {version:1,tracking:this.tracked?.task.id??null,
      entries:this.entries.map(e=>({id:e.task.id,state:e.state,stamps:[...e.stamps]}))}
  }
  private restore(data: unknown) {
    const save=data as Partial<Snapshot>|null
    if(save?.version!==1 || !Array.isArray(save.entries)) return
    for (const e of this.entries) {
      const match=save.entries.find(m=>m?.id===e.task.id)
      if (!match || !Object.hasOwn(taskLabels,match.state) || !Array.isArray(match.stamps)) continue
      e.state=match.state
      if(e.task.type==='collect') {
        e.stamps=this.landmarks.filter(s=>match.stamps.includes(s.name)).map(s=>s.name).slice(0,e.task.targetCount)
        if(e.state==='failed' || e.state==='available') e.stamps=[]
        else if (e.stamps.length<e.task.targetCount) e.state='active'
        else if(e.state!=='claimed') e.state='completed'
      }
    }
    this.tracked=this.entries.find(e=>e.task.id===save.tracking && e.state!=='claimed')??this.next()
  }
  private next() {
    for (const state of ['completed','active','available','failed']) {
      const next=this.entries.find(e=>e.state===state)
      if (next) return next
    }
    return null
  }
  /** 接取和切换不会重置已有进度。领过的奖励无法重复领取。 */
  action(index: number, action: Action): Result|null {
    const e=this.entries[index]
    if(!e || e.state==='claimed') return null
    let result: Result
    if (action==='claim') {
      if(e.state!=='completed') return null
      e.state='claimed'
      if (this.tracked===e) {
        this.tracked=this.next()
        if(this.tracked?.state==='available') this.tracked.state='active'
        this.selectedStamp=null
      }
      result={message:this.finished?'晴湾之旅完成，继续自由漫游吧！':'已领取奖励',reward:e.task.reward}
    } else if (action==='abandon') {
      if(e.state!=='active') return null
      e.state='failed';e.stamps=[]
      if(this.tracked===e) this.selectedStamp=null
      result={message:'任务失败，可在任务手册中重新接取'}
    } else {
      if(e.state==='completed') return null
      e.state='active';this.tracked=e;this.selectedStamp=null
      result={message:'正在追踪「'+e.task.title+'」'}
    }
    this.onChange()
    return result
  }

  goal(p: Point, vehicles: VehicleController): Goal|null {
    const e=this.tracked
    if(!e || e.state!=='active') return null
    const t=e.task
    if(t.type==='collect') {
      const sites=this.landmarks.filter(s=>!e.stamps.includes(s.name))
      const site=this.selectedStamp && sites.includes(this.selectedStamp) ? this.selectedStamp :
        sites.reduce<Site|undefined>((a,b)=>!a || distSq(p,b)<distSq(p,a)?b:a,undefined)
      return site?{x:site.x,z:site.z,name:site.name,kind:'landmark'}:null
    }
    if (t.type==='drive_to_point') {
      if(!vehicles.active && vehicles.parked.length) {
        const car=vehicles.parked.reduce((a,b)=>distSq(a,p)<distSq(b,p)?a:b)
        return {x:car.x,z:car.z,name:'可驾驶车辆',kind:'vehicle'}
      }
      return {...t.target,kind:'bus',name:this.plan.nearestSite(t.target,'bus')?.name??t.title}
    }
    return {...t.target,kind:'point',name:this.plan.district(t.target)}
  }
  /** 执行动作前重新检查位置、停车状态与印章，禁止在远处或重复结算。 */
  canInteract(p: Point, car: {speed:number}|null): { label:string; site?:Site }|null {
    const e=this.tracked
    if (!e || e.state!=='active') return null
    const t=e.task
    if(t.type==='collect') {
      if(car) return null
      const site=this.plan.nearestSite(p,'landmark')
      if(!site || distSq(site,p)>controls.interact**2 || e.stamps.includes(site.name)) return null
      return {label:t.action+' · '+site.name,site}
    }
    if(distSq(t.target,p)>t.target.radius**2) return null
    if(t.type==='drive_to_point' && (!car || Math.abs(car.speed)>controls.parkSpeed || Math.abs(t.target.z-p.z)>controls.busHalfDepth)) return null
    if(t.type==='reach_point' && car && Math.abs(car.speed)>controls.parkSpeed) return null
    return {label:t.action}
  }
  interact(p: Point,car: {speed:number}|null): Result|null {
    const action=this.canInteract(p,car),e=this.tracked
    if(!e || !action) return null
    if(action.site) {
      e.stamps.push(action.site.name)
      if(this.selectedStamp===action.site) this.selectedStamp=null
    }
    if(e.task.type!=='collect' || e.stamps.length>=e.task.targetCount) e.state='completed'
    this.onChange()
    if(e.state==='completed') return {message:'已完成「'+e.task.title+'」',complete:true}
    return {message:'已盖章 · '+action.site!.name+'  '+this.progress}
  }
}
