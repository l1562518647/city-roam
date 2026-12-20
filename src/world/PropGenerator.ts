import { Random, distance, type Point } from '../utils/math'
import type { CityBatch } from './CityBatch'
import type { Block } from './CityPlan'
import { controls } from '../config/GameConfig'

const greens = ['#60a942','#70b735','#92c342','#519e5b','#5caa58','#90c647']
const iron = '#374c59'
export function tree(b: CityBatch, x: number, z: number, size: number, r: Random, pine=false) {
  const w = size*0.79, y = size*0.76
  b.post(x,y*0.45,z,size*0.071,y*0.94,'#855234')
  b.collision.add(x,z,size*0.069,size*0.069,y)
  b.piece('box',x-0.33,y*0.62,z,0.18,size*0.39,0.21,'#79513c',72,b.wall,0,0,0.64)
  if (pine) {
    for (let i=0;i<3;i++) b.piece('cone',x,size*(0.5+0.22*i),z,w*(0.87-0.14*i),size*0.6,w*(0.87-0.14*i),['#297957','#318d5b','#4ca763'][i],165,b.foliage)
  } else {
    const tone = r.pick(greens)
    b.piece('leaf',x,y,z,w,size*0.83,w,tone,165,b.foliage,r.next()*3,0.25,r.next())
    for (let i=0;i<3;i++) {
      const a = i*2.1+r.next()*0.5
      b.piece('leaf',x+Math.cos(a)*w*0.29,y+r.between(-0.5,1.15),z+Math.sin(a)*w*0.29,w*0.76,w*r.between(0.59,0.92),w*0.76,i===2 ? tone : r.pick(greens),165,b.foliage,a,0.8,0.35)
    }
  }
}
function shrub(b: CityBatch,x:number,z:number,width:number,depth:number,r:Random) {
  b.solid(x,0.32,z,width,0.45,depth,'#e4d5bc')
  b.box(x,0.65,z,width-0.14,0.55,depth-0.18,'#45954b')
  const n=Math.ceil(Math.max(width,depth)*1.26)
  for (let j=0;j<n;j++) {
    const px = x + (width-0.8)*((j+0.5)/n-0.5), pz = z+(depth-0.8)*((j+0.5)/n-0.5)
    b.piece('leaf',px,0.93,pz,1.16,0.87,1.15,r.pick(greens),72,b.wall,r.next(),r.next())
    b.piece('leaf',px+0.12,1.28,pz,0.32,0.25,0.3,r.pick(['#ff8d75','#ffd56e','#fff8c0']),72)
  }
}
function lamp(b: CityBatch,x:number,z:number,side:number,vertical:boolean) {
  b.post(x,3.52,z,0.13,6.98,iron)
  b.post(x,0.63,z,0.24,1.16,'#324455')
  b.collision.add(x,z,0.24,0.24,7)
  const ax = vertical ? side : 0, az = vertical ? 0 : side
  b.box(x+ax*0.82,7,z+az*0.82,vertical?1.94:0.16,0.15,vertical?0.16:1.94,iron)
  b.box(x+ax*1.85,6.97,z+az*1.85,vertical?1.35:0.48,0.19,vertical?0.48:1.35,'#203649')
  b.glow(x+ax*1.85,6.86,z+az*1.85,vertical?1.25:0.42,0.06,vertical?0.42:1.25)
  b.lamps.push({x:x+ax*1.85,z:z+az*1.85})
  if (vertical) {
    b.box(x,5.14,z,0.085,0.079,1.7,iron)
    b.box(x,4.17,z+0.51,0.08,1.87,0.68,side===1?'#2b9d98':'#e87535')
    b.box(x,3.67,z+0.51,0.086,0.16,0.68,'#ffce58')
    b.box(x,3.44,z+0.51,0.086,0.05,0.68,'#fff0bb')
  }
}
export function bench(b:CityBatch,x:number,z:number,vertical=false) {
  const part = (u:number,y:number,v:number,w:number,h:number,d:number,c:string) =>
    b.box(x+(vertical ? v : u),y,z+(vertical?u:v),vertical?d:w,h,vertical?w:d,c,72)
  for (const v of [-1,0,1]) part(0,0.59,v*0.192,2.35,0.11,0.168,'#c57940')
  for (const y of [0.85,1.1]) part(0,y,0.29,2.35,0.19,0.085,'#de8f4d')
  for (const u of [-0.92,0.92]) {
    part(u,0.36,0,0.12,0.52,0.48,iron)
    part(u,0.73,0.31,0.1,0.97,0.11,iron)
  }
  b.collision.add(x,z,vertical?0.67:2.35,vertical?2.35:0.67,1.19)
}

