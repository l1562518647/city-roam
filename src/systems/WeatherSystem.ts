import { BufferAttribute, BufferGeometry, DynamicDrawUsage, LineBasicMaterial, LineSegments, type Scene } from 'three'
import type { WeatherConfig } from '../config/GameConfig'
import { ObjectPool } from '../core/ObjectPool'
import { approach, Random, wrap, type Point } from '../utils/math'

interface Drop extends Point { y:number; rate:number }

/** 玩家周围的雨丝循环通过同一个缓冲区。停雨后路面逐渐干燥。 */
export class WeatherSystem {
  raining:boolean
  wet:number
  rain:number
  readonly pool:ObjectPool<Drop>
  private geometry=new BufferGeometry()
  private material=new LineBasicMaterial({color:'#d3f5ff',transparent:true,opacity:0.55,depthWrite:false})
  private drops=new LineSegments(this.geometry,this.material)
  private buffer:BufferAttribute
  private r:Random
  private last:Point={x:0,z:0}
  private width=46
  private height=20
  constructor(scene:Scene,readonly cfg:WeatherConfig,seed:number) {
    const r=this.r=new Random(seed+68)
    this.raining=cfg.raining;this.wet=this.rain=+cfg.raining
    this.pool=new ObjectPool(cfg.rainCount,()=>({x:r.next()*this.width,z:r.next()*this.width,y:r.next()*this.height,rate:r.between(0.83,1.24)}))
    this.buffer=new BufferAttribute(new Float32Array(cfg.rainCount*6),3).setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('position',this.buffer)
    this.drops.frustumCulled=false
    this.drops.visible=false
    scene.add(this.drops)
  }
  update(dt:number,p:Point,indoor=false) {
    this.rain=approach(this.rain,+this.raining,dt*0.8)
    this.wet=approach(this.wet,+this.raining,dt*(this.raining?0.34:0.14))
    this.pool.resize(indoor?0:this.cfg.rainCount*this.rain)
    this.drops.visible=this.pool.active>0
    if(!this.drops.visible) return
    const deltaX=p.x-this.last.x, deltaZ=p.z-this.last.z
    const wind=this.cfg.windSpeed
    this.drops.position.set(p.x-this.width/2,0,p.z-this.width/2)
    this.last.x=p.x;this.last.z=p.z
    for(let i=0;i<this.pool.active;i++) {
      const d=this.pool.items[i]
      d.y-=dt*this.cfg.rainSpeed*d.rate
      if(d.y<=0) {
        d.y+=this.height
        d.x=this.r.next()*this.width;d.z=this.r.next()*this.width
      }
      d.x=wrap(d.x+dt*wind*d.rate-deltaX,this.width)
      d.z=wrap(d.z-deltaZ,this.width)
      this.buffer.setXYZ(2*i,d.x,d.y,d.z)
      this.buffer.setXYZ(2*i+1,d.x+wind*0.033,d.y-this.cfg.rainSpeed*0.033*d.rate,d.z)
    }
    this.geometry.setDrawRange(0,this.pool.active*2)
    this.buffer.clearUpdateRanges()
    this.buffer.addUpdateRange(0,this.pool.active*6)
    this.buffer.needsUpdate=true
    this.material.opacity=(0.25+0.34*this.rain)
  }
}
