import { TAU } from '../utils/math'
import type { CityBatch } from './CityBatch'
import { Facade } from './BuildingGenerator'

/** 五个地点均有实体造型，在底座外侧提供可接近的盖章位置。 */
export function landmarks(b:CityBatch) {
  const { plan } = b
  const square = plan.block(0,-1)
  const west = plan.block(-1,-1), north = plan.block(0,-2), east = plan.block(1,0)
  const clock = { x: 3.6, z: square.z - 4 }
  const fountain = { x: Math.min(square.x,27), z: 0 }
  const gallery = { x: west.r - 17, z: west.z+5 }
  const arch = { x: 13, z: north.b-16 }
  const wheel = { x: east.x, z: east.z }
  plan.sites.push(
    { kind:'landmark',name:'晴湾钟楼',x:clock.x,z:clock.z+5,info:'每到整点，钟声会一直传到港口。' },
    { kind:'landmark',name:'涌泉水庭',x:fountain.x-7,z:fountain.z,info:'喷泉的三层圆环象征晴湾的三座岛。' },
    { kind:'landmark',name:'风之环',x:gallery.x+5,z:gallery.z,info:'橙色的圆环为归港的船只指明方向。' },
    { kind:'landmark',name:'云帆之门',x:arch.x,z:arch.z+2,info:'从门下望去，钟楼和海岸在同一条线上。' },
    { kind:'landmark',name:'青禾摩天轮',x:wheel.x,z:wheel.z+5,info:'公园最高处能望见城市边缘的海面。' },
  )
  const chalk='#fff0cf', navy='#22596a', coral='#ed683c'
  {
    const {x,z}=clock
    b.solid(x,0.51,z,7.2,0.95,7.2,'#bbada2',0)
    b.solid(x,9.5,z,5.25,18.9,5.25,'#e7965a',0)
    for (let j=0;j<4;j++) {
      const f = new Facade(b,clock,j)
      for(const side of [-1,1]) f.part(2.42*side,9.8,2.72,0.42,18.6,0.42,chalk)
      for (const level of [4.2,8.25,12.25]) {
        f.part(0,level,2.66,1.58,2.7,0.15,navy,b.glass)
        f.part(0,level,2.79,0.14,2.7,0.12,chalk)
        f.part(0,level-1.42,2.85,2.05,0.23,0.48,chalk)
      }
      const p = f.at(0,2.81)
      b.piece('disk',p.x,16.97,p.z,3.86,0.26,3.86,navy,0,b.wall,f.yaw,Math.PI/2)
      const c = f.at(0,2.98)
      b.piece('disk',c.x,16.97,c.z,3.38,0.17,3.38,chalk,0,b.light,f.yaw,Math.PI/2)
      for(let q=0;q<12;q++) {
        const a=TAU*q/12
        f.part(Math.sin(a)*1.41,16.97+Math.cos(a)*1.41,3.08,0.125,0.15,0.09,navy)
      }
      f.part(0,17.58,3.12,0.15,1.27,0.14,navy)
      f.part(-0.46,16.97,3.13,0.99,0.18,0.14,navy)
    }
    for(const y of [1.15,14.54,19.43]) b.box(x,y,z,6.44,0.55,6.44,chalk,0)
    b.box(x,20.76,z,4.87,2.29,4.87,navy,0)
    b.box(x,21.97,z,5.66,0.29,5.66,chalk,0)
    b.piece('cone',x,24.82,z,7.78,5.56,7.78,'#1e9394',0,b.wall,Math.PI/8)
    b.post(x,28.06,z,0.16,3.4,'#d59b2c',0)
    b.piece('leaf',x,29.65,z,0.9,0.9,0.9,'#ffca52',0)
  }
  {
    const {x,z}=fountain
    b.collision.add(x,z,9.2,9.2,1.1)
    for(let j=0;j<3;j++) {
      const d = [10.4,5.34,1.73][j], y = 0.55+j*1.06
      b.piece('disk',x,y,z,d,0.82,d,'#ffead0')
      b.piece('disk',x,y+0.4,z,d-0.52,0.14,d-0.52,'#31c6dd',165,b.glass)
    }
    b.post(x,3.82,z,0.32,2.2,'#62eaff')
    for (let q=0;q<14;q++) {
      const a=TAU*q/14
      b.piece('post',x+Math.sin(a)*2.93,1.31,z+Math.cos(a)*2.93,0.12,1.78,0.12,'#85e5f1',165,b.glass,a,-1.02)
    }
  }
  {
    const {x,z}=gallery
    b.solid(x,0.63,z,7.6,1.15,6.45,'#f1dfbe')
    for (const side of [-1,1]) for (let j=0;j<22;j++) {
      const a=j*TAU/22
      b.piece('box',x+side*1.17,6+4.45*Math.cos(a),z+4.45*Math.sin(a),1.55,1.32,1.59,side>0?coral:'#ffc029',0,b.wall,0,a)
    }
    b.piece('leaf',x,6,z,4.65,4.65,4.65,'#2281a7',0)
    b.solid(west.x-9,4.45,west.z,17,8.86,34,'#e5d7c0',0)
    b.box(west.x-9,9.45,west.z,19.44,1.12,35.65,navy,0)
    const museum = new Facade(b,{x:west.x-9,z:west.z},1)
    museum.label(0,6.9,8.57,12.9,2.5,'晴湾美术馆',coral)
    for(let k=-3;k<=3;k++) museum.part(k*4.1,2.57,8.57,3.5,4.44,0.15,'#36868e',b.glass)
  }
  {
    const {x,z}=arch
    for (const side of [-1,1]) {
      b.solid(x+side*5,7.37,z,3.2,14.75,5.68,'#3e829c',0)
      b.box(x+side*5,7.23,z+2.85,0.95,14.6,0.21,'#ffd16b',0)
      b.piece('box',x+side*7.2,10,z,1.32,19,3.96,chalk,0,b.wall,0,0,side*0.15)
    }
    b.box(x,14.63,z,16.79,1.85,5.99,'#f8f1db',0)
    b.box(x,15.89,z,19.49,0.85,6.12,navy,0)
    b.signs.add(x,14.51,z+3.04,6.18,1.5,0,'云帆之门',navy,chalk)
  }
  {
    const {x,z}=wheel
    b.solid(x,0.52,z,12.8,0.92,5.65,'#b6c8c9')
    for(const side of [-1,1]) b.piece('box',x+side*2.42,9.1,z,1.1,18.46,1.46,chalk,0,b.wall,0,0,side*0.28)
    for(let j=0;j<32;j++) {
      const a=TAU*j/32, px=x+Math.sin(a)*13.5, py=18+Math.cos(a)*13.5
      b.piece('box',px,py,z,2.76,0.59,0.53,chalk,0,b.wall,0,0,-a)
      if(j%2) continue
      b.piece('box',(px+x)/2,(py+18)/2,z,0.19,13.5,0.19,chalk,0,b.wall,0,0,-a)
      b.box(px,py-0.94,z,2.22,1.38,2.05,[coral,'#fbb928','#349ca6','#f58274'][j/2%4],0)
      b.box(px,py-0.64,z,2.29,0.55,2.13,navy,0)
    }
  }
}
