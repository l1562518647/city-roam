import { angleDiff, approach, clamp, distSq, lerp, Random, TAU, type Point } from '../../utils/math'
import { dx, dz, type TrafficLightSystem } from '../../world/TrafficLightSystem'
import type { Outfit, Walker } from '../Player/CharacterAnimation'
import { touchesCar, type Vehicle } from '../Vehicle/VehicleController'
import { walkNetwork, type WalkLink } from './PedestrianPath'

export interface Pedestrian extends Walker {
  id: number; outfit: Outfit; link: WalkLink; along: number; pace: number
  wait: 'signal'|'car'|'person'|'talk'|'none'; blockedTime: number; talking: number
}
const shirts=['#f16646','#419ba1','#7c84d3','#f9ce5c','#ff9978','#3c6594','#e1e8d5','#60af77','#6e5b94','#f0a4b9']
const hair=['#312532','#8b5134','#32211b','#e7ad58','#624036','#dbd1c5']
const skin=['#f4b680','#a56c4d','#ffce99','#ce8b5b','#8b5740']
const pants=['#27354a','#43627e','#91463b','#356265','#bea782']
const radius=0.32

/** 在两侧人行道及斑马线上行走。靠右错身，在转角逐渐并回共同节点。 */
function position(link: WalkLink, along: number, out: Point) {
  const t=clamp(along/link.length,0,1)
  const right=0.41*Math.min(1,along*0.7,(link.length-along)*0.7)
  out.x=lerp(link.from.x,link.to.x,t)-dz[link.dir]*right
  out.z=lerp(link.from.z,link.to.z,t)+dx[link.dir]*right
}

export class PedestrianController {
  readonly walkers: Pedestrian[]=[]
  readonly stats={crossed:0, avoided:0}
  private network
  private paths: WalkLink[]
  private random
  private cfg
  private range: number
  private center: Point
  private point: Point={x:0,z:0}
  private probe: Point={x:0,z:0}
  private refresh=0
  private nearbyCars: Vehicle[]=[]

  constructor(readonly lights: TrafficLightSystem, readonly parked: Vehicle[], readonly cars: Vehicle[]) {
    const {city,config,spawn}=lights.plan
    this.cfg=config.traffic.pedestrian
    this.range=config.traffic.maxVisibleDistance
    this.network=walkNetwork(lights)
    this.center={...spawn}
    this.paths=this.network.links
    this.nearbyPaths(spawn)
    const r=this.random=new Random(city.seed+301)
    for(let i=0;i<city.pedestrianCount;i++) {
      const outfit={shirt:r.pick(shirts),hair:r.pick(hair),skin:r.pick(skin),pants:r.pick(pants),
        shoes:r.pick(['#fef6df','#22262f','#763b2a']),scale:r.between(0.85,1.04),cap:r.next()<0.21?r.pick(shirts):undefined}
      const w:Pedestrian={id:i,outfit,position:{x:0,z:0},speed:0,phase:r.next()*TAU,jumpHeight:0,bobTime:r.next()*TAU,
        ground:0.12,yaw:0,link:this.paths[0],along:0,pace:r.between(0.78,1.25),wait:'none',blockedTime:0,talking:0}
      if(this.place(w,spawn,true)) this.walkers.push(w)
    }
  }
  private nearbyPaths(p: Point) {
    this.center.x=p.x;this.center.z=p.z
    this.paths=this.network.links.filter(l=>distSq(l.from,p)<(this.range+this.lights.plan.city.blockSize)**2)
  }
  private place(w: Pedestrian, focus: Point, first=false) {
    for(let i=0;i<90;i++) {
      const path=this.random.pick(this.paths), along=this.random.between(1,path.length-1)
      position(path,along,this.probe)
      const d=distSq(focus,this.probe)
      if(d>(this.range+(i>45?20:0))**2 || d<(first?6:Math.min(110,this.range*0.68))**2) continue
      if(this.walkers.some(v=>v!==w && distSq(this.probe,v.position)<1.8**2)) continue
      if(this.parked.some(v=>touchesCar(v,this.probe,0.6)) || this.cars.some(v=>touchesCar(v,this.probe,0.6))) continue
      w.link=path;w.along=along;w.wait='none';w.blockedTime=0;w.talking=0;w.ground=0.12
      w.yaw=w.link.dir*Math.PI/2;w.speed=this.cfg.walkSpeed*w.pace
      position(path,along,w.position)
      return true
    }
    return false
  }
  nearby(p: Point, max: number) {
    let nearest:Pedestrian|undefined, best=max*max
    for (const w of this.walkers) {
      const d=distSq(p,w.position)
      if (d<best && !w.link.crossing) { nearest=w;best=d }
    }
    return nearest
  }
  occupied(p: Point, r: number) { return this.walkers.some(w=>distSq(w.position,p)<(radius+r)**2) }

