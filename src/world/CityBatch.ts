import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry,
  InstancedMesh, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry, SRGBColorSpace, type Scene,
} from 'three'
import type { Point } from '../utils/math'
import { CollisionWorld } from './CollisionWorld'
import type { CityPlan } from './CityPlan'
import { TrafficLightSystem } from './TrafficLightSystem'

const shapes = {
  box: new BoxGeometry(),
  face: new PlaneGeometry(),
  leaf: new IcosahedronGeometry(0.5, 0),
  post: new CylinderGeometry(0.5,0.5,1,10),
  cone: new CylinderGeometry(0,0.5,1,8),
  disk: new CylinderGeometry(0.5,0.5,1,24),
}
type Shape = keyof typeof shapes
interface Bucket { kind: Shape; material: MeshLambertMaterial; data: number[]; range: number; x: number; z: number }
interface Tile extends Point { mesh: InstancedMesh; range: number }

/** 一张画布放置整座城市的标牌，合并到单个几何体。 */
class SignAtlas {
  private canvas = document.createElement('canvas')
  private context: CanvasRenderingContext2D
  private cells = new Map<string, number>()
  private positions: number[] = []
  private uv: number[] = []
  private indices: number[] = []

  constructor() {
    this.canvas.width = 2048
    this.canvas.height = 2048
    this.context = this.canvas.getContext('2d')!
  }

  add(x: number, y: number, z: number, w: number, h: number, yaw: number, text: string, bg: string, fg: string) {
    const key = text + bg + fg
    let id = this.cells.get(key)
    if (id === undefined) {
      id = this.cells.size
      if (id >= 64) return
      this.cells.set(key, id)
      const g = this.context, left = id % 4 * 512, top = Math.floor(id / 4) * 128
      g.fillStyle = bg
      g.fillRect(left, top, 512, 128)
      g.fillStyle = fg
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = '850 80px "Avenir Next", "PingFang SC", "Microsoft YaHei", sans-serif'
      g.save()
      g.translate(left + 256, top + 67)
      if (w / h < 2) g.scale(3.7,1.1)
      if (text === '☕') {
        g.fillRect(-22,-18,38,27)
        g.beginPath(); g.ellipse(-3,8,19,8,0,0,Math.PI*2); g.fill()
        g.beginPath(); g.arc(16,-6,9,-Math.PI/2,Math.PI/2); g.lineWidth=5; g.strokeStyle=fg; g.stroke()
        g.fillRect(-27,20,54,4)
        for (const x of [-14,-3,8]) {
          g.beginPath(); g.moveTo(x,-26); g.bezierCurveTo(x-4,-32,x+4,-34,x,-40); g.lineWidth=3; g.stroke()
        }
      } else g.fillText(text, 0, 0, 452)
      g.restore()
    }
    const i = this.positions.length / 3
    const u = (id % 4) / 4, v = 1 - Math.floor(id / 4) / 16
    for (const [horizontal,vertical] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      this.positions.push(x + Math.cos(yaw)*w*horizontal/2, y + h*vertical/2, z - Math.sin(yaw)*w*horizontal/2)
      this.uv.push(u + (horizontal === 1 ? 0.248 : 0.002), v - (vertical === 1 ? 0.002 : 0.0605))
    }
    this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }

  build(scene: Scene) {
    const map = new CanvasTexture(this.canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    geometry.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    const mesh = new Mesh(geometry, new MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x747474 }))
    mesh.receiveShadow = true
    scene.add(mesh)
  }
}

/** 低模物件按空间、材质和可视距离分桶。远处只保留建筑主体和地面。 */
export class CityBatch {
  readonly collision = new CollisionWorld()
  readonly lights: TrafficLightSystem
  readonly signs = new SignAtlas()
  readonly wall = new MeshLambertMaterial()
  readonly foliage = new MeshLambertMaterial()
  readonly shopGlass = new MeshLambertMaterial()
  readonly flat = new MeshLambertMaterial()
  readonly asphalt = new MeshLambertMaterial()
  readonly glass = new MeshLambertMaterial({ emissive: 0x071524 })
  readonly windows = new MeshLambertMaterial({ emissive: 0x071524 })
  readonly light = new MeshLambertMaterial()
  private buckets = new Map<string, Bucket>()
  private tiles: Tile[] = []
  private color = new Color()
  readonly lamps: Point[] = []
  private cameraArm = { value: 0 }
  count = 0

