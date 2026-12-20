import { Vector3 } from 'three'
import type { App } from '../App'
import { angleDiff, bearing, clamp, distance } from '../utils/math'
import type { Interaction } from '../systems/InteractionSystem'
import type { Result } from '../systems/TaskSystem'
import { Atlas } from './Atlas'
import { DebugPanel } from './DebugPanel'
import { journal } from './TaskPanel'
import { touchControls } from './Touch'
import { icon, type SymbolName } from './icons'
import { layout } from './layout'
import './styles/game.css'

export type Panel='pause'|'journal'|'atlas'|'help'|null
const node=(id:string)=>document.getElementById(id)!
function set(id:string,value:string) {const el=node(id);if(el.textContent!==value) el.textContent=value}
function glyph(id:string,name:SymbolName) {
  const el=node(id)
  if(el.dataset.glyph!==name) {el.innerHTML=icon(name);el.dataset.glyph=name}
}
export const timeOfDay=(hour:number)=>hour<5.5 || hour>=19.4?'夜晚':hour<8?'清晨':hour<16.8?'白天':'黄昏'
const pad=(n:number)=>String(Math.floor(n)).padStart(2,'0')

/** 游戏画面保留即时方向与交互，地图、手册和设置共用暂停状态。 */
export class HUD {
  readonly debug:DebugPanel
  readonly atlas:Atlas
  panel:Panel=null
  private position=new Vector3()
  private timer=0
  private mapTimer=0
  private driving=false
  private toastTimer=0
  private prior:Panel=null
  private root=node('hud')
  constructor(private game:App) {
    this.root.innerHTML=layout
    this.debug=new DebugPanel()
    this.atlas=new Atlas(game)
    touchControls(game.input)
    this.root.addEventListener('click',event=>{
      const el=event.target
      if(!(el instanceof Element)) return
      const action=el.closest('button')?.dataset.action
      if(action) this.action(action)
      else if(el===node('modal')) this.close()
    })
    window.addEventListener('resize',()=>{if(this.panel==='atlas') this.atlas.render()})
    this.updateMission()
    this.mode(false)
  }
  toast(message:string,success=false) {
    const el=node('toast')
    el.className=success?'success':'';el.innerHTML=icon(success?'check':'info');el.append(message);el.hidden=false
    window.clearTimeout(this.toastTimer)
    this.toastTimer=window.setTimeout(()=>{el.hidden=true},success?3600:3200)
  }
  result(result:Result|null) {
    if(!result) return
    this.toast(result.message+(result.reward!==undefined?'　+'+result.reward+' 金币':''),!!result.complete || result.reward!==undefined)
  }
  private action(action:string) {
    const g=this.game
    switch(action) {
      case 'close': this.close();break
      case 'atlas':case 'help':case 'pause':case 'journal': this.open(action);break
      case 'interact':g.usePrompt();break
      case 'zoom-in':this.atlas.zoom(1.5);break
      case 'zoom-out':this.atlas.zoom(1/1.5);break
      case 'locate':this.atlas.zoom(3/this.atlas.map.zoom,true);break
      case 'unpin':this.atlas.clear();break
      case 'hour':g.nextHour();break
      case 'rain':g.toggleRain();break
      case 'quality':g.cycleQuality();break
      case 'debug':this.debug.toggle();break
      case 'rescue':g.rescue();this.open(null);break
    }
    if(this.panel==='pause') this.syncOptions()
  }
  private syncOptions() {
    const g=this.game
    set('hour-option',timeOfDay(g.sky.hour))
    set('rain-option',g.weather.raining?'小雨':'晴朗')
    set('quality-option',g.qualityName)
    set('debug-option',this.debug.active?'显示':'隐藏')
  }
  close() {
    const back=this.prior
    this.prior=null
    this.open(back,false)
  }
  open(next:Panel,remember=true) {
    const {input,engine,tasks,saves}=this.game
    if(remember) this.prior=this.panel==='pause' && next!==null?'pause':null
    this.panel=next
    input.reset();input.active=!next
    if(next) input.unlock()
    node('play-ui').hidden=!!next
    node('modal').hidden=!next
    for(const id of ['pause','help','atlas','journal']) node(id).hidden=id!==next
    if(!next) {
      engine.canvas.focus({preventScroll:true});this.timer=0;this.mapTimer=0
      return
    }
    if(next==='atlas') this.atlas.show()
    else if(next==='journal') journal(tasks,saves.available,(index,action)=>{
      const result=tasks.action(index,action)
      if(!result) return
      this.result(result)
      this.open(null)
    })
    else if(next==='pause') this.syncOptions()
    const sheet=node(next)
    sheet.querySelector('.paper')?.scrollTo(0,0)
    node('modal').tabIndex=-1;node('modal').focus({preventScroll:true})
  }
  updateMission() {
    const {tasks}=this.game,e=tasks.tracked
    const complete=e?.state==='completed'
    const count=tasks.entries.length
    set('mission-kind',!e?'晴湾市':complete?'任务完成':e.state==='failed'?'任务失败':'漫游任务')
    set('mission-no',e?pad(tasks.index+1)+' / '+pad(count):'')
    set('mission-title',e?.task.title??'自由探索')
    set('money',String(tasks.balance))
    node('mission').classList.toggle('done',!!complete || tasks.finished)
    this.timer=0;this.mapTimer=0
  }
  private updateHint() {
    const {tasks,navigation,cars}=this.game,e=tasks.tracked
    let note='漫游任务已全部完成'
    if(navigation.marker) note='导航至 '+navigation.marker.name
    else if(e?.state==='completed') note='按 E 领取 '+e.task.reward+' 金币'
    else if(e?.state==='failed' || e?.state==='available') note='在任务手册中接取'
    else if(e?.task.type==='collect') note='印章 '+tasks.progress+'　'+(navigation.goal?.name??'')
    else if(e?.task.type==='drive_to_point') note=cars.active?'在黄线内停车，按 E 报到':'找到车辆，按 F 上车'
    else if(e) note='跟随金色路标，按 E 签到'
    set('mission-note',note)
  }
  private mode(driving:boolean) {
    this.driving=driving
    node('walking').hidden=driving;node('dash').hidden=!driving
    this.root.classList.toggle('driving',driving)
    const space=this.root.querySelector('[data-touch="Space"]')!
    space.textContent=driving?'刹':'跳'
  }
  private beacon() {
    const {navigation,orbit,engine,focus,city}=this.game,goal=navigation.goal,el=node('beacon')
    if(!goal) {el.hidden=true;return}
    const d=distance(focus,goal)
    el.hidden=d<(goal.kind==='vehicle'?5:2.8)
    if(el.hidden) return
    this.position.set(goal.x,city.plan.ground(goal)+2.4,goal.z).project(engine.camera)
    const x=this.position.x,y=this.position.y
    const w=innerWidth,h=innerHeight
    const dir=angleDiff(orbit.yaw,bearing(focus,goal))
    const behind=this.position.z>1 || Math.abs(dir)>Math.PI/2
    const margin=Math.min(91,w*0.2)
    const edge=behind || Math.abs(x)>1-2*margin/w
    const side=dir>0?1:-1
    const left=edge?w/2+side*(w/2-margin):w*(1+x)/2
    const top=edge?h*0.44:clamp(h*(1-y)/2,Math.min(h*0.38,w<640?136:157),h*0.68)
    el.classList.toggle('edge',edge)
    el.style.left=Math.round(left)+'px';el.style.top=Math.round(top)+'px'
    el.style.setProperty('--bearing',dir+'rad')
    set('distance',Math.round(d)+' m')
    set('beacon-name',goal.name)
  }
  private prompt(prompt:Interaction|null) {
    const el=node('interact')
    el.hidden=!prompt
    if(!prompt) return
    set('prompt-key',prompt.key);node('prompt-key').hidden=!prompt.key
    set('prompt-action',prompt.label)
    el.classList.toggle('tip',!prompt.key)
  }
  update(dt:number) {
    const g=this.game,car=g.cars.active
    if(this.driving!==!!car) this.mode(!!car)
    this.beacon()
    this.timer-=dt;this.mapTimer-=dt
    if(this.timer<=0) {
      this.timer=0.1
      const hour=g.sky.hour,period=timeOfDay(hour)
      set('clock',pad(hour)+':'+pad(hour*60%60))
      set('district',g.city.plan.district(g.focus))
      glyph('weather-icon',g.weather.raining?'rain':period==='夜晚'?'moon':period==='白天'?'sun':'sunset')
      this.updateHint()
      this.prompt(g.interactions.current())
      if(car) {
        set('speed',pad(Math.round(Math.abs(car.speed)*3.6)))
        set('gear',car.speed< -0.1?'R':car.speed>0.1?'D':'P')
        node('meter').style.transform='scaleX('+clamp(Math.abs(car.speed)/28,0,1)+')'
      }
    }
    if(this.mapTimer<=0) {
      this.mapTimer=1/18
      this.atlas.map.render(false,g.focus,g.orbit.yaw)
    }
    this.debug.update(g)
  }
}
