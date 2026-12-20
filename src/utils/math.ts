/** 米为单位，北方为 -Z，方向角从正北顺时针增加。 */
export interface Point { x: number; z: number }
export const TAU = Math.PI * 2
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const wrap = (n: number, size: number) => ((n % size) + size) % size
export const angleDiff = (a: number, b: number) => wrap(b - a + Math.PI, TAU) - Math.PI
export const approach = (from: number, to: number, d: number) => from + clamp(to - from, -d, d)
export const distSq = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2
export const distance = (a: Point, b: Point) => Math.sqrt(distSq(a, b))
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z)
export function offset(p: Point, yaw: number, right: number, forward: number): Point {
  return { x: p.x + Math.cos(yaw) * right + Math.sin(yaw) * forward,
    z: p.z + Math.sin(yaw) * right - Math.cos(yaw) * forward }
}

/** 相同城市种子始终生成相同街景，交通与建筑各用自己的随机序列。 */
export class Random {
  constructor(private seed: number) {}
  next() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  between(min: number, max: number) { return lerp(min, max, this.next()) }
  pick<T>(items: readonly T[]): T { return items[Math.floor(this.next() * items.length)] }
}
