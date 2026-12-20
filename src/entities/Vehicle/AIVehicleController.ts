import { approach, clamp, distSq, Random, type Point } from '../../utils/math'
import type { TrafficLightSystem } from '../../world/TrafficLightSystem'
import { carsOverlap, touchesCar, type Vehicle } from './VehicleController'
import { sampleRoute, VehiclePath, type Route } from './VehiclePath'

export type WaitReason = 'red' | 'junction' | 'car' | 'walker' | 'none'
export interface TrafficCar extends Vehicle {
  route: Route; along: number; cruise: number; wait: WaitReason; idle: number; committed: boolean
}
const paints = ['#da5453','#55baca','#4469a3','#fbebc8','#359c80','#e68c4e','#d6dde2','#53667a','#f2c44c','#b0799e']
export interface WalkerBody { position: Point }

/** 固定规模的车队。接近路口先让行再进入，进入后继续清空路口。 */
export class AIVehicleController {
  readonly paths: VehiclePath
  readonly cars: TrafficCar[]=[]
  readonly stats={stops:0, turns:0, passed:0, recovered:0}
  private random: Random
  private cfg
  private range: number
  private nearby: Vehicle[]=[]
  private people: Point[]=[]
  private probe: Vehicle={x:0,z:0,yaw:0,speed:0,brake:false,steering:0,spin:0,style:0,color:''}
  private lanes
  private center: Point
  private refresh=0

  constructor(readonly lights: TrafficLightSystem, readonly parked: Vehicle[]) {
    const {city,config,spawn}=lights.plan
    this.cfg=config.traffic.vehicle
    this.range=config.traffic.maxVisibleDistance
    this.random=new Random(city.seed+213)
    this.paths=new VehiclePath(lights)
    this.lanes=this.paths.lanes
    this.center={...spawn}
    this.nearbyLanes(spawn)
    for (let i=0;i<city.vehicleCount;i++) {
      const car: TrafficCar = {x:0,z:0,yaw:0,style:i%3,color:this.random.pick(paints),spin:0,steering:0,
        speed:0,brake:false,wait:'none',idle:0,along:0,committed:false,cruise:0,
        route:this.paths.choose(this.lanes[0],this.random)}
      if (this.place(car,spawn,[],true)) this.cars.push(car)
    }
  }

  private nearbyLanes(focus: Point) {
    this.center.x=focus.x;this.center.z=focus.z
    this.lanes=this.paths.lanes.filter(l=>distSq(l.start,focus)<(this.range+this.lights.plan.city.blockSize)**2)
  }
  private place(car: TrafficCar, focus: Point, walkers: WalkerBody[], first=false) {
    const r=this.random
    for (let attempt=0;attempt<100;attempt++) {
      const lane=r.pick(this.lanes)
      const along=r.between(2.8,lane.stop-0.1)
      const route=this.paths.choose(lane,r)
      sampleRoute(route,along,this.probe)
      const d=distSq(this.probe,focus)
      const min=first ? 14 : Math.min(this.range*0.68,130)
      if (d<min**2 || d>(this.range+(attempt>55?30:0))**2) continue
      if (this.cars.some(c=>c!==car && carsOverlap(this.probe,c,1.4)) || this.parked.some(c=>carsOverlap(this.probe,c,0.4))) continue
      if (walkers.some(w=>touchesCar(this.probe,w.position,1))) continue
      // 留出出生点前方的并线空间。
      if (first && this.probe.z>10 && this.probe.z<90 && this.probe.x> -15 && this.probe.x<1) continue
      car.route=route; car.along=along
      car.cruise=this.cfg.maxSpeed*r.between(0.72,1)
      car.speed=Math.min(Math.sqrt(2*this.cfg.brakeForce*(lane.stop-along)),car.cruise*0.58)
      car.wait='none';car.idle=0;car.committed=false;car.brake=false;car.steering=0
      sampleRoute(route,along,car)
      return true
    }
    return false
  }

  occupied(p: Point, radius: number) { return this.cars.some(car=>touchesCar(car,p,radius)) }

  private available(car: TrafficCar) {
    const {lane,exit,turn}=car.route
    for (const other of this.cars) {
      if (car===other) continue
      const route=other.route
      if (other.committed && route.lane.to===lane.to && (turn || route.turn || route.lane.dir%2!==lane.dir%2)) return false
      if (route.lane===exit && other.along<6) return false
    }
    return true
  }

