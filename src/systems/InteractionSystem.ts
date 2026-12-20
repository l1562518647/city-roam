import { controls } from '../config/GameConfig'
import { messages } from '../data/dialogue'
import type { PedestrianController } from '../entities/Pedestrian/PedestrianController'
import type { PlayerController } from '../entities/Player/PlayerController'
import type { VehicleController } from '../entities/Vehicle/VehicleController'
import { distSq, type Point } from '../utils/math'
import type { Site } from '../world/CityPlan'
import type { Result, TaskSystem } from './TaskSystem'

export interface Interaction { key: 'E'|'F'|'J'|''; label: string; act?: ()=>Result|null }

/** 只提供当前位置真正可执行的交互。任务优先于闲聊、普通地标和车辆说明。 */
export class InteractionSystem {
  constructor(readonly tasks:TaskSystem,readonly player:PlayerController,
    readonly vehicles:VehicleController,readonly people:PedestrianController) {}

  private visible(a:Point,b:Point) {
    return this.player.world.cast({...a,y:1.28},{...b,y:1.28},0.04)>=1
  }
  private visit(door:Site, inside:boolean): Result {
    const at={x:door.x+(inside?-1.6:2.28),z:door.z}
    if(this.player.world.blocked(at,controls.radius) || this.vehicles.occupied(at,controls.radius) || this.people.occupied(at,controls.radius))
      return {message:'门口有人或车辆挡路，请稍等片刻'}
    this.player.reset(at,inside?-Math.PI/2:Math.PI/2)
    return {message:inside?'回到云杉商业街':door.name+' · '+door.info}
  }
  current(): Interaction|null {
    const {tasks,vehicles,player}=this
    const car=vehicles.active, p=car??player.position, entry=tasks.tracked
    if(!car && player.jumpHeight>0.05) return null
    if (entry && entry.state==='completed') return {key:'E',label:'领取奖励　+'+entry.task.reward,act:()=>tasks.action(tasks.index,'claim')}
    const offer=tasks.canInteract(p,car)
    if(offer && (!offer.site || this.visible(p,offer.site))) {
      return {key:'E',label:offer.label,act:()=>tasks.interact(p,car)}
    }
    if (car) {
      if(entry?.state==='active') {
        const t=entry.task
        if(t.type==='drive_to_point' && distSq(p,t.target)<(t.target.radius+4)**2)
          return {key:'',label:Math.abs(p.z-t.target.z)>controls.busHalfDepth?'驶入站前的黄色停车区':'按住空格，停稳后报到'}
        if(t.type==='collect' && tasks.landmarks.some(l=>!entry.stamps.includes(l.name) && distSq(l,p)<7**2))
          return {key:'F',label:'停稳下车，再步行盖章'}
      }
      return Math.abs(car.speed)<1.25 ? {key:'F',label:'下车'} : null
    }
    const plan=player.plan
    for(const s of plan.sites) {
      if(distSq(p,s)>controls.interact**2 || !this.visible(p,s)) continue
      if(s.kind==='door') {
        const inside=p.x>s.x+0.12
        return {key:'E',label:(inside?'离开':'进入')+s.name,act:()=>this.visit(s,inside)}
      }
      return {key:'E',label:'查看'+s.name,act:()=>({message:s.name+' · '+s.info})}
    }
    const npc=this.people.nearby(p,controls.conversation)
    if(npc && this.visible(p,npc.position)) {
      const name=messages.names[npc.id%messages.names.length]
      const stage=entry?.task.type
      const tips=stage==='collect'?messages.stamp:stage==='drive_to_point'?messages.drive:stage==='reach_point'?messages.street:messages.roaming
      return {key:'E',label:'与'+name+'交谈',act:()=>{
        npc.talking=4
        return {message:name+'　“'+tips[npc.id%tips.length]+'”'}
      }}
    }
    if(vehicles.nearby(p)) return {key:'F',label:'上车'}
    if(entry && entry.state!=='active') return {key:'J',label:'查看任务手册'}
    return null
  }
}
