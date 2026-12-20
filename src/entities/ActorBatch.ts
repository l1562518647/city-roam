import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, DynamicDrawUsage, IcosahedronGeometry,
  InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, type Scene,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const geometry = {
  box: new BoxGeometry(),
  bevel: new RoundedBoxGeometry(1,1,1,1,0.17),
  soft: new RoundedBoxGeometry(1,1,1,2,0.33),
  sphere: new IcosahedronGeometry(0.5,1),
  tube: new CylinderGeometry(0.5,0.5,1,14),
  light: new BoxGeometry(),
  shade: new CircleGeometry(0.5,16),
}
type Shape = keyof typeof geometry

/** 共用几何体与矩阵栈，将所有活动角色和车辆按形状批量绘制。 */
export class ActorBatch {
  private mesh = new Map<Shape,InstancedMesh>()
  private lit = new MeshLambertMaterial()
  private bulbs = new MeshBasicMaterial()
  private shade = new MeshBasicMaterial({ transparent:true, opacity:0.21, depthWrite:false })
  private transform = new Object3D()
  private stack = Array.from({length:14},()=>new Matrix4())
  private depth = 0
  private color = new Color()
  private swatches = new Map<string,Color>()
  count = 0

  constructor(scene: Scene, cars:number, people:number) {
    const limit:Record<Shape,number> = {
      box:cars*42+people*21+260, bevel:cars*46+people*19+70, soft:cars*4+90,
      tube:cars*16+people*3+80, light:cars*8+700, shade:people*2+cars*4+100,
      sphere:people*4+cars*2+90,
    }
    for (const k of Object.keys(geometry) as Shape[]) {
      const m = new InstancedMesh(geometry[k],k==='light'?this.bulbs:k==='shade'?this.shade:this.lit,limit[k])
      m.count = 0
      m.frustumCulled = false
      m.castShadow = m.receiveShadow = k !== 'light' && k !== 'shade'
      m.instanceMatrix.setUsage(DynamicDrawUsage)
      this.mesh.set(k,m)
      scene.add(m)
    }
  }
  private local(x:number,y:number,z:number,w:number,h:number,d:number,rx:number,ry:number,rz:number) {
    const o = this.transform
    o.position.set(x,y,z)
    o.rotation.set(rx,ry,rz,'YXZ')
    o.scale.set(w,h,d)
    o.updateMatrix()
    return o.matrix
  }
  push(x:number,y:number,z:number, rx=0,ry=0,rz=0,scale=1) {
    const m = this.local(x,y,z,scale,scale,scale,rx,ry,rz)
    this.stack[this.depth+1].multiplyMatrices(this.stack[this.depth],m)
    this.depth++
  }
  pop() { this.depth-- }
  part(kind:Shape,x:number,y:number,z:number,w:number,h:number,d:number,color:string,rx=0,ry=0,rz=0) {
    const m = this.mesh.get(kind)!
    const local = this.local(x,y,z,w,h,d,rx,ry,rz)
    local.premultiply(this.stack[this.depth])
    m.setMatrixAt(m.count,local)
    let c = this.swatches.get(color)
    if (!c) {
      c = this.color.set(color).clone()
      this.swatches.set(color,c)
    }
    m.setColorAt(m.count++,c)
    this.count++
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,rx=0,ry=0,rz=0) {
    this.part('box',x,y,z,w,h,d,color,rx,ry,rz)
  }
  bevel(x:number,y:number,z:number,w:number,h:number,d:number,color:string,rx=0,ry=0,rz=0) {
    this.part('bevel',x,y,z,w,h,d,color,rx,ry,rz)
  }
  shadow(x:number,y:number,z:number,w:number,d:number) {
    this.part('shade',x,y,z,w,d,1,'#122739',-Math.PI/2)
  }
  begin() {
    this.depth = this.count = 0
    for(const m of this.mesh.values()) m.count = 0
  }
  end() {
    for(const m of this.mesh.values()) {
      if(m.count>m.instanceMatrix.count) throw new Error('动态实例数量超过对象池容量')
      m.visible = m.count>0
      if (!m.visible) continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0,m.count*16)
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) {
        m.instanceColor.clearUpdateRanges()
        m.instanceColor.addUpdateRange(0,m.count*3)
        m.instanceColor.needsUpdate = true
      }
    }
  }
}
