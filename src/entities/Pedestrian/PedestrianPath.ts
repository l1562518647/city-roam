import { distance, type Point } from '../../utils/math'
import { WALK_LINE } from '../../world/RoadGenerator'
import type { Junction, TrafficLightSystem } from '../../world/TrafficLightSystem'

export interface Corner extends Point { junction: Junction; links: WalkLink[] }
export interface WalkLink {
  from: Corner; to: Corner; dir: number; length: number; crossing: boolean; reverse: WalkLink
}

/** 每个街区四个转角，两两连接成环。只允许在相邻街区同一路口的斑马线横穿。 */
export function walkNetwork(lights: TrafficLightSystem) {
  const corners: Corner[]=[]
  const links: WalkLink[]=[]
  const map=new Map<Junction,Corner[]>()
  function connect(a: Corner, b: Corner, crossing=false) {
    const length=distance(a,b)
    const dir=a.x===b.x ? a.z<b.z?2:0 : a.x<b.x?1:3
    const ab={from:a,to:b,length,dir,crossing} as WalkLink
    const ba={from:b,to:a,length,dir:(dir+2)%4,crossing,reverse:ab}
    ab.reverse=ba
    a.links.push(ab);b.links.push(ba)
    if(!crossing) links.push(ab,ba)
  }
  const line=WALK_LINE+0.76
  for (const block of lights.plan.blocks) {
    const i=block.i-lights.plan.xs[0].id, j=block.j-lights.plan.zs[0].id
    const ring: Corner[]=[]
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const junction=lights.grid[i+u][j+v]
      const c: Corner={junction,links:[],x:u?block.r-line:block.l+line,z:v?block.b-line:block.t+line}
      corners.push(c);ring.push(c)
      if (!map.has(junction)) map.set(junction,[])
      const others=map.get(junction)!
      for (const other of others) if (other.x===c.x || other.z===c.z) connect(c,other,true)
      others.push(c)
    }
    for(let k=0;k<4;k++) connect(ring[k],ring[(k+1)%4])
  }
  return {corners,links}
}
