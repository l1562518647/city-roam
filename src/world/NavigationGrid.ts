import { clamp, distance, distSq, type Point } from '../utils/math'
import type { CityPlan } from './CityPlan'
import type { CollisionWorld } from './CollisionWorld'
import { WALK_LINE } from './RoadGenerator'

/** 小根堆中只保留格子编号和预计总路程。 */
class Queue {
  ids:number[]=[]
  costs:number[]=[]
  push(id:number,cost:number) {
    let i=this.ids.length
    while(i>0) {
      const parent=(i-1)>>1
      if(this.costs[parent]<=cost) break
      this.ids[i]=this.ids[parent];this.costs[i]=this.costs[parent];i=parent
    }
    this.ids[i]=id;this.costs[i]=cost
  }
  pop() {
    const first=this.ids[0], id=this.ids.pop()!, cost=this.costs.pop()!
    if(this.ids.length) {
      let i=0
      while(i*2+1<this.ids.length) {
        let child=2*i+1
        if(child+1<this.ids.length && this.costs[child+1]<this.costs[child]) child++
        if(this.costs[child]>=cost) break
        this.ids[i]=this.ids[child];this.costs[i]=this.costs[child];i=child
      }
      this.ids[i]=id;this.costs[i]=cost
    }
    return first
  }
}
const directions=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]

/** 惰性采样的 A* 网格。步行优先使用斑马线，驾车优先走道路，不穿越建筑。 */
export class NavigationGrid {
  private size: number
  private cell: number
  private cost: Uint8Array
  private parent: Int32Array
  private distance: Float32Array
  private closed: Uint8Array
  private radius: number
  private queue=new Queue()
  constructor(readonly plan:CityPlan,readonly world:CollisionWorld,readonly driving=false) {
    this.cell=driving?3:2
    this.size=Math.ceil((plan.bounds.r-plan.bounds.l+plan.city.roadWidth)/this.cell)+1
    const n=this.size*this.size
    this.cost=new Uint8Array(n);this.parent=new Int32Array(n)
    this.distance=new Float32Array(n);this.closed=new Uint8Array(n)
    this.radius=driving?1.3:0.44
  }
  private point(id:number) {
    const h=this.plan.city.roadWidth/2
    return {x:this.plan.bounds.l-h+id%this.size*this.cell,z:this.plan.bounds.t-h+Math.floor(id/this.size)*this.cell}
  }
  private costAt(id:number) {
    if(this.cost[id]) return this.cost[id]
    const p=this.point(id)
    if(this.world.blocked(p,this.radius)) return this.cost[id]=255
    const x=this.plan.nearest('x',p.x),z=this.plan.nearest('z',p.z)
    const a=Math.abs(x.at-p.x)-x.half,b=Math.abs(z.at-p.z)-z.half
    const road=a<0 || b<0
    if(this.driving) return this.cost[id]=road ? 10 : 43
    const cross=Math.abs(a-WALK_LINE)<1.52 || Math.abs(b-WALK_LINE)<1.52
    return this.cost[id]=road && !cross ? 24 : 10
  }
  private clear(a:Point,b:Point) {
    return this.world.cast({...a,y:0.65},{...b,y:0.65},this.radius)===1
  }
  private closest(p:Point) {
    const h=this.plan.city.roadWidth/2
    const x=Math.round((p.x-this.plan.bounds.l+h)/this.cell)
    const z=Math.round((p.z-this.plan.bounds.t+h)/this.cell)
    let id=-1, best=Infinity
    for(let r=0;r<=5;r++) {
      for(let i=clamp(x-r,0,this.size-1);i<=Math.min(x+r,this.size-1);i++) {
        for(let j=clamp(z-r,0,this.size-1);j<=Math.min(z+r,this.size-1);j++) {
          if(r>0 && Math.abs(i-x)!==r && Math.abs(j-z)!==r) continue
          const n=j*this.size+i, q=this.point(n), d=distSq(p,q)
          if(d<best && this.costAt(n)!==255 && this.clear(p,q)) { best=d;id=n }
        }
      }
      if(id>=0 && r>0) break
    }
    return id
  }
  find(start:Point,end:Point): Point[] {
    const a={x:start.x,z:start.z},b={x:end.x,z:end.z}
    if(distSq(a,b)<12**2 && this.clear(a,b)) return [a,b]
    const first=this.closest(a), last=this.closest(b)
    if(first<0 || last<0) return []
    const {closed,queue,size}=this
    this.distance.fill(Infinity);closed.fill(0)
    this.distance[first]=0
    queue.ids.length=queue.costs.length=0
    queue.push(first,0)
    const target=this.point(last)
    // 极端配置下限制单次搜索量，无路径时保留方位指示。
    let budget=25000
    while(queue.ids.length && budget>0) {
      const id=queue.pop()
      if(closed[id]) continue
      if(id===last) {
        const result:Point[]=[b]
        let current=id
        while(current!==first) {
          const at=this.point(current), before=this.point(this.parent[current])
          if(result.length===1 || distSq(before,result.at(-1)!)>10**2 || !this.clear(before,result.at(-1)!)) result.push(at)
          current=this.parent[current]
        }
        const beginning=this.point(first)
        if(!this.clear(a,result.at(-1)!)) result.push(beginning)
        result.push(a)
        return result.reverse()
      }
      budget--
      closed[id]=1
      const p=this.point(id)
      for (const [u,v] of directions) {
        const next=id+u+v*size
        if(next<0 || next>=closed.length || id%size+u<0 || id%size+u>=size || closed[next]) continue
        const weight=this.costAt(next)
        if(weight===255) continue
        const g=this.distance[id]+(u && v?Math.SQRT2:1)*weight
        if(g>=this.distance[next]-0.0001) continue
        const q=this.point(next)
        if(!this.clear(p,q)) continue
        this.distance[next]=g;this.parent[next]=id
        queue.push(next,g+distance(q,target)*11/this.cell)
      }
    }
    return []
  }
}