/** 路缘带放置可碰撞的绿化、灯杆与座椅，给人行路径留出净空。 */
export function sidewalks(b: CityBatch, block: Block, r: Random) {
  const {l,t,b:bottom,r:right,x,z} = block
  for (const s of [-1,1]) {
    const px = s === 1 ? l + 0.84 : right - 0.84
    const pz = s === 1 ? t + 0.84 : bottom - 0.84
    const nearBay = (x:number,z:number) => b.plan.bays.some(bay => Math.abs(x-bay.x)<1.8 && Math.abs(z-bay.z)<5)
    for (let i=0;i<5;i++) {
      const a = (i+0.5)/5, u = l+(right-l)*a, v = t+(bottom-t)*a
      if (!nearBay(px,v) && distance({x:px,z:v},b.plan.bus)>6) {
        if (i%3===0) lamp(b,px,v,-s,true)
        else {
          b.ground(px,0.132,v,1.35,1.8,'#7e8060',72)
          tree(b,px,v,r.between(4.7,7.8),r)
        }
      }
      if (distance({x:u,z:pz},b.plan.bus)>13 && !nearBay(u,pz)) {
        if (i%3===1) lamp(b,u,pz,-s,false)
        else {
          b.ground(u,0.132,pz,1.75,1.4,'#748561',72)
          tree(b,u,pz,r.between(4.9,7.45),r)
        }
      }
    }
    if (!nearBay(px,z-8)) {
      if (s===1) bench(b,px,z-8,true)
      else shrub(b,px,z-8,1.26,4.2,r)
    }
    if (distance({x:x+9,z:pz},b.plan.bus)>14 && !nearBay(x+9,pz)) shrub(b,x+9,pz,4.8,1.22,r)
    // 路牌正反两面。
    const sx = px, sz = z + (bottom-t)*0.5*s - 5.2*s
    b.post(sx,1.76,sz,0.104,3.45,iron,72)
    b.box(sx,3.17,sz,2.52,0.66,0.12,'#277568',72)
    b.collision.add(sx,sz,0.14,0.14,3.5)
    for (const turn of [0,Math.PI]) b.signs.add(sx,3.17,sz+Math.cos(turn)*0.069,2.46,0.6,turn,
      block.i===0 && s===1 ? '云杉大道' : block.j===0 ? '晴 湾 路' : '海 风 路','#207363','#fcfce4')
  }
}
export function park(b:CityBatch,block:Block,r:Random) {
  const {x,z,l,r:right,t,b:bottom}=block
  const w = right-l-12, d = bottom-t-12
  b.ground(x,0.15,z,w,d,'#90c559',0)
  for (const s of [-1,1]) {
    b.ground(x+s*w*0.26,0.159,z,w*0.47,4,'#f2dfad')
    b.ground(x,0.159,z+s*d*0.26,4,d*0.47,'#f2dfad')
    for (const dir of [-1,1]) {
      shrub(b,x+s*9,z+dir*4,6.4,1.6,r)
      bench(b,x+4*s,z+dir*9,true)
      for(let j=0;j<11;j++) {
        const tx=x+s*r.between(7.5,w/2-1), tz=z+dir*r.between(7.5,d/2-1)
        if (Math.abs(tx-x)<18 && Math.abs(tz-z)<10) continue
        tree(b,tx,tz,r.between(3.4,8.8),r,j%3===0)
      }
    }
  }
  b.ground(x,0.162,z,7,6,'#ecdab1')
}
export function plaza(b:CityBatch,block:Block,r:Random) {
  const {x,z,l,r:right,t,b:bottom}=block, w=right-l-10, d=bottom-t-10
  b.ground(x,0.131,z,w,d,'#e6d9ca',0)
  for(let u=l+5;u<right-5;u+=4) b.ground(u,0.136,z,0.06,d,'#bcb8ac')
  for(let v=t+5;v<bottom-5;v+=4) b.ground(x,0.136,v,w,0.06,'#bcb8ac')
  for (const dir of [-1,1]) {
    for (const side of [-1,1]) {
      const px=x+dir*w*0.34, pz=z+side*d*0.35
      if (px < 20 && px > -8 && pz > -26) continue
      b.box(px,0.23,pz,11,0.2,11,'#8dbf60')
      tree(b,px,pz,7.5,r)
      shrub(b,px,pz-side*5,10.5,1.45,r)
      bench(b,px,pz-side*6.75)
    }
  }
}
export function parking(b:CityBatch,block:Block) {
  const {x,z,l,r,t,b:bottom} = block
  const d=bottom-t-14,w=r-l-14
  b.ground(x,0.14,z,w,d,'#7a8791',0)
  const n = Math.floor((w-8)/3)
  for (const side of [-1,1]) {
    const at = z+side*9
    for (let j=0;j<=n;j++) {
      const u=x+(j-n/2)*3
      b.ground(u,0.16,at,0.1,5.8,'#ffedb9')
      if(j<n && j%5===2) b.plan.bays.push({x:u+1.5,z:at,yaw:side===1 ? 0 : Math.PI,color:['#478cee','#c75541','#edf0ed','#6d71af'][j%4]})
    }
    b.ground(x,0.16,at+side*2.9,n*3+0.1,0.12,'#ffedb9')
    b.post(x,1.9,z+side*13,0.12,3.7,iron)
    b.box(x,3.1,z+side*13,1.5,1.5,0.1,'#1960ae')
    for(const a of [0,Math.PI]) b.signs.add(x,3.1,z+side*13+Math.cos(a)*0.07,1.4,1.4,a,'P','#1960ae','#ffffff')
  }
}

