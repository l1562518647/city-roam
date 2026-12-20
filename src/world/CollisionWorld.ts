import { clamp, distSq, type Point } from '../utils/math'

export interface Solid { l: number; r: number; t: number; b: number; height: number; bottom: number }
const cell = 20
const cellId = (x: number, z: number) => (x + 256) * 1024 + z + 256

/** 静态盒按网格索引。角色分轴滑动，相机对膨胀后的盒子做线段检测。 */
export class CollisionWorld {
  private cells = new Map<number, Solid[]>()
  private nearby = new Set<Solid>()
  count = 0

  add(x: number, z: number, width: number, depth: number, height: number, bottom = 0) {
    const box = { l: x - width / 2, r: x + width / 2, t: z - depth / 2, b: z + depth / 2, height, bottom }
    for (let i = Math.floor(box.l/cell); i <= Math.floor(box.r/cell); i++)
      for (let j = Math.floor(box.t/cell); j <= Math.floor(box.b/cell); j++) {
        const key = cellId(i,j)
        if (!this.cells.has(key)) this.cells.set(key, [])
        this.cells.get(key)!.push(box)
      }
    this.count++
  }

  private query(x: number, z: number, r: number) {
    this.nearby.clear()
    for (let i = Math.floor((x-r)/cell); i <= Math.floor((x+r)/cell); i++)
      for (let j = Math.floor((z-r)/cell); j <= Math.floor((z+r)/cell); j++) {
        const group = this.cells.get(cellId(i,j))
        if (group) for (const box of group) this.nearby.add(box)
      }
    return this.nearby
  }

  blocked(p: Point, radius: number, feet = 0, height = 1.8) {
    for (const box of this.query(p.x, p.z, radius)) {
      if (box.height <= feet || box.bottom > feet + height) continue
      const dx = p.x - clamp(p.x, box.l, box.r), dz = p.z - clamp(p.z, box.t, box.b)
      if (dx*dx + dz*dz < radius*radius) return true
    }
    return false
  }

  /** 以脚底所在高度为界，寻找能够落脚的最高物体和头顶最近的顶棚。 */
  vertical(p:Point,radius:number,feet:number) {
    let floor=0,ceiling=Infinity
    for (const box of this.query(p.x,p.z,radius)) {
      const dx=p.x-clamp(p.x,box.l,box.r), dz=p.z-clamp(p.z,box.t,box.b)
      if(dx*dx+dz*dz>=radius*radius) continue
      if(box.height<=feet+0.00001) floor=Math.max(floor,box.height)
      if(box.bottom>feet) ceiling=Math.min(ceiling,box.bottom)
    }
    return {floor,ceiling}
  }

  /** 取首个相交位置，含顶棚和较矮物体。返回值是线段上的比例。 */
  cast(from: Point & {y:number}, to: Point & {y:number}, pad = 0.2) {
    let fraction = 1
    for (const b of this.query(from.x, from.z, Math.sqrt(distSq(from, to)) + pad)) {
      let near = 0, far = fraction
      for (const axis of ['x','z','y'] as const) {
        const start = from[axis], delta = to[axis] - start
        const low = (axis === 'x' ? b.l : axis === 'z' ? b.t : b.bottom) - pad
        const high = (axis === 'x' ? b.r : axis === 'z' ? b.b : b.height) + pad
        if (Math.abs(delta) < 0.000001) {
          if (start < low || start > high) far = -1
        } else {
          const a = (low - start) / delta, end = (high - start) / delta
          near = Math.max(near, Math.min(a, end))
          far = Math.min(far, Math.max(a, end))
        }
        if (near > far) break
      }
      if (near <= far) fraction = near
    }
    return fraction
  }
}
