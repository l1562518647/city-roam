import { controls } from '../config/GameConfig'
import type { AIVehicleController } from '../entities/Vehicle/AIVehicleController'
import type { NavigationSystem } from '../systems/NavigationSystem'
import { clamp, distance, distSq, TAU, type Point } from '../utils/math'
import type { CityPlan, Site, Zone } from '../world/CityPlan'

const zones:Record<Zone,string>={
  homes:'#b9cacc',retail:'#f0d4a3',square:'#f1dfbf',parking:'#b0c7cb',
  park:'#8ac891',offices:'#c2d5d4',civic:'#eed9b5',station:'#a3cebf',
}
const ink='#153949',gold='#ffca3a',blue='#2784c0',mint='#13ab95',ivory='#fffdf1'
export interface MapPoint extends Point { name:string; site?:Site; kind:'point'|'vehicle'|'landmark'|'door'|'bus'|'custom' }

/** 把地面、街区、建筑、道路和海岸线预绘到一张底图；两张地图共享坐标变换。 */
export class Minimap {
  private sheet=document.createElement('canvas')
  private sheetScale: number
  private side: number
  private mid: Point
  private scale=1
  private center: Point
  private large=false
  private ctx: CanvasRenderingContext2D
  private size=0
  private px=1
  private marks:MapPoint[]=[]
  zoom=1
  pan:Point|null=null
  private miniCtx
  private atlasCtx
  constructor(readonly plan:CityPlan,readonly navigation:NavigationSystem,readonly traffic:AIVehicleController,
    readonly small:HTMLCanvasElement,readonly atlas:HTMLCanvasElement) {
    const {l,r,t,b}=plan.bounds
    this.mid={x:(l+r)/2,z:(t+b)/2};this.center=this.mid
    this.side=r-l+plan.city.roadWidth+44
    this.sheet.width=this.sheet.height=Math.min(2048,Math.ceil(this.side*2.5))
    this.sheetScale=this.sheet.width/this.side
    this.miniCtx=small.getContext('2d')!;this.atlasCtx=atlas.getContext('2d')!
    this.ctx=this.miniCtx
    this.build()
  }

