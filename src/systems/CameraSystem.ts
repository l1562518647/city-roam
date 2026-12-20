import { type PerspectiveCamera, Vector3 } from 'three'
import { controls } from '../config/GameConfig'
import { angleDiff, clamp, lerp, type Point } from '../utils/math'
import type { CollisionWorld } from '../world/CollisionWorld'
import type { InputSystem } from './InputSystem'

/** 第三人称轨道相机。靠墙立即向前收，离墙再平滑拉远。 */
export class CameraSystem {
  yaw = 0
  pitch = 0.134
  zoom = controls.camera
  shake = 0
  private arm = controls.camera
  private lookTimer = 0
  private y = 1.9
  private focus = new Vector3()
  private target = new Vector3()
  close = false
  get distance() { return this.arm }
  constructor(readonly camera:PerspectiveCamera, readonly world:CollisionWorld) {}

  rotate(input:InputSystem, dt:number) {
    const x=input.mouseX*controls.sensitivity+(+input.held('ArrowRight')-+input.held('ArrowLeft'))*dt*2.26
    const y=input.mouseY*controls.sensitivity+(+input.held('ArrowDown')-+input.held('ArrowUp'))*dt*1.48
    if (Math.abs(x)+Math.abs(y)>0) this.lookTimer=1.45
    this.yaw+=x
    this.pitch=clamp(this.pitch+y,-0.32,1.13)
    this.zoom=clamp(this.zoom+input.scroll*0.63,controls.zoomMin,controls.zoomMax)
    input.clearLook()
    this.lookTimer-=dt
  }

  update(dt:number,p:Point,feet:number,car?:{yaw:number;speed:number}) {
    if(car && this.lookTimer<=0 && Math.abs(car.speed)>0.1) {
      this.yaw+=angleDiff(this.yaw,car.yaw)*(1-Math.exp(-dt*5.4))
      this.pitch=lerp(this.pitch,0.215,1-Math.exp(-dt*3.8))
    }
    const aspect=this.camera.aspect
    const distance=(this.zoom+(car?2.95:0))*(aspect<0.92 ? 1.13:1)
    const desired=feet+(car?1.62:1.78)-(this.zoom<4?0.27:0)
    this.y=lerp(this.y,desired,dt===0?1:1-Math.exp(-dt*17.5))
    this.focus.set(p.x,this.y,p.z)
    const pitch=Math.max(this.pitch,Math.asin(clamp((0.38-this.y)/distance,-1,1)))
    const horizontal=Math.cos(pitch)*distance
    this.target.set(p.x-Math.sin(this.yaw)*horizontal,this.y+Math.sin(pitch)*distance,p.z+Math.cos(this.yaw)*horizontal)
    const available = this.world.cast(this.focus,this.target,0.21)*distance
    this.arm=Math.min(available,lerp(this.arm,available,dt===0?1:1-Math.exp(-dt*8.2)))
    this.close=this.arm<(car?1.95:0.72)
    const fraction=Math.max(0.006,this.arm/distance)
    this.camera.position.lerpVectors(this.focus,this.target,fraction)
    this.shake=Math.max(0,this.shake-dt*0.73)
    if(this.shake>0) this.camera.position.y+=this.shake*Math.sin(performance.now()/17)
    this.camera.lookAt(this.focus)
    const fov=55+(car?2+Math.abs(car.speed)*0.21:0)
    this.camera.fov=lerp(this.camera.fov,fov,1-Math.exp(-dt*5))
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }
}