/** 公交港湾中间留出可从车道直接驶入的停车区。 */
export function station(b: CityBatch, p:Point) {
  const {x,z}=p, sign = '#26787c'
  b.ground(x,0.17,z,24,5.5,'#6a7986')
  for (const s of [-1,1]) {
    b.ground(x+10*s,0.19,z,0.21,5.1,'#ffcf30')
    b.ground(x,0.19,z+controls.busHalfDepth*s,20,0.19,'#ffcf30')
    b.solid(x+4.55*s,1.66,z-4.65,0.17,3.2,2.28,iron)
    bench(b,x+2.45*s,z-4.85)
  }
  b.solid(x,1.52,z-5.76,9.3,2.84,0.23,'#78acbe')
  b.box(x,3.3,z-4.43,10.4,0.31,3.45,sign)
  b.box(x,3.13,z-2.72,9.88,0.81,0.16,sign)
  b.signs.add(x,3.13,z-2.62,4.5,0.79,0,'晴湾公交站',sign,'#ffffde')
  b.post(x-6,1.86,z-3.18,0.13,3.77,iron)
  b.box(x-6,3.3,z-3.18,1.28,1.28,0.22,'#297b90')
  b.signs.add(x-6,3.3,z-3.04,1.26,1.26,0,'07','#297b90','#f7f8dd')
}
