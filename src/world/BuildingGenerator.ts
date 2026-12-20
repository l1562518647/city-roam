import { Random, type Point } from '../utils/math'
import type { Block, Footprint } from './CityPlan'
import type { CityBatch } from './CityBatch'

const walls = ['#ead4b1','#d2dbe0','#efc39e','#83adbd','#d08167','#f5e9d6','#a2b8c7','#e6ae80','#ece4c8']
const glassTones = ['#47728b','#6190aa','#36546c','#78a4bc','#537792','#456e80']
const shops = [
  ['BAY COFFEE','#067869'],['海风书屋','#235c91'],['晴湾百货','#e35536'],['BAKERY','#e38435'],
  ['FRESH','#569543'],['泊岸酒店','#2f586f'],['CINEMA','#bc4256'],['BLUE 07','#3689b8'],
  ['花与山','#c57f94'],['CITY MART','#ef612c'],['茶  里','#35746f'],['小岛食堂','#d99633'],
]

/** 立面使用局部横轴、竖轴和出挑深度，同时旋转招牌和橱窗碰撞体。 */
export class Facade {
  private nx: number; private nz: number
  readonly side: boolean
  readonly yaw: number
  constructor(readonly batch: CityBatch, readonly center: Point, direction: number) {
    this.yaw = direction * Math.PI/2
    this.nx = Math.round(Math.sin(this.yaw)); this.nz = Math.round(Math.cos(this.yaw))
    this.side = this.nx !== 0
  }
  at(u: number, depth: number) {
    return { x: this.center.x + this.nz*u + this.nx*depth, z: this.center.z - this.nx*u + this.nz*depth }
  }
  part(u:number, y:number, depth:number, w:number, h:number, d:number, color:string,
    material=this.batch.wall, range=165, solid=false) {
    const p = this.at(u,depth)
    this.batch.piece('box',p.x,y,p.z,w,h,d,color,range,material,this.yaw)
    if (solid) this.batch.collision.add(p.x,p.z,this.side ? d : w,this.side ? w : d,y+h/2,y-h/2)
  }
  label(u:number, y:number, depth:number, w:number, h:number, text:string, bg:string, fg='#fff9de') {
    const p = this.at(u,depth)
    this.batch.signs.add(p.x,y,p.z,w,h,this.yaw,text,bg,fg)
  }
}

export function buildings(batch: CityBatch, block: Block, random: Random) {
  const { city } = batch.plan
  const setback = city.sidewalkWidth + 2.1
  const w = block.r - block.l - setback*2, d = block.b - block.t - setback*2
  const shop = block.zone === 'retail', office = block.zone === 'offices'
  const nx = shop ? 3 : 2, nz = shop ? 3 : 2
  for (let ix=0; ix<nx; ix++) for (let iz=0; iz<nz; iz++) {
    if (shop && ix === 1 && iz === 1) continue
    const close = block.i === 0 && block.j === 0 && ix === 0
    const across = block.i === -1 && block.j === 0 && ix === 2
    const x = block.l + setback + (ix+0.5)*w/nx, z = block.t + setback + (iz+0.5)*d/nz
    const width = w/nx - (shop ? 0.4 : random.between(2.8,6))
    const depth = d/nz - (shop ? 0.45 : random.between(2.8,6))
    let amount = random.between(0.04, shop ? 0.4 : office ? 1 : 0.52)
    if (close) amount = [0.13,0.21,0.08][iz]
    if (across) amount = [0.18,0.41,0.1][iz]
    const height = city.buildingHeightMin + (city.buildingHeightMax-city.buildingHeightMin) * amount
    const color = close ? ['#f1c18b','#e59067','#e6d7b9'][iz] : across ? ['#e5926b','#ead3ac','#abbbbe'][iz] : random.pick(walls)
    const type = close ? iz : across ? iz+3 : Math.floor(random.next()*shops.length)
    const inside = close && iz < 2
    const info = { x, z, w:width, d:depth, height, color }
    drawBuilding(batch, info, random, office, shop ? type : -1, inside, ix === 0 ? 3 : 1)
  }
}

