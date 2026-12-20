import type { Engine } from './core/Engine'
import type { CityBatch } from './world/CityBatch'
import { VehicleController, touchesCar } from './entities/Vehicle/VehicleController'
import { drawCar } from './entities/Vehicle/VehicleModel'
import { distSq, offset, type Point } from './utils/math'
import { controls } from './config/GameConfig'
import { InputSystem } from './systems/InputSystem'
import { CameraSystem } from './systems/CameraSystem'
import { DayNightSystem } from './systems/DayNightSystem'
import { PlayerController } from './entities/Player/PlayerController'
import { drawWalker, tourist } from './entities/Player/CharacterAnimation'
import { ActorBatch } from './entities/ActorBatch'
import { AIVehicleController } from './entities/Vehicle/AIVehicleController'
import { PedestrianController } from './entities/Pedestrian/PedestrianController'
import { InteractionSystem } from './systems/InteractionSystem'
import { TaskSystem } from './systems/TaskSystem'
import { NavigationSystem } from './systems/NavigationSystem'
import { SaveSystem } from './systems/SaveSystem'
import { WeatherSystem } from './systems/WeatherSystem'
import { StreetLighting } from './systems/StreetLighting'
import { Wayfinder } from './systems/Wayfinder'
import { HUD, timeOfDay } from './ui/HUD'

/** 固定逻辑时步，慢帧时补算物理，渲染帧只提交一次实例数据。 */
export class App {
  readonly input:InputSystem
  readonly orbit:CameraSystem
  readonly player:PlayerController
  readonly sky:DayNightSystem
  readonly actors:ActorBatch
  readonly cars:VehicleController
  readonly traffic:AIVehicleController
  readonly people:PedestrianController
  readonly tasks:TaskSystem
  readonly navigation:NavigationSystem
  readonly interactions:InteractionSystem
  readonly weather:WeatherSystem
  readonly lighting:StreetLighting
  readonly saves=new SaveSystem()
  readonly hud:HUD
  private guide:Wayfinder
  private remainder=0
  private quality=0
  private impactNotice=0

  constructor(readonly engine:Engine, readonly city:CityBatch) {
    const {plan,collision}=city
    this.input=new InputSystem(engine.canvas)
    this.orbit=new CameraSystem(engine.camera,collision)
    this.orbit.yaw=plan.firstYaw
    this.player=new PlayerController(plan,collision)
    this.cars=new VehicleController(plan,collision)
    this.traffic=new AIVehicleController(city.lights,this.cars.parked)
    this.people=new PedestrianController(city.lights,this.cars.parked,this.traffic.cars)
    this.sky=new DayNightSystem(engine.scene,plan.config)
    this.weather=new WeatherSystem(engine.scene,plan.config.weather,plan.city.seed)
    this.lighting=new StreetLighting(engine.scene,city)
    this.actors=new ActorBatch(engine.scene,plan.bays.length+plan.city.vehicleCount,plan.city.pedestrianCount+1)
    this.tasks=new TaskSystem(plan,this.saves.load())
    this.navigation=new NavigationSystem(city,this.tasks,this.cars)
    this.interactions=new InteractionSystem(this.tasks,this.player,this.cars,this.people)
    this.guide=new Wayfinder(engine.scene,plan)
    this.hud=new HUD(this)
    this.tasks.onChange=()=>{
      this.saves.save(this.tasks.snapshot())
      this.navigation.marker=null
      this.navigation.update(0,this.focus,true)
      this.hud.updateMission()
    }
    this.input.onEscape=()=>{if(this.paused) this.hud.close();else this.hud.open('pause')}
    this.input.onBlur=()=>{if(!this.paused) this.hud.open('pause')}
  }
  get focus() { return this.cars.active ?? this.player.position }
  get paused() { return this.hud.panel!==null }
  get qualityName() { return ['精细','均衡','流畅'][this.quality] }
  cycleQuality() {
    this.quality=(this.quality+1)%3
    this.engine.quality([1.6,1,0.8][this.quality],this.quality!==2)
  }
  nextHour() {
    const h=this.sky.hour
    this.sky.hour=h>=19.4 || h<5.5?6.7:h<8?10.3:h<16.8?18.1:21.5
    this.sky.update(0,this.focus,this.weather.wet)
    if(!this.paused) this.hud.toast('晴湾市 · '+timeOfDay(this.sky.hour))
  }
  toggleRain() {
    this.weather.raining=!this.weather.raining
    if(!this.paused) this.hud.toast(this.weather.raining?'开始下雨，路面湿滑':'雨停了，路面正在变干')
  }
  private carHits = (p:Point,radius:number)=>this.traffic.occupied(p,radius) || this.people.occupied(p,radius)
  private playerHits = (p:Point,radius:number)=>this.cars.occupied(p,radius) || this.carHits(p,radius)

