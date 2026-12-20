import { Color, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three'
import type { Goal } from './TaskSystem'
import type { CityPlan } from '../world/CityPlan'
import { TAU } from '../utils/math'

/** 标记实际可达位置，内环缓缓扩散，外环分段旋转。 */
export class Wayfinder {
  private group=new Group()
  private halo=new MeshBasicMaterial({color:0xffd039,side:DoubleSide,transparent:true,depthWrite:false})
  private rim=new MeshBasicMaterial({color:0xffdf5a,side:DoubleSide,transparent:true,depthWrite:false})
  private wave=new Mesh(new RingGeometry(0.86,1.06,48),this.halo)
  private gold=new Color('#ffcb28')
  private teal=new Color('#3af2d7')
  private t=0
  constructor(scene:Scene,private plan:CityPlan) {
    this.group.rotation.x=-Math.PI/2
    this.group.add(this.wave)
    for(let k=0;k<8;k++) this.group.add(new Mesh(new RingGeometry(1.77,1.94,10,1,k*TAU/8,TAU/9),this.rim))
    scene.add(this.group)
  }
  update(dt:number,goal:Goal|null) {
    this.t+=dt
    this.group.visible=!!goal
    if(!goal) return
    this.group.position.set(goal.x,this.plan.ground(goal)+0.1,goal.z)
    this.group.rotation.z=this.t*0.28
    this.rim.color.copy(goal.kind==='custom'?this.teal:this.gold)
    this.halo.color.copy(this.rim.color)
    const phase=this.t*0.66%1
    this.wave.scale.setScalar(0.72+phase*1.12)
    this.halo.opacity=(1-phase)*0.85
    this.rim.opacity=0.92
  }
}