function drawBuilding(batch: CityBatch, b: Footprint, random: Random, tower: boolean,
  shop: number, inside: boolean, frontSide: number) {
  const { x,z,w,d,height:h,color } = b
  batch.plan.buildings.push(b)
  const glass = random.pick(glassTones), trim = tower ? '#d9e2e3' : '#fff0d5'
  const base = inside ? 4.2 : 0
  batch.solid(x,(base+h)/2,z,w,h-base,d,color,0)
  batch.box(x,h,z,w+0.45,0.55,d+0.45,trim,0)
  batch.box(x,h+0.36,z,w-0.62,0.26,d-0.62,'#72818e',0)
  batch.box(x-w*0.12,h+1.16,z,w*0.33,1.4,d*0.27,'#afbab9',165)
  if (tower) {
    batch.box(x,h+2.3,z,w*0.43,3.3,d*0.38,color,0)
    batch.post(x,h+5,z,0.24,7.8,'#526477')
    batch.box(x,h+2.15,z,w*0.44,0.7,d*0.39,'#577781',0)
  }
  const floors = Math.max(1, Math.floor((h-4.3)/3.35))
  const story = (h-4.3)/floors
  for (let side=0;side<4;side++) {
    const f = new Facade(batch,b,side), width = f.side ? d : w, depth = (f.side ? w : d)/2
    const bays = Math.max(2,Math.floor(width / (tower ? 4.4 : 3.45))), span = (width-0.8)/bays
    const full = side === frontSide && shop >= 0
    const trimColor = full ? shops[shop][1] : '#435465'
    if (inside && !full) f.part(0,2.13,depth-0.18,width,4.25,0.35,color,batch.wall,0,true)
    if (full && inside) interior(f,depth,width,shop)
    if (full || shop >= 0 && (side === 0 || side === 2)) {
      const [label,accent] = shops[shop]
      const storefront = (u:number, length:number) => {
        f.part(u,1.77,depth+0.05,length,3.3,0.14,'#284454',batch.wall,165,inside)
        f.part(u,1.72,depth+0.137,length-0.13,2.6,0.04,'#477b86',batch.shopGlass)
        f.part(u,2.56,depth+0.167,length,0.067,0.1,'#f0e3c5')
        const n = Math.max(1, Math.round(length/1.95))
        for (let k=0;k<=n;k++) {
          f.part(u-length/2+length*k/n,1.7,depth+0.18,0.105,3.3,0.12,'#1e3846')
          if (k<n) f.part(u-length/2+length*(k+0.5)/n,1.25,depth+0.165,length/n*0.75,0.8,0.015,'#3b616c')
        }
        f.part(u,0.32,depth+0.185,length,0.47,0.17,'#56616a')
      }
      const length = width/2 - 1.42
      for (const s of [-1,1]) storefront(s*(1.42+length/2),length-0.1)
      if (!inside || !full) {
        f.part(0,1.7,depth+0.08,2.78,3.25,0.2,'#213b4e')
        for (const s of [-1,1]) {
          f.part(0.68*s,1.73,depth+0.19,1.18,2.92,0.1,'#42798a',batch.glass)
          f.part(s*0.2,1.32,depth+0.27,0.05,0.68,0.09,'#f4ca6d')
        }
      }
      f.part(0,3.96,depth+0.2,width+0.04,1.34,0.44,accent)
      f.label(0,3.96,depth+0.44,Math.min(width*0.76,5.5),1.19,label,accent)
      const count = Math.floor(width/0.58)
      for (let i=0;i<count;i++) {
        const u = -width/2+(i+0.5)*width/count
        const fabric = i%2 || shop%3 === 1 ? accent : '#fff1d5'
        const p = f.at(u,depth+0.86)
        batch.piece('box',p.x,3.13,p.z,width/count,0.105,1.22,fabric,72,batch.wall,f.yaw,0.29)
        f.part(u,2.82,depth+1.44,width/count,0.32,0.085,fabric,batch.wall,72)
      }
      if (full) {
        const p = f.at(-width*0.26,depth+1.04)
        f.part(-width*0.26,5.42,depth+0.96,0.1,0.12,2.04,'#364052')
        f.part(-width*0.26,4.57,depth+1.11,0.24,1.48,1.45,accent)
        for (const dir of [0,2]) {
          const sign = new Facade(batch,f.at(-width*0.26,depth+1.11),dir)
          sign.label(0,4.57,0.127,1.38,1.38,['☕','书','市','B','F','泊','C','7','花','M','茶','食'][shop],accent)
        }
        if (inside) {
          batch.post(p.x,0.47,p.z,0.95,0.79,'#d68554',72)
          batch.piece('leaf',p.x,1.16,p.z,1.38,1.28,1.32,'#64a737',72)
          batch.collision.add(p.x,p.z,0.85,0.85,1.32)
        }
      }
    } else {
      f.part(0,2.1,depth+0.01,width,4.05,0.1,trimColor)
      for (let k=0;k<bays;k++) {
        const u = (k-(bays-1)*0.5)*span
        f.part(u,1.89,depth+0.08,span-0.32,3.32,0.09,glass,batch.glass)
        f.part(u,1.92,depth+0.16,0.09,3.5,0.1,'#2c4756',batch.wall,72)
      }
    }
    f.part(0,4.45,depth+0.06,width+0.4,0.38,0.42,trim)
    if (tower || h > 26) {
      for (let j=0;j<floors;j++) {
        const y = 4.3+story*(j+0.51)
        f.part(0,y,depth+0.05,width-0.42,story*0.82,0.14,glass,batch.glass,0)
        if (j%3 === 0) f.part(0,y-story*0.45,depth+0.14,width+0.12,0.2,0.4,trim)
        for (let k=0;k<bays;k++) if (random.next()<0.32) {
          f.part((k-(bays-1)*0.5)*span,y,depth+0.123,span*0.92,story*0.74,0.034,glass,batch.windows)
        }
      }
      for (let k=0;k<=bays*2;k++) {
        const major = k%4 === 0
        f.part((k-bays)*span/2,(h+4.2)/2,depth+0.185,major ? 0.26 : 0.1,h-4.2,major ? 0.4 : 0.11,major ? trim : '#344b5b')
      }
    } else {
      for (let j=0;j<floors;j++) for (let k=0;k<bays;k++) {
        const y = 4.3+story*(j+0.53), u = (k-(bays-1)*0.5)*span
        const winW = span*0.66, winH = Math.min(2.4,story*0.61)
        f.part(u,y,depth+0.1,winW+0.23,winH+0.2,0.23,trim)
        f.part(u,y,depth+0.235,winW,winH,0.06,glass,random.next()<0.38 ? batch.windows : batch.glass)
        f.part(u,y,depth+0.293,0.085,winH,0.055,'#2c5064',batch.wall,72)
        f.part(u,y-winH/2,depth+0.24,winW+0.48,0.17,0.56,trim,batch.wall,72)
        if (k%3 === 1 && !tower) {
          f.part(u,y-winH/2-0.18,depth+0.49,span-0.17,0.27,1.1,trim)
          f.part(u,y-winH/2+0.34,depth+1.01,span-0.17,0.79,0.12,'#566c76')
          f.part(u,y-winH/2+0.77,depth+1.01,span-0.08,0.09,0.18,'#f5dcb2')
        }
      }
    }
  }
}