  /** 回到附近无障碍的人行道，保留印章与金币，尽量将受困车辆放回原车位。 */
  rescue() {
    const {plan,collision}=this.city, car=this.cars.active
    if(car) {
      const bay=plan.bays[this.cars.parked.indexOf(car)]
      const occupied=[-1.18,0,1.18].some(d=>{
        const p=offset(bay,bay.yaw,0,d)
        return this.carHits(p,1) || this.cars.parked.some(v=>v!==car && touchesCar(v,p,1))
      })
      if(!occupied) Object.assign(car,bay)
      car.speed=car.steering=0;car.brake=false
      this.cars.active=null
    }
    for(let i=0;i<48;i++) {
      const p=offset(plan.spawn,0,(i%4)*0.64,Math.floor((i+1)/2)*(i%2?1:-1)*0.82)
      if(collision.blocked(p,controls.radius) || this.playerHits(p,controls.radius)) continue
      this.player.reset(p,plan.firstYaw);break
    }
    this.orbit.yaw=plan.firstYaw;this.orbit.pitch=0.134;this.orbit.zoom=controls.camera
    this.hud.toast('已返回云杉商业街，任务进度已保留')
  }
  private toggleVehicle() {
    const car=this.cars.active
    if(car) {
      const at=this.cars.exit(this.playerHits)
      if(at) {this.player.reset(at,this.orbit.yaw);this.orbit.pitch=0.134}
      else this.hud.toast(Math.abs(car.speed)>1.25?'先按空格停稳，再下车':'周围空间不足，请挪动车辆')
    } else if(this.player.jumpHeight===0 && this.cars.enter(this.player.position)) {
      this.orbit.yaw=this.cars.active!.yaw
      this.orbit.pitch=0.215
    } else this.hud.toast('靠近停放的车辆，按 F 上车')
  }
  usePrompt() {
    if(this.paused) return
    const prompt=this.interactions.current()
    if(prompt?.key==='F') this.toggleVehicle()
    else if(prompt?.key==='J') this.hud.open('journal')
    else if(prompt?.act) {
      const lastX=this.player.position.x
      this.hud.result(prompt.act())
      if(this.player.position.x!==lastX) {
        this.orbit.yaw=this.player.yaw;this.orbit.pitch=0.11
      }
    }
  }
  private commands() {
    const input=this.input, panel=this.hud.panel
    const map=input.take('KeyM') || input.take('Tab')
    const next=map?'atlas':input.take('KeyJ')?'journal':input.take('KeyH')?'help':input.take('KeyP')?'pause':null
    if(next) {
      if(next===panel) this.hud.close();else this.hud.open(next)
      return
    }
    if(input.take('F3')) this.hud.debug.toggle()
    if(panel) return
    if(input.take('KeyT')) this.nextHour()
    if(input.take('KeyR')) this.toggleRain()
    if(input.take('KeyF')) this.toggleVehicle()
    if(input.take('KeyE')) this.usePrompt()
  }
  private step(dt:number) {
    if(this.cars.active) {
      this.input.take('Space')
      this.cars.update(dt,{...this.input.axes,handbrake:this.input.held('Space')},this.carHits,this.weather.wet)
      if(this.cars.impact>0) {
        this.orbit.shake=Math.min(0.22,this.cars.impact/52)
        if(this.cars.impact>4 && this.impactNotice<=0) {this.hud.toast('发生碰撞，请减速');this.impactNotice=2.5}
        this.cars.impact=0
      }
    } else this.player.update(dt,this.input.walk,this.orbit.yaw,this.playerHits)
    const player=this.cars.active?null:this.player.position
    this.city.lights.update(dt)
    this.traffic.update(dt,this.focus,this.people.walkers,player,this.weather.wet)
    this.people.update(dt,this.focus,player)
  }
  private drawActors() {
    const p=this.focus,car=this.cars.active
    this.actors.begin()
    const range=this.city.plan.config.traffic.maxVisibleDistance**2
    this.city.lights.draw(this.actors,p)
    for(const group of [this.cars.parked,this.traffic.cars]) for(const v of group) {
      const d=distSq(v,p)
      if(d>range || this.orbit.close && car===v) continue
      drawCar(this.actors,v,this.city.plan.ground(v)+0.02,this.sky.night,d<625?2:d<6400?1:0,car===v)
    }
    for (const walker of this.people.walkers) {
      const d=distSq(walker.position,p)
      if (d<=range) drawWalker(this.actors,walker,walker.outfit,d<2400?1:0)
    }
    if(!car && !this.orbit.close) drawWalker(this.actors,this.player,tourist)
    this.actors.end()
  }
  readonly frame=(dt:number)=>{
    this.commands()
    if(this.paused) return false
    this.impactNotice-=dt
    this.orbit.rotate(this.input,dt)
    this.remainder+=dt
    while(this.remainder>=controls.timestep) {
      this.step(controls.timestep)
      this.remainder-=controls.timestep
    }
    const p=this.focus, car=this.cars.active
    this.orbit.update(dt,p,car?this.city.plan.ground(p):this.player.ground+this.player.jumpHeight,car??undefined)
    const indoor=this.city.plan.sites.some(s=>s.kind==='door' && p.x>s.x && p.x<s.x+6.7 && Math.abs(p.z-s.z)<10)
    this.weather.update(dt,p,indoor)
    this.sky.update(dt,p,this.weather.wet)
    this.city.update(p,this.sky.night,this.weather.wet,this.orbit.distance)
    this.lighting.update(p,this.sky.night,this.weather.wet,car,this.traffic.cars,this.engine.camera)
    this.navigation.update(dt,p)
    this.guide.update(dt,this.navigation.goal)
    this.drawActors()
    this.hud.update(dt)
    return true
  }
}