  private select(w: Pedestrian, next: WalkLink) {
    w.along=0; w.link=next; w.blockedTime=0
  }
  private depart(w: Pedestrian) {
    const link=w.link, choices=link.to.links.filter(l=>l!==link.reverse && !(link.crossing && l.crossing))
    this.select(w,this.random.pick(choices))
  }

  /** 只有尚未离开安全岛时需要查灯，正在过街的行人继续前行。 */
  update(dt: number, focus: Point, player: Point|null) {
    if(distSq(focus,this.center)>25**2) this.nearbyPaths(focus)
    this.refresh-=dt
    for (const w of this.walkers) {
      const away=distSq(w.position,focus)
      if (this.refresh<=0 && away>(this.range+6)**2 && this.place(w,focus)) {this.refresh=0.066;continue}
      if (away>(this.range+12)**2) continue
      const l=w.link, p=w.position
      const rate=(l.crossing?this.cfg.crosswalkSpeed:this.cfg.walkSpeed)*w.pace
      const prev=w.wait
      w.wait='none'; w.bobTime+=dt
      if (w.talking>0 && player && distSq(p,player)<16) {
        w.talking-=dt
        w.wait='talk'
      } else if(l.crossing && !w.along && !this.lights.canWalk(l.from.junction,l.dir,l.length/rate)) w.wait='signal'
      const next=Math.min(l.length,w.along+rate*dt)
      position(l,next,this.point)
      if(w.wait==='none') {
        const cars=this.nearbyCars
        cars.length=0
        const range=(this.cfg.avoidanceRadius+6)**2
        for (const car of this.parked) if(distSq(car,p)<range) cars.push(car)
        for (const car of this.cars) if(distSq(car,p)<range) cars.push(car)
        position(l,Math.min(l.length,next+Math.min(this.cfg.avoidanceRadius,1.15)),this.probe)
        for (const car of cars) {
          if(touchesCar(car,this.point,0.46) || touchesCar(car,this.probe,0.45)) {
            w.wait='car';break
          }
        }
        if (player && distSq(this.point,player)<0.8**2) w.wait='person'
        for(const other of this.walkers) {
          if (w===other || distSq(this.point,other.position)>=0.68**2) continue
          if (distSq(this.point,other.position)<distSq(p,other.position)) { w.wait='person';break }
        }
      }
      const yaw=w.wait==='talk'?Math.atan2(focus.x-p.x,p.z-focus.z):l.dir*Math.PI/2
      w.yaw+=angleDiff(w.yaw,yaw)*Math.min(1,dt*11)
      w.speed=approach(w.speed,w.wait==='none'?rate:0,dt*9)
      if(w.wait==='none') {
        w.blockedTime=0
        w.along=next;p.x=this.point.x;p.z=this.point.z
        w.ground=this.lights.plan.ground(p)
        w.phase+=rate*dt*3.45
        if (next>=l.length) {
          if(l.crossing) this.stats.crossed++
          this.depart(w)
        }
      } else if (w.wait==='person' || w.wait==='car') {
        if (prev!==w.wait && w.wait==='car') this.stats.avoided++
        w.blockedTime+=dt
        if (w.blockedTime>2+w.id%4*0.25) {
          if(l.crossing && !w.along) this.select(w,this.random.pick(l.from.links.filter(a=>!a.crossing)))
          else { w.link=l.reverse;w.along=l.length-w.along;w.blockedTime=0 }
        }
      }
    }
  }
}
