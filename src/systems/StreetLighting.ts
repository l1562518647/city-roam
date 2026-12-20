import {
  AdditiveBlending, Color, DataTexture, DynamicDrawUsage, InstancedMesh, LinearFilter,
  MeshBasicMaterial, Object3D, PlaneGeometry, SpotLight, type Camera, type Scene,
} from 'three'
import { distSq, type Point } from '../utils/math'
import type { Vehicle } from '../entities/Vehicle/VehicleController'
import type { CityBatch } from '../world/CityBatch'

function falloff() {
  const size=64, pixels=new Uint8Array(size*size*4)
  for(let i=0;i<size*size;i++) {
    const x=(i%size+0.5)/size*2-1, y=(Math.floor(i/size)+0.5)/size*2-1
    const a=Math.max(0,1-x*x-y*y)
    pixels.set([255,255,255,Math.round(255*a**3)],i*4)
  }
  const tex=new DataTexture(pixels,size,size)
  tex.magFilter=tex.minFilter=LinearFilter
  tex.needsUpdate=true
  return tex
}

const warm=new Color('#ffcb74'), head=new Color('#fff5cc'), red=new Color('#ff4529')

/** 近景光斑与灯晕合成一批，受深度缓冲遮挡。只为玩家车辆使用真实聚光灯。 */
export class StreetLighting {
  private bulbs:InstancedMesh
  private cone=new SpotLight(0xffefd4,0,29,0.51,0.68,1.5)
  private material=new MeshBasicMaterial({map:falloff(),transparent:true,blending:AdditiveBlending,depthWrite:false,fog:false})
  private transform=new Object3D()
  private color=new Color()

  constructor(scene:Scene,private city:CityBatch) {
    const size=city.lamps.length*2+city.plan.city.vehicleCount*2+city.plan.sites.length+3
    this.bulbs=new InstancedMesh(new PlaneGeometry(),this.material,size)
    this.bulbs.frustumCulled=false
    this.bulbs.instanceMatrix.setUsage(DynamicDrawUsage)
    this.bulbs.count=0
    scene.add(this.bulbs,this.cone,this.cone.target)
  }

  private add(x:number,y:number,z:number,w:number,d:number,tint:Color,alpha:number,yaw=0,camera?:Camera) {
    const o=this.transform, m=this.bulbs
    o.position.set(x,y,z);o.scale.set(w,d,1)
    if(camera) o.quaternion.copy(camera.quaternion)
    else o.rotation.set(-Math.PI/2,-yaw,0,'YXZ')
    o.updateMatrix()
    m.setMatrixAt(m.count,o.matrix)
    m.setColorAt(m.count++,this.color.copy(tint).multiplyScalar(alpha))
  }

  update(p:Point,night:number,wet:number,active:Vehicle|null,traffic:Vehicle[],camera:Camera) {
    const m=this.bulbs
    m.count=0
    m.visible=night>0.015
    this.cone.intensity=active?night*135:0
    if(!m.visible) return
    this.material.opacity=night*(0.37+0.1*wet)
    for(const light of this.city.lamps) {
      const d=distSq(light,p)
      if(d>112**2) continue
      this.add(light.x,6.76,light.z,3.8,2.4,warm,0.47,0,camera)
      if(d<80**2) this.add(light.x,0.174,light.z,18,18,warm,0.34)
    }
    for(const door of this.city.plan.sites) {
      if(door.kind==='door' && distSq(door,p)<50**2) this.add(door.x,0.177,door.z,10,16,warm,0.37)
    }
    if(active) {
      const s=Math.sin(active.yaw),c=Math.cos(active.yaw)
      this.cone.position.set(active.x+s*2.15,0.95,active.z-c*2.15)
      this.cone.target.position.set(active.x+s*13,-0.65,active.z-c*13)
      this.add(active.x+6*s,0.197,active.z-6*c,7.8,10.6,head,0.36,active.yaw)
      this.add(active.x-2.5*s,0.206,active.z+2.5*c,4.6,2.7,red,active.brake?1:0.36,active.yaw)
    }
    for(const car of traffic) {
      if(distSq(p,car)>72**2) continue
      const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
      this.add(car.x+5*s,0.057,car.z-5*c,5,8,head,0.27,car.yaw)
      if(car.brake || wet>0.2) this.add(car.x-2.7*s,0.061,car.z+2.7*c,3.9,3,red,car.brake?0.57:0.25,car.yaw)
    }
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor) m.instanceColor.needsUpdate=true
  }
}
