import type { CityConfig, GameConfig } from '../config/GameConfig'
import { clamp, distance, type Point } from '../utils/math'

export type Zone = 'square' | 'park' | 'offices' | 'homes' | 'retail' | 'civic' | 'parking' | 'station'
export interface Road { id: number; at: number; half: number; main: boolean }
export interface Block extends Point {
  i: number; j: number; l: number; r: number; t: number; b: number; zone: Zone
}
export interface Site extends Point { name: string; kind: 'landmark' | 'door' | 'bus'; info: string }
export interface Footprint extends Point { w: number; d: number; height: number; color: string }
export interface Bay extends Point { yaw: number; color: string }
export type Axis = 'x' | 'z'
export const zoneNames: Record<Zone,string> = {
  square: '中心广场', park: '青禾公园', offices: '天际金融区', homes: '榆景住宅区',
  retail: '云杉商业街', civic: '市民文化区', parking: '滨海停车场', station: '晴湾公交站',
}

/** 道路中心线是渲染、行人、车道、导航和地图共用的坐标基准。 */
export class CityPlan {
  readonly xs: Road[] = []
  readonly zs: Road[] = []
  readonly blocks: Block[] = []
  readonly sites: Site[] = []
  readonly buildings: Footprint[] = []
  readonly bays: Bay[] = []
  readonly spawn: Point
  readonly bus: Point
  readonly bounds: { l: number; r: number; t: number; b: number }
  readonly city: CityConfig
  readonly firstYaw = -0.016

  constructor(readonly config: GameConfig) {
    const c = this.city = config.city
    const size = c.blockSize, n = Math.round(c.citySize / size)
    const originX = -c.roadWidth / 2 - 6.8, originZ = size * 0.3
    // 可选跟随街区的目标以 100 米街区为基准，站台保持在北侧支路的同一侧。
    this.config = { ...config, tasks:config.tasks.map(task => {
      if (task.type !== 'drive_to_point' || !task.followGrid) return task
      const {x,z}=task.target
      return {...task,target:{...task.target,x:x+(size-100),z:z-(size-100)*0.7}}
    }) }
    const drive = this.config.tasks.find(t => t.type === 'drive_to_point')
    this.bus = drive && drive.type !== 'collect' ? { x:drive.target.x,z:drive.target.z } : { x: size+20, z: -size*0.7-10 }
    const start = -Math.floor(n / 2)
    for (let k = start; k <= start + n; k++) {
      const main = k % 2 === 0, half = c.roadWidth * (main ? 0.5 : 0.27)
      this.xs.push({ id: k, at: originX + k * size, main, half })
      this.zs.push({ id: k, at: originZ + k * size, main, half })
    }
    this.bounds = { l: this.xs[0].at, r: this.xs[n].at, t: this.zs[0].at, b: this.zs[n].at }
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const x = this.xs[a], z = this.zs[b], east = this.xs[a+1], south = this.zs[b+1]
      const l = x.at + x.half, r = east.at - east.half, t = z.at + z.half, bottom = south.at - south.half
      const i = x.id, j = z.id
      let zone: Zone = 'homes'
      if (i === 0 && j === -1) zone = 'square'
      else if (i === 0 && j === 0) zone = 'retail'
      else if (this.bus.x >= x.at && this.bus.x < east.at && this.bus.z >= z.at && this.bus.z < south.at) zone = 'station'
      else if (i === 1 && j === -1 || i === -2 && j === 0) zone = 'parking'
      else if (i === -1 && j === -1 || i === 0 && j === -2) zone = 'civic'
      else if (i === 1 && j === 0 || i === -1 && j === -2 || (i * 7 + j * 3) % 9 === 0) zone = 'park'
      else if (i === -1 && j === 0 || i === 0 && j === 1) zone = 'retail'
      else if (Math.abs(i) + Math.abs(j) < 5) zone = 'offices'
      this.blocks.push({ i, j, l, r, t, b: bottom, x: (l + r) / 2, z: (t + bottom) / 2, zone })
    }
    const z = originZ + c.roadWidth / 2 + 22
    this.spawn = { x: -6.8 + clamp(c.sidewalkWidth * 0.68,3.85,4.5), z }
    this.bays.push({ x: -5.86, z: z - 3.22, yaw: -0.15, color: '#ffb622' })
    this.bays.push({ x: -5.65, z: originZ - c.roadWidth / 2 - 10, yaw: 0, color: '#26bcbf' })
    this.sites.push({ ...this.bus, kind: 'bus', name: '晴湾公交站', info: '晴湾快线 07 路，开往海岸公园。' })
  }

  block(i: number, j: number) { return this.blocks.find(b => b.i === i && b.j === j)! }
  district(p: Point) {
    const block = this.blocks.find(b => p.x > b.l && p.x < b.r && p.z > b.t && p.z < b.b)
    if (block) return zoneNames[block.zone]
    return Math.abs(this.nearest('x', p.x).at - p.x) <= this.city.roadWidth / 2 ? '云杉大道' : '晴湾路'
  }
  nearest(axis: Axis, p: number) {
    return (axis === 'x' ? this.xs : this.zs).reduce((a,b) => Math.abs(a.at - p) < Math.abs(b.at - p) ? a : b)
  }
  isRoad(p: Point) {
    const x = this.nearest('x', p.x), z = this.nearest('z', p.z)
    return Math.abs(x.at - p.x) < x.half || Math.abs(z.at - p.z) < z.half
  }
  ground(p: Point) {
    return this.isRoad(p) ? 0 : 0.12
  }
  nearestSite(p: Point, kind: Site['kind']) {
    let best: Site | undefined
    for (const site of this.sites) if (site.kind === kind && (!best || distance(site, p) < distance(best, p))) best = site
    return best
  }
  constrain(p: Point, radius: number) {
    const pad = this.city.roadWidth * 0.5 - radius
    p.x = clamp(p.x, this.bounds.l - pad, this.bounds.r + pad)
    p.z = clamp(p.z, this.bounds.t - pad, this.bounds.b + pad)
  }
}