  constructor(readonly plan: CityPlan) {
    this.lights = new TrafficLightSystem(plan)
    // 用每簇树冠的包围球检测镜头至角色的视线。只剔除挡镜的枝叶，保留阴影。
    this.foliage.onBeforeCompile=shader=>{
      shader.uniforms.viewArm=this.cameraArm
      shader.vertexShader='uniform float viewArm;\n'+shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec3 crown=(modelViewMatrix * vec4(instanceMatrix[3].xyz,1.)).xyz;
        float radius=0.52*max(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        float along=clamp(-crown.z,0.,viewArm);
        float clearance=radius + mix(1.05,0.12,smoothstep(0.,max(1.,viewArm),along));
        if (length(crown+vec3(0.,0.,along)) < clearance) gl_Position=vec4(2.,2.,2.,1.);
      `)
    }
    this.foliage.customProgramCacheKey=()=>'nearby-crowns'
  }

  piece(kind: Shape, x: number, y: number, z: number, w: number, h: number, d: number, color: string,
    range = 165, material = this.wall, yaw = 0, pitch = 0, roll = 0) {
    const chunk = range === 0 ? 10000 : 125
    const i = Math.floor(x/chunk), j = Math.floor(z/chunk)
    const key = [i,j,kind,range,material.uuid].join('_')
    let batch = this.buckets.get(key)
    if (!batch) {
      batch = { kind, data: [], material, x: (i+0.5)*chunk, z: (j+0.5)*chunk, range }
      this.buckets.set(key, batch)
    }
    const c = this.color.set(color)
    batch.data.push(x,y,z,w,h,d,yaw,pitch,roll,c.r,c.g,c.b)
    this.count++
  }

  box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,range=165,yaw=0) {
    this.piece('box',x,y,z,w,h,d,color,range,this.wall,yaw)
  }
  ground(x:number,y:number,z:number,w:number,d:number,color:string,range=165,yaw=0) {
    this.piece('face',x,y,z,w,d,1,color,range,this.flat,yaw,-Math.PI/2)
  }
  glow(x:number,y:number,z:number,w:number,h:number,d:number,color='#fff4bf') {
    this.piece('box',x,y,z,w,h,d,color,165,this.light)
  }
  post(x:number,y:number,z:number,w:number,h:number,color:string,range=165) {
    this.piece('post',x,y,z,w,h,w,color,range)
  }
  solid(x:number,y:number,z:number,w:number,h:number,d:number,color:string,range=165) {
    this.box(x,y,z,w,h,d,color,range)
    this.collision.add(x,z,w,d,y+h/2,Math.max(0,y-h/2))
  }

  finish(scene: Scene) {
    const o = new Object3D()
    for (const {kind,data,material,range,x,z} of this.buckets.values()) {
      const instances = new InstancedMesh(shapes[kind],material,data.length/12)
      for (let i=0; i<data.length; i+=12) {
        o.position.set(data[i],data[i+1],data[i+2])
        o.scale.set(data[i+3],data[i+4],data[i+5])
        o.rotation.set(data[i+7],data[i+6],data[i+8],'YXZ')
        o.updateMatrix()
        instances.setMatrixAt(i/12,o.matrix)
        instances.setColorAt(i/12,this.color.setRGB(data[i+9],data[i+10],data[i+11]))
      }
      instances.computeBoundingSphere()
      instances.castShadow = (material === this.wall || material === this.foliage) && kind !== 'face'
      instances.receiveShadow = true
      instances.matrixAutoUpdate = false
      scene.add(instances)
      if (range) this.tiles.push({ mesh: instances, range, x, z })
    }
    this.buckets.clear()
    this.signs.build(scene)
  }

  update(p: Point, night: number, wet: number, arm=0) {
    this.cameraArm.value=arm
    for (const tile of this.tiles) {
      const dx = Math.max(0, Math.abs(tile.x - p.x)-62.5), dz = Math.max(0, Math.abs(tile.z - p.z)-62.5)
      tile.mesh.visible = dx*dx + dz*dz < tile.range*tile.range
    }
    this.light.emissive.setRGB(0.22 + night,0.15 + night*0.78,0.04 + night*0.43)
    this.windows.emissive.setRGB(0.006+night*0.96,0.014+night*0.62,0.026+night*0.27)
    this.shopGlass.emissive.setRGB(0.006+night*0.64,0.014+night*0.31,0.026+night*0.07)
    this.asphalt.color.setScalar(1 - wet * 0.45)
  }
}
