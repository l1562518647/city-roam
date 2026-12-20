import type { CityBatch } from './CityBatch'
import type { Road } from './CityPlan'

export const WALK_LINE = 2.05
export const STOP_LINE = 4.55
const ivory = '#f7f5d8', paint = '#f8bd38'

/** 沿道路绘制车道、停车线和与人行路径重合的四条斑马线。 */
export function roads(batch: CityBatch) {
  const { xs, zs, bounds, city } = batch.plan
  const cx = (bounds.l + bounds.r) / 2, cz = (bounds.t + bounds.b) / 2
  const span = bounds.r - bounds.l + city.roadWidth + 8
  batch.piece('box',cx,-0.18,cz,span,0.36,span,'#535e70',0,batch.asphalt)
  batch.ground(cx,-0.34,cz,3600,3600,'#55bcd5',0)
  for (const block of batch.plan.blocks) {
    const w = block.r - block.l, d = block.b - block.t
    batch.box(block.x,0.05,block.z,w,0.1,d,'#a7b3b6',0)
    batch.box(block.x,0.105,block.z,w-0.48,0.03,d-0.48,'#deddd1',0)
    const spacing = 2.45, width = city.sidewalkWidth
    for (const side of [-1,1]) {
      const x = block.x + side*(w-width)*0.5, z = block.z + side*(d-width)*0.5
      for (let a = block.l + spacing; a < block.r - 0.3; a += spacing)
        batch.ground(a,0.125,z,0.026,width,'#bdbeb6',72)
      for (let a = block.t + spacing; a < block.b - 0.3; a += spacing)
        batch.ground(x,0.125,a,width,0.026,'#bdbeb6',72)
      batch.ground(x,0.126,block.z,0.028,d,'#bebdb6',72)
      batch.ground(block.x,0.126,z,w,0.028,'#bebdb6',72)
    }
  }
  for (const bay of batch.plan.bays) {
    batch.ground(bay.x,0.135,bay.z,2.75,8.4,'#657281')
    for (const side of [-1,1]) batch.ground(bay.x,0.145,bay.z+side*4,2.65,0.11,ivory)
    batch.ground(bay.x+1.28,0.145,bay.z,0.1,8,ivory)
  }
  function roadLine(road: Road, crossing: Road[], vertical: boolean) {
    const mark = (across: number, along: number, w: number, d: number, color: string, range=165, angle=0, height=0.014) => {
      if (vertical) batch.ground(road.at+across,height,along,w,d,color,range,angle)
      else batch.ground(along,height,road.at+across,d,w,color,range,-angle)
    }
    const half = road.half
    for (let i=0; i < crossing.length-1; i++) {
      const a = crossing[i].at + crossing[i].half, b = crossing[i+1].at - crossing[i+1].half
      const mid = (a+b)/2, len = b-a-STOP_LINE*2
      for (const side of [-1,1]) {
        const dir = vertical ? side : -side
        const edge = dir === 1 ? a : b
        const end = edge + dir*STOP_LINE
        mark(side * (half-0.28), mid, 0.13, b-a, ivory)
        mark(side * 0.125, mid, 0.12, len, paint,0)
        mark(side * half/2, end, half-0.24, 0.36, ivory)
        mark(side * (half-0.63), mid+5, 0.43, 1.1, '#384450',72)
        for (let q=-3; q<=3; q++) mark(side*(half-0.63), mid+5+q*0.14,0.4,0.045,'#79818b',72,0,0.026)
        if (road.main) {
          for (let z=a+8;z<b-6;z+=7.4) mark(side * half/2,z,0.15,3.0,ivory)
          for (const lane of [0.25,0.75]) {
            const x = side*half*lane, at = end + dir*5.1
            mark(x,at,0.22,2.65,ivory)
            for (const k of [-1,1]) mark(x+k*0.27,at-dir*0.89,0.21,1.1,ivory,165,k*dir*0.54)
          }
        }
        const count = Math.round(half*2/1.08)
        for (let k=0;k<count;k++) mark((k+0.5)*half*2/count-half,edge+dir*WALK_LINE,0.62,2.8,ivory)
      }
    }
  }
  xs.forEach(road => roadLine(road,zs,true))
  zs.forEach(road => roadLine(road,xs,false))
  // 岛边护栏和连续海堤。
  for (const side of [-1,1]) {
    const edge = (span-5.5)/2 * side
    batch.solid(cx+edge,0.32,cz,0.45,0.68,span,'#eae4d9',0)
    batch.solid(cx,0.32,cz+edge,span,0.68,0.45,'#eae4d9',0)
    batch.box(cx+edge,1.04,cz,0.1,0.11,span,'#4a6a74',0)
    batch.box(cx,1.04,cz+edge,span,0.11,0.1,'#4a6a74',0)
    for (let v=-span/2;v<span/2;v+=4) {
      batch.box(cx+edge,0.84,cz+v,0.16,0.46,0.16,'#4a6a74')
      batch.box(cx+v,0.84,cz+edge,0.16,0.46,0.16,'#4a6a74')
    }
  }
}
