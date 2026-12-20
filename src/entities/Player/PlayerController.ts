import { controls } from '../../config/GameConfig'
import { angleDiff, approach, clamp, type Point } from '../../utils/math'
import type { CityPlan } from '../../world/CityPlan'
import type { CollisionWorld } from '../../world/CollisionWorld'

export interface WalkInput { x:number; forward:number; sprint:boolean; jump:boolean }
export type BodyCheck = (point:Point, radius:number) => boolean

/** 固定时间步的角色运动，与渲染解耦，斜向移动也遵守速度上限。 */
export class PlayerController {
  position:Point
  yaw:number
  speed = 0
  phase = 0
  bobTime = 0
  jumpHeight = 0
  verticalSpeed = 0
  private vx = 0
  private vz = 0
  private support = 0
  constructor(readonly plan:CityPlan, readonly world:CollisionWorld) {
    this.position = { ...plan.spawn }
    this.yaw = plan.firstYaw
  }
  reset(at:Point,yaw:number) {
    this.position.x=at.x; this.position.z=at.z
    this.yaw=yaw
    this.vx=this.vz=this.speed=this.jumpHeight=this.verticalSpeed=this.support=0
  }
  get ground() { return Math.max(this.support,this.plan.ground(this.position)) }
  update(dt:number, input:WalkInput, yaw:number, hits:BodyCheck) {
    const len=Math.hypot(input.x,input.forward)
    const rate=(input.sprint ? controls.run : controls.walk)/Math.max(1,len)
    const dx=(Math.sin(yaw)*input.forward+Math.cos(yaw)*input.x)*rate
    const dz=(-Math.cos(yaw)*input.forward+Math.sin(yaw)*input.x)*rate
    if(len>0) this.yaw+=angleDiff(this.yaw,Math.atan2(dx,-dz))*(1-Math.exp(-dt*16))
    const p=this.position, beforeX=p.x, beforeZ=p.z
    const oldFeet=this.ground+this.jumpHeight
    const grounded=this.jumpHeight===0 && !input.jump
    if(input.jump && this.jumpHeight===0) this.verticalSpeed=controls.jump
    this.verticalSpeed-=dt*controls.gravity
    const {floor,ceiling}=this.world.vertical(p,controls.radius,oldFeet)
    const bodyHeight=1.98
    let feet=oldFeet+this.verticalSpeed*dt
    if(feet+bodyHeight>ceiling) {
      feet=ceiling-bodyHeight
      this.verticalSpeed=Math.min(0,this.verticalSpeed)
    }
    feet=Math.max(feet,floor,this.plan.ground(p))
    const acceleration=(grounded ? 36 : 16)*dt
    this.vx=approach(this.vx,dx,acceleration)
    this.vz=approach(this.vz,dz,acceleration)
    const canMove=()=>!this.world.blocked(p,controls.radius,Math.max(feet,this.plan.ground(p)),bodyHeight) && !hits(p,controls.radius)
    p.x+=this.vx*dt
    if (!canMove()) { p.x=beforeX;this.vx=0 }
    p.z+=this.vz*dt
    if (!canMove()) { p.z=beforeZ;this.vz=0 }
    this.plan.constrain(p,controls.radius)
    this.support=this.world.vertical(p,controls.radius,feet).floor
    this.jumpHeight=Math.max(0,feet-this.ground)
    if(grounded && this.jumpHeight<=0.13) this.jumpHeight=0
    if(this.jumpHeight===0) this.verticalSpeed=0
    this.speed=clamp(Math.hypot(p.x-beforeX,p.z-beforeZ)/Math.max(dt,0.00001),0,controls.run)
    this.phase+=this.speed*dt*(this.speed>4.5?1.92:3.15)
    this.bobTime+=dt
  }
}