/** 有实体门洞的咖啡馆和书屋。室内与街道共用相机及碰撞。 */
function interior(f: Facade, depth: number, width: number, shop: number) {
  const b = f.batch, door = f.at(0,depth)
  b.plan.sites.push({ ...door, kind: 'door', name: shop === 0 ? '海湾咖啡' : '海风书屋',
    info: shop === 0 ? '本日特调是柑橘冰咖啡。靠窗的位置可以看到云杉大道。' : '书架上有一本《晴湾市散步指南》。' })
  f.part(0,0.095,0,width,0.11,depth*2,'#d79f67')
  f.part(0,3.75,depth,width,0.96,0.42,'#264650',b.wall,165,true)
  f.part(0,2.09,depth-6.7,width,4.25,0.28,'#e6b98b',b.wall,165,true)
  f.part(0,0.66,depth-5.1,width*0.7,1.02,1.12,'#a86842',b.wall,72,true)
  f.part(0,1.23,depth-5.1,width*0.72,0.13,1.29,'#fff3d4')
  f.label(0,2.66,depth-6.53,4.94,1.32,shops[shop][0],shops[shop][1])
  for (const side of [-1,1]) {
    f.part(3.45*side,0.58,depth-2.28,1.5,0.82,1.25,'#996243',b.wall,72,true)
    f.part(3.45*side,1.03,depth-2.28,1.62,0.14,1.4,'#fae2c0')
    f.part(3.45*side,3.46,depth-2.28,0.85,0.28,0.79,'#fff4b5',b.light)
    for (let k=0;k<7;k++) f.part(side*(width/2-0.87),0.66+k*0.43,depth-3.45,1.34,0.18,5.26,'#684136',b.wall,72,true)
    for (let k=0;k<15;k++) f.part(3.45*side+0.075*k,1.48,depth-5.1,0.069,0.45,0.27,walls[k%walls.length])
  }
}
