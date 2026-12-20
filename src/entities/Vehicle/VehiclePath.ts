import { distance, lerp, type Point, type Random } from '../../utils/math'
import { STOP_LINE } from '../../world/RoadGenerator'
import { dx, dz, type Junction, type TrafficLightSystem } from '../../world/TrafficLightSystem'

/** 路段沿右侧车道行进。转弯从斑马线附近开始，转过路口后衔接下一段。 */
export interface Lane {
  from: Junction; to: Junction; dir: number; lateral: number
  start: Point; end: Point; length: number; stop: number
}
interface Sample extends Point { s: number; yaw: number }
export interface Route { lane: Lane; exit: Lane; curve: Sample[]; length: number; turn: number }

function onLane(node: Junction, dir: number, lateral: number, side: number) {
  const along = side * ((dir%2 ? node.ns : node.ew).half + 3)
  return { x:node.x + dx[dir]*along - dz[dir]*lateral, z:node.z + dz[dir]*along + dx[dir]*lateral }
}

/** 道路、车道和弧长采样表惰性复用。边界路口只连接仍在城市内的方向。 */
export class VehiclePath {
  readonly lanes: Lane[] = []
  private outgoing = new Map<Junction,Lane[]>()
  private cache = new Map<Lane,Route[]>()
  constructor(lights: TrafficLightSystem) {
    const config=lights.plan.config.traffic.vehicle
    for (const from of lights.intersections) {
      const group: Lane[]=[]
      this.outgoing.set(from,group)
      for (let dir=0;dir<4;dir++) {
        const to=lights.next(from,dir)
        if (!to) continue
        const road=dir%2?from.ew:from.ns
        for (const factor of road.main ? [0.25,0.75] : [0.5]) {
          const lateral=road.half*factor
          const start=onLane(from,dir,lateral,1), end=onLane(to,dir,lateral,-1)
          const length=distance(start,end)
          const stop=length+3-STOP_LINE-Math.max(2.28, Math.min(config.stopDistance, length/4))
          const lane={from,to,dir,lateral,start,end,length,stop}
          this.lanes.push(lane)
          group.push(lane)
        }
      }
    }
  }

  options(lane: Lane): Route[] {
    const cached=this.cache.get(lane)
    if (cached) return cached
    const out: Route[]=[]
    const main=(lane.dir%2 ? lane.to.ew : lane.to.ns)
    const straight=this.outgoing.get(lane.to)!.some(next=>next.dir===lane.dir)
    for (const exit of this.outgoing.get(lane.to)!) {
      const turn=(exit.dir-lane.dir+4)%4
      if (turn===2 || (turn===0 && exit.lateral!==lane.lateral)) continue
      // 有直行出口时，主路内道左转、外道右转；尽头允许两条车道驶离。
      if (turn && straight && main.main && (turn===3)!==(lane.lateral<main.half/2)) continue
      const curve: Sample[]=[]
      const a=lane.end, b=exit.start
      const c=turn===0 ? {x:(a.x+b.x)/2,z:(a.z+b.z)/2} : lane.dir%2 ? {x:b.x,z:a.z} : {x:a.x,z:b.z}
      let length=lane.length
      const n=turn?28:1
      for(let j=0;j<=n;j++) {
        const t=j/n, x0=lerp(a.x,c.x,t), x1=lerp(c.x,b.x,t), z0=lerp(a.z,c.z,t), z1=lerp(c.z,b.z,t)
        const sample={x:lerp(x0,x1,t),z:lerp(z0,z1,t),s:length,yaw:Math.atan2(x1-x0,z0-z1)}
        if (j) length+=distance(sample,curve[j-1])
        sample.s=length
        curve.push(sample)
      }
      out.push({lane,exit,curve,length,turn:turn===3?-1:turn})
    }
    this.cache.set(lane,out)
    return out
  }

  choose(lane: Lane, random: Random) {
    const choices=this.options(lane)
    const straight=choices.find(c=>!c.turn)
    return straight && random.next()<0.51 ? straight : random.pick(choices)
  }
}

/** 用弧长而非贝塞尔参数控制车速，过弯时不会忽快忽慢。 */
export function sampleRoute(route: Route, s: number, out: Point & { yaw:number }) {
  const {lane,curve}=route
  if(s<=lane.length) {
    out.x=lane.start.x+dx[lane.dir]*s
    out.z=lane.start.z+dz[lane.dir]*s
    out.yaw=lane.dir*Math.PI/2
    return
  }
  let low=0, high=curve.length-1
  while (high-low>1) {
    const mid=(low+high)>>1
    if (curve[mid].s<s) low=mid
    else high=mid
  }
  const a=curve[low], b=curve[high], t=(s-a.s)/(b.s-a.s)
  out.x=lerp(a.x,b.x,t); out.z=lerp(a.z,b.z,t)
  let change=b.yaw-a.yaw
  if (change>Math.PI) change-=Math.PI*2
  if (change< -Math.PI) change+=Math.PI*2
  out.yaw=a.yaw+t*change
}
