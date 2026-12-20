import { controls, type TrafficConfig } from '../../config/GameConfig'
import { approach, clamp, distance, distSq, offset, type Point } from '../../utils/math'
import type { Bay, CityPlan } from '../../world/CityPlan'
import type { CollisionWorld } from '../../world/CollisionWorld'
import type { BodyCheck } from '../Player/PlayerController'

export interface Vehicle extends Point {
  yaw:number; color:string; speed:number; spin:number; steering:number; brake:boolean; style:number
}
export interface DriveInput { forward:number; x:number; handbrake:boolean }
export const carRadius = 0.96
export const axle = 1.18

/** 用轴向胶囊检测人和车辆，不把整辆车扩大成一个圆。 */
export function touchesCar(car:Pick<Vehicle,'x'|'z'|'yaw'>, p:Point, radius:number) {
  if(distSq(car,p)>(axle+carRadius+radius)**2) return false
  const x=p.x-car.x,z=p.z-car.z, s=Math.sin(car.yaw), c=Math.cos(car.yaw)
  const d=clamp(x*s-z*c,-axle,axle)
  return (x-s*d)**2+(z+c*d)**2 < (carRadius+radius)**2
}
export function carsOverlap(a:Vehicle,b:Vehicle,extra=0) {
  if(distSq(a,b)>(2*(axle+carRadius)+extra)**2) return false
  return touchesCar(b,a,carRadius+extra) || touchesCar(b,offset(a,a.yaw,0,axle),carRadius+extra) ||
    touchesCar(b,offset(a,a.yaw,0,-axle),carRadius+extra) || touchesCar(a,offset(b,b.yaw,0,axle),carRadius+extra) ||
    touchesCar(a,offset(b,b.yaw,0,-axle),carRadius+extra)
}

/** 驾驶物理只负责玩家可用的车辆，AI 的寻路和跟车独立计算。 */
export class VehicleController {
  readonly parked:Vehicle[]
  active:Vehicle|null=null
  impact=0
  private cooldown=0
  private traffic:TrafficConfig['vehicle']
  constructor(readonly plan:CityPlan,readonly world:CollisionWorld) {
    this.traffic=plan.config.traffic.vehicle
    this.parked=plan.bays.map((p:Bay,i)=>({...p,speed:0,spin:0,steering:0,brake:false,style:i%3}))
  }

  nearby(p:Point, radius=controls.enterCar) {
    let near:Vehicle|undefined
    for(const car of this.parked) {
      const dist=distance(car,p)
      if(dist>radius || this.world.cast({...p,y:1.28},{...car,y:1.2},0.05)<1) continue
      if(!near || dist<distance(near,p)) near=car
    }
    return near
  }
  enter(p:Point) {
    if(this.active) return false
    const car=this.nearby(p)
    if(!car) return false
    this.active=car
    return true
  }
  exit(hits:BodyCheck):Point|null {
    const car=this.active
    if(!car || Math.abs(car.speed)>1.25) return null
    for (const [side,forward] of [[-1.72,0],[1.72,0],[-1.8,-1.4],[1.8,-1.4],[0,-3.1],[0,3.1]]) {
      const p=offset(car,car.yaw,side,forward)
      this.plan.constrain(p,controls.radius)
      if (touchesCar(car,p,controls.radius) || hits(p,controls.radius) || this.world.blocked(p,controls.radius)) continue
      if (this.world.cast({...car,y:1.1},{...p,y:1.1},0.2)<1) continue
      car.speed=0;car.steering=0;car.brake=false
      this.active=null
      return p
    }
    return null
  }
  occupied(p:Point,radius:number) { return this.parked.some(v=>touchesCar(v,p,radius)) }
  private blocked(car:Vehicle,hits:BodyCheck) {
    const bounds=this.plan.bounds, pad=this.plan.city.roadWidth*0.5-carRadius
    for (const d of [-axle,0,axle]) {
      const p=offset(car,car.yaw,0,d)
      if (p.x<bounds.l-pad || p.x>bounds.r+pad || p.z<bounds.t-pad || p.z>bounds.b+pad ||
        this.world.blocked(p,carRadius,0.09,1.49) || hits(p,carRadius)) return true
    }
    return this.parked.some(v=>car!==v && carsOverlap(v,car))
  }

  update(dt:number,input:DriveInput,hits:BodyCheck,wet=0) {
    const car=this.active
    if(!car) return
    this.cooldown-=dt
    const cfg=this.traffic, braking=car.speed*input.forward<0
    const friction=1-0.24*wet
    const maxForward=this.plan.isRoad(car)?controls.maxDrive:controls.maxDrive*0.62
    car.brake=input.handbrake || braking || input.forward<0
    if(input.handbrake) car.speed=approach(car.speed,0,dt*cfg.brakeForce*1.55*friction)
    else if(braking) car.speed=approach(car.speed,0,dt*cfg.brakeForce*friction)
    else if(input.forward) {
      const target=input.forward>0 ? maxForward : -controls.reverse
      car.speed=approach(car.speed,target,dt*cfg.acceleration*(input.forward>0?1.14:0.69)*friction)
    } else car.speed=approach(car.speed,0,dt*(1.55+0.048*Math.abs(car.speed)))
    car.steering=approach(car.steering,input.x,dt*(input.x?4.25:6.4))
    const previousYaw=car.yaw, x=car.x, z=car.z
    const turnRate=cfg.turnSpeed/(1+Math.abs(car.speed)*0.049)
    const turn=car.steering*turnRate*clamp(car.speed/5.25,-1,1)*(input.handbrake?1.53:1)*dt
    car.yaw+=turn
    car.x+=Math.sin(car.yaw)*car.speed*dt
    car.z-=Math.cos(car.yaw)*car.speed*dt
    if (this.blocked(car,hits)) {
      car.x=x;car.z=z;car.yaw=previousYaw
      if(this.cooldown<=0 && Math.abs(car.speed)>0.75) {
        this.impact=Math.abs(car.speed);this.cooldown=0.75
      }
      car.speed*=-0.13
      car.brake=true
    }
    car.spin+=car.speed*dt/0.326
  }
}
