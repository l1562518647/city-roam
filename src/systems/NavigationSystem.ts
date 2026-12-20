import type { VehicleController } from '../entities/Vehicle/VehicleController'
import { distSq, type Point } from '../utils/math'
import type { CityBatch } from '../world/CityBatch'
import { NavigationGrid } from '../world/NavigationGrid'
import type { Goal, TaskSystem } from './TaskSystem'

/** 追踪当前任务，允许从地图临时选点。玩家偏离路径时再重算。 */
export class NavigationSystem {
  goal: Goal|null=null
  marker: Goal|null=null
  route: Point[]=[]
  private foot: NavigationGrid
  private drive: NavigationGrid
  private timer=0
  private driving=false
  private anchor:Point={x:0,z:0}
  constructor(city:CityBatch,readonly tasks:TaskSystem,readonly cars:VehicleController) {
    this.foot=new NavigationGrid(city.plan,city.collision)
    this.drive=new NavigationGrid(city.plan,city.collision,true)
  }
  update(dt:number,p:Point,force=false) {
    if(this.marker && distSq(this.marker,p)<(this.cars.active?5:2.8)**2) this.marker=null
    const target=this.marker??this.tasks.goal(p,this.cars)
    const changed=!target || !this.goal || distSq(target,this.goal)>0.01 || target.kind!==this.goal.kind
    this.goal=target
    if(!target) {this.route.length=0;return}
    this.timer-=dt
    const driving=!!this.cars.active
    if(force || changed || driving!==this.driving || this.timer<=0 && distSq(this.anchor,p)>(driving?6:3)**2) {
      this.anchor.x=p.x;this.anchor.z=p.z
      this.driving=driving;this.timer=0.45
      this.route=(driving?this.drive:this.foot).find(p,target)
    }
    if(this.route.length) {
      this.route[0].x=p.x;this.route[0].z=p.z
      if (this.route.length>2 && distSq(p,this.route[1])<3.2**2) this.route.splice(1,1)
    }
  }
}