  private build() {
    const g=this.sheet.getContext('2d')!,{l,r,t,b}=this.plan.bounds, shore=this.plan.city.roadWidth/2
    g.translate(this.sheet.width/2,this.sheet.height/2)
    g.scale(this.sheetScale,this.sheetScale);g.translate(-this.mid.x,-this.mid.z)
    g.fillStyle='#68b8c8';g.fillRect(l-70,t-70,r-l+140,b-t+140)
    g.fillStyle=ivory;g.fillRect(l-shore-3,t-shore-3,r-l+shore*2+6,b-t+shore*2+6)
    g.fillStyle='#627e89';g.fillRect(l-shore,t-shore,r-l+shore*2,b-t+shore*2)
    for(const block of this.plan.blocks) {
      const {l,t,r,b,zone,x,z}=block
      g.fillStyle='#f4efd6';g.fillRect(l,t,r-l,b-t)
      g.fillStyle=zones[zone];g.fillRect(l+2,t+2,r-l-4,b-t-4)
      if(zone==='park') {
        g.fillStyle='#cce4b0';g.fillRect(x-2,t+2,4,b-t-4);g.fillRect(l+2,z-2,r-l-4,4)
        for(let i=-2;i<=2;i++) for(const s of [-1,1]) {
          g.fillStyle='#64b487';g.beginPath();g.arc(x+i*9,z+s*(13+i*3),3,0,TAU);g.fill()
        }
      }
      if(zone==='parking') {
        g.fillStyle='#f0edd9'
        for(let i=l+8;i<r-8;i+=5) for(const s of [-1,1]) g.fillRect(i,z+9*s-4,1,8)
      }
    }
    for(const a of this.plan.buildings) {
      g.fillStyle='#879fa8';g.fillRect(a.x-a.w/2+1,a.z-a.d/2+1,a.w,a.d)
      g.fillStyle='#a1b8bc';g.fillRect(a.x-a.w/2,a.z-a.d/2,a.w,a.d)
      g.fillStyle='#bbcdd0';g.fillRect(a.x-a.w/2,a.z-a.d/2,a.w,1.5)
    }
    g.lineWidth=0.85;g.setLineDash([4,3]);g.strokeStyle='#e6d69c'
    for (const road of this.plan.xs) if(road.main) {g.beginPath();g.moveTo(road.at,t);g.lineTo(road.at,b);g.stroke()}
    for (const road of this.plan.zs) if(road.main) {g.beginPath();g.moveTo(l,road.at);g.lineTo(r,road.at);g.stroke()}
  }
  /** 屏幕像素坐标与城市米制坐标互换，放大、拖动后仍可精确选点。 */
  private toScreen(p:Point) {
    return {x:this.size/2+(p.x-this.center.x)*this.scale,z:this.size/2+(p.z-this.center.z)*this.scale}
  }
  private world(x:number,y:number) {
    return {x:this.center.x+(x-this.size/2)/this.scale,z:this.center.z+(y-this.size/2)/this.scale}
  }
  pick(x:number,y:number):MapPoint|null {
    const at=this.world(x,y)
    const closest=this.marks.reduce<MapPoint|undefined>((a,b)=>!a || distSq(at,b)<distSq(at,a)?b:a,undefined)
    if(closest && distance(closest,at)*this.scale<14) return closest
    const p={...at};this.plan.constrain(p,0.4)
    if(distSq(p,at)>0.5) return null
    return {...p,kind:'custom',name:this.plan.district(p)}
  }
  move(x:number,y:number) {
    const start=this.pan??this.mid
    this.pan={x:start.x-x/this.scale,z:start.z-y/this.scale}
    this.clampCenter()
  }
  private clampCenter() {
    if(!this.pan) return
    const d=this.side*(1-1/this.zoom)/2
    this.pan.x=clamp(this.pan.x,this.mid.x-d,this.mid.x+d)
    this.pan.z=clamp(this.pan.z,this.mid.z-d,this.mid.z+d)
  }
  setZoom(factor:number,center?:Point) {
    this.zoom=clamp(this.zoom*factor,1,5)
    if(center) this.pan={x:center.x,z:center.z}
    if(this.zoom===1) this.pan=null
    this.clampCenter()
  }
  private disk(p:Point,r:number,color:string,stroke='',width=1.5) {
    const g=this.ctx
    g.beginPath();g.arc(p.x,p.z,r,0,TAU);g.fillStyle=color;g.fill()
    if(stroke) {g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
  }
  private pin(point: MapPoint,active:boolean,stamped:boolean) {
    const large=this.large, g=this.ctx, p=this.toScreen(point)
    if(p.x<0 || p.z<0 || p.x>this.size || p.z>this.size) return
    if(large) this.marks.push(point)
    const vehicle=point.kind==='vehicle', carSize=large?5.5:4.5
    if(vehicle && !active) {
      this.disk(p,carSize,blue,ivory)
      g.fillStyle=ivory;g.fillRect(p.x-2.8,p.z-1.4,5.6,2.8)
      return
    }
    const color=active?gold:stamped?'#3ba880':point.kind==='door'?mint:point.kind==='bus'?blue:'#cc6150'
    const r=active?large?11:8:large?8:4.5
    this.disk(p,r,color,active?ink:ivory,active?2.6:1.6)
    if(!large && !active) return
    g.save();g.translate(p.x,p.z)
    if(active) {
      g.rotate(Math.PI/4);g.fillStyle=ink;g.fillRect(-r*0.4,-r*0.4,r*0.8,r*0.8)
    } else {
      g.font='bold 11px "Avenir Next","PingFang SC",sans-serif';g.textAlign='center';g.textBaseline='middle'
      g.fillStyle=ivory;g.fillText(stamped?'✓':point.kind==='door'?'店':point.kind==='bus'?'站':point.kind==='point'?'旗':'★',0,0.6)
    }
    g.restore()
  }
  render(large:boolean,p:Point,yaw:number) {
    this.large=large
    const canvas=large?this.atlas:this.small, g=this.ctx=large?this.atlasCtx:this.miniCtx
    this.size=canvas.clientWidth
    if(!this.size) return
    const n=this.size
    this.px=Math.min(2,Math.max(1.5,devicePixelRatio))
    const physical=Math.round(n*this.px)
    if(canvas.width!==physical) canvas.width=canvas.height=physical
    g.setTransform(physical/n,0,0,physical/n,0,0)
    const nav=this.navigation, driving=!!nav.cars.active
    this.center=large?this.pan??this.mid:p
    this.scale=large?n/this.side*this.zoom:n/(controls.mapRadius*(driving?2.5:1.62))
    const anchor=this.toScreen(this.mid), sz=this.side*this.scale
    g.fillStyle='#68b8c8';g.fillRect(0,0,n,n)
    g.drawImage(this.sheet,anchor.x-sz/2,anchor.z-sz/2,sz,sz)
    if(large) {
      this.marks.length=0
      g.strokeStyle='rgba(255,255,245,0.26)';g.lineWidth=0.8
      for(let i=1;i<8;i++) {
        g.beginPath();g.moveTo(n*i/8,0);g.lineTo(n*i/8,n);g.moveTo(0,n*i/8);g.lineTo(n,n*i/8);g.stroke()
      }
      g.fillStyle='rgba(36,67,78,.8)';g.textAlign='center';g.textBaseline='middle'
      g.font='bold '+(n>500?13:11)+'px "PingFang SC","Microsoft YaHei",sans-serif'
      const spots=[[-1,1,'天际金融区'],[0,2,'南岸住宅区'],[-2,-2,'西湾区'],[2,1,'东港区'],[1,0,'青禾公园'],[-2,0,'停车场'],[1,-1,'停车场'] ] as const
      for(const [i,j,name] of spots) {
        const block=this.plan.block(i,j)
        if(!block || n*this.zoom<510) continue
        const q=this.toScreen(block)
        g.fillText(name,q.x,q.z-(name==='青禾公园'?16:0))
      }
    }
    if(nav.route.length>1) {
      g.lineJoin='round';g.lineCap='round';g.beginPath()
      nav.route.forEach((v,i)=>{const q=this.toScreen(v);if(i)g.lineTo(q.x,q.z);else g.moveTo(q.x,q.z)})
      g.strokeStyle='#785736';g.lineWidth=large?5:5.2;g.stroke()
      g.strokeStyle=gold;g.lineWidth=large?3.3:3.5;g.stroke()
    }
    for(const v of this.traffic.cars) {
      const q=this.toScreen(v)
      if(q.x<0 || q.x>n || q.z<0 || q.z>n) continue
      g.save();g.translate(q.x,q.z);g.rotate(v.yaw);g.fillStyle='#fffcf0';g.fillRect(-1.3,-2.2,2.6,4.4);g.restore()
    }
    const goal=nav.goal
    for (const v of nav.cars.parked) if(v!==nav.cars.active) this.pin({x:v.x,z:v.z,name:'可驾驶车辆',kind:'vehicle'},false,false)
    for(const s of this.plan.sites) {
      const collected=nav.tasks.entries.some(e=>e.stamps.includes(s.name))
      this.pin({...s,site:s},false,collected)
    }
    for (const e of nav.tasks.entries) if (e.task.type==='reach_point' && large) {
      const t=e.task.target
      this.pin({...t,kind:'point',name:this.plan.district(t)},false,e.state==='claimed' || e.state==='completed')
    }
    if(goal) {
      const rad=n*0.426/this.scale, d=distance(goal,p)
      const local=!large && d>rad ? {...goal,x:p.x+(goal.x-p.x)*rad/d,z:p.z+(goal.z-p.z)*rad/d}:goal
      this.pin(local,true,false)
    }
    const pos=this.toScreen(p)
    g.save();g.translate(pos.x,pos.z);g.rotate(yaw)
    if(!large) {
      const gradient=g.createRadialGradient(0,0,8,0,0,63)
      gradient.addColorStop(0,'rgba(16,181,205,.66)');gradient.addColorStop(1,'rgba(16,181,205,0)')
      g.fillStyle=gradient;g.beginPath();g.moveTo(0,0);g.arc(0,0,63,-Math.PI*0.69,-Math.PI*0.31);g.fill()
    }
    const r=large?0.92:1
    g.scale(r,r);g.beginPath();g.moveTo(0,-12);g.lineTo(9,9);g.lineTo(0,5);g.lineTo(-9,9);g.closePath()
    g.lineJoin='round';g.strokeStyle=ink;g.lineWidth=5;g.stroke();g.strokeStyle=ivory;g.lineWidth=2;g.stroke()
    g.fillStyle='#069ab7';g.fill();g.restore()
  }
}
