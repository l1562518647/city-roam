import { distSq, wrap, type Point } from '../utils/math'
import type { ActorBatch } from '../entities/ActorBatch'
import type { CityBatch } from './CityBatch'
import type { CityPlan, Road } from './CityPlan'

/** 0 北、1 东、2 南、3 西。每个路口由横纵两条道路唯一确定。 */
export const dx = [0, 1, 0, -1]
export const dz = [-1, 0, 1, 0]
export interface Junction extends Point {
  i: number; j: number; ns: Road; ew: Road; offset: number
  green: number; remaining: number; yellow: boolean
}
export type Light = 'red' | 'yellow' | 'green'
interface Signal extends Point { node: Junction; direction: number }

/** 两个方向共用一个时钟。黄灯后有全红清空时间，灯、车和行人读取相同状态。 */
export class TrafficLightSystem {
  readonly grid: Junction[][]
  readonly intersections: Junction[]
  readonly signals: Signal[] = []
  readonly halfCycle: number
  readonly amber: number
  readonly clearance: number
  elapsed = 0

  constructor(readonly plan: CityPlan) {
    this.halfCycle = plan.city.trafficLightCycleSeconds / 2
    this.amber = Math.min(2.2, this.halfCycle * 0.16)
    this.clearance = Math.min(1.4, this.halfCycle * 0.1)
    this.grid = plan.xs.map((ns,i) => plan.zs.map((ew,j) => ({
      x:ns.at, z:ew.at, ns, ew, i, j, offset: (ns.id * 5 - ew.id * 4 + 1),
      green:0, remaining:0, yellow:false,
    })))
    this.intersections = this.grid.flat()
    for (const node of this.intersections) for (let dir=0; dir<4; dir++) {
      if (!this.next(node, (dir+2)%4)) continue
      const half = dir%2 === 0 ? node.ns.half : node.ew.half
      const setback = (dir%2 === 0 ? node.ew.half : node.ns.half) + 1.1
      const across = Math.min(half - 0.6, half * 0.65)
      this.signals.push({node, direction:dir,
        x:node.x - dx[dir]*setback - dz[dir]*across,
        z:node.z - dz[dir]*setback + dx[dir]*across})
    }
    this.update(0)
  }

  next(node: Junction, direction: number): Junction | undefined {
    return this.grid[node.i + dx[direction]]?.[node.j + dz[direction]]
  }
  update(dt: number) {
    this.elapsed = wrap(this.elapsed + dt, this.halfCycle*2)
    for (const n of this.intersections) {
      const phase = wrap(this.elapsed + n.offset, this.halfCycle*2)
      n.remaining = this.halfCycle - phase % this.halfCycle
      n.green = n.remaining <= this.clearance ? -1 : phase >= this.halfCycle ? 1 : 0
      n.yellow = n.green >= 0 && n.remaining <= this.clearance + this.amber
    }
  }
  color(node: Junction, dir: number): Light {
    return node.green !== dir%2 ? 'red' : node.yellow ? 'yellow' : 'green'
  }
  canWalk(node: Junction, dir: number, crossingTime: number) {
    // 在较窄的放行窗口内仍允许起步，已在斑马线上的行人享有优先权。
    return this.color(node,dir)==='green' && node.remaining > Math.min(crossingTime + 0.5, this.halfCycle * 0.76)
  }

  /** 灯箱、悬臂和立柱是静态实例。发光面单独在附近更新。 */
  build(batch: CityBatch) {
    for (const s of this.signals) {
      const d = s.direction, vertical = d%2===0
      const road = vertical ? s.node.ns : s.node.ew
      const length = road.half + 0.95 - Math.min(road.half - 0.6, road.half*0.65)
      const x = s.x - dz[d]*length, z = s.z + dx[d]*length
      const metal = '#304253'
      batch.post(x,2.89,z,0.17,5.76,metal)
      batch.post(x,0.52,z,0.36,1.02,metal)
      batch.collision.add(x,z,0.26,0.26,5.8)
      batch.box((x+s.x)/2,5.62,(z+s.z)/2,vertical ? length+0.67 : 0.14,0.15,vertical ? 0.14 : length+0.67,metal)
      batch.box(s.x,5.39,s.z,vertical?0.78:0.39,1.88,vertical?0.39:0.78,'#f7c642')
      batch.box(s.x-0.059*dx[d],5.39,s.z-0.059*dz[d],vertical?0.66:0.42,1.77,vertical?0.42:0.66,'#172639')
      for (let k=0;k<3;k++) batch.box(s.x-0.34*dx[d],6.17-k*0.54,s.z-0.34*dz[d],
        vertical?0.59:0.29,0.04,vertical?0.29:0.59,metal,72)
    }
  }
  draw(batch: ActorBatch, p: Point) {
    for (const s of this.signals) {
      if (distSq(p,s)>130**2) continue
      const d = s.direction, light = this.color(s.node,d)
      const index = light==='red'?0:light==='yellow'?1:2
      batch.part('light',s.x-dx[d]*0.28,5.93-0.54*index,s.z-dz[d]*0.28,
        d%2?0.07:0.414,0.405,d%2?0.414:0.07,index===0?'#ff3629':index===1?'#ffbb22':'#24ffc0')
    }
  }
}