  update(dt: number, focus: Point, walkers: WalkerBody[], player: Point|null, wet=0) {
    if (distSq(focus,this.center)>25**2) this.nearbyLanes(focus)
    this.refresh-=dt
    const cfg=this.cfg, brake=cfg.brakeForce*(1-0.24*wet)
    for (const car of this.cars) {
      const away=distSq(focus,car)
      if (this.refresh<=0 && (away>(this.range+14)**2 || car.idle>16 && away>35**2 || car.idle>38)) {
        const stuck=car.idle>16
        if (this.place(car,focus,walkers)) {
          this.refresh=0.1
          if(stuck) this.stats.recovered++
          continue
        }
      }
      if (away>(this.range+16)**2) continue
      const route=car.route, lane=route.lane
      const stop=lane.stop-car.along
      const oldWait=car.wait
      let target=car.cruise*(1-0.15*wet)*(lane.dir%2 ? lane.from.ew.main?1:0.79 : lane.from.ns.main?1:0.79)
      let limit=Infinity
      car.wait='none'
      if (route.turn) target=Math.min(target,Math.sqrt(5.2**2+Math.max(0,stop)*brake))
      if (!car.committed) {
        const light=this.lights.color(lane.to,lane.dir)
        if (light==='red' || (light==='yellow' && stop>=car.speed**2/(brake*2))) {
          car.wait='red';limit=Math.max(0,stop)
        } else if (stop<22 && !this.available(car)) {
          car.wait='junction';limit=Math.max(0,stop)
        }
      }
      // 先用半径粗筛，再沿真实行驶曲线预看。跟车距离随前车速度变化。
      const horizon=Math.min(route.length-car.along,car.speed**2/(1.45*brake)+cfg.followDistance+3, 60)
      const zone=(horizon+6)**2
      const near=this.nearby, people=this.people
      near.length=people.length=0
      for (const c of this.cars) if(car!==c && distSq(c,car)<zone) near.push(c)
      for (const c of this.parked) if(distSq(c,car)<zone) near.push(c)
      if (player && distSq(player,car)<zone) people.push(player)
      for (const w of walkers) if(distSq(w.position,car)<zone) people.push(w.position)
      if (near.length || people.length) {
        for (let ahead=0.8;ahead<=horizon+0.01 && ahead<limit+cfg.followDistance;ahead+=1.15) {
          sampleRoute(route,car.along+ahead,this.probe)
          let obstacle=false
          for (const other of near) if (carsOverlap(this.probe,other,0.22)) {
            const gap=Math.max(0,ahead-0.9-Math.min(3,cfg.followDistance*0.36))
            if (gap<limit) { limit=gap;car.wait='car' }
            obstacle=true;break
          }
          for (const p of people) if(touchesCar(this.probe,p,0.78)) {
            const gap=Math.max(0,ahead-1.5)
            if (gap<limit) { limit=gap;car.wait='walker' }
            obstacle=true;break
          }
          if(obstacle) break
        }
      }
      target=Math.min(target,Math.sqrt(2*brake*limit)*0.86)
      if (limit<0.04) target=0
      const prev=car.speed
      car.speed=approach(prev,target,dt*(prev>target?brake:cfg.acceleration*0.71))
      let travel=Math.min(limit,car.speed*dt)
      // 同一帧内其他车可能已前进，最后一步始终复核胶囊体。
      const leaving=car.along+travel>=route.length
      sampleRoute(route,Math.min(car.along+travel,route.length),this.probe)
      if (near.some(v=>carsOverlap(this.probe,v,0.055)) || people.some(p=>touchesCar(this.probe,p,0.45))) {
        travel=0; car.speed=0
        if(car.wait==='none') car.wait='car'
      }
      if (travel===0) car.speed=0
      car.brake=car.speed<prev-0.001 || car.speed<0.15
      if(car.speed<0.1 && car.wait!=='red') car.idle+=dt
      else car.idle=0
      if (oldWait!=='red' && car.wait==='red' && !car.committed) this.stats.stops++
      car.along+=travel
      if(car.along>lane.stop) car.committed=true
      car.spin+=travel/0.326
      car.steering=route.turn*clamp((car.along-lane.length+1)/2,0,1)*0.76
      if (leaving && travel>0) {
        car.along-=route.length
        car.route=this.paths.choose(route.exit,this.random)
        car.committed=false
        this.stats.passed++
        if(route.turn) this.stats.turns++
      }
      sampleRoute(car.route,car.along,car)
    }
  }
}
