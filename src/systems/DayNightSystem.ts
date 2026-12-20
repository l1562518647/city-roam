import { BackSide, Color, DirectionalLight, Fog, HemisphereLight, Mesh, ShaderMaterial, SphereGeometry, Vector3, type Scene } from 'three'
import type { GameConfig } from '../config/GameConfig'
import { clamp, lerp, TAU, wrap, type Point } from '../utils/math'

const stops = [
  [0,'#0c152e','#22395c','#96c6ff',0.45,0.88,1],
  [4.7,'#0c152e','#22395c','#96c6ff',0.45,0.88,1],
  [6,'#6266af','#ffb788','#ff976c',1.87,1.4,0.39],
  [8,'#329ce3','#d7f3f4','#ffebcc',2.42,1.99,0],
  [14.8,'#299de8','#d9f5ff','#fff4dc',2.55,2.02,0],
  [17.7,'#5975be','#ffbe86','#ffb163',2.57,1.72,0.1],
  [18.7,'#4b477e','#f68062','#ff835d',1.89,1.18,0.6],
  [19.7,'#1b2457','#394971','#9fa4ff',0.52,1.05,0.98],
  [21,'#0c152e','#22395c','#96c6ff',0.45,0.88,1],
  [24,'#0c152e','#22395c','#96c6ff',0.45,0.88,1],
] as const
const keyframes = stops.map(([time,high,low,sun,strength,fill,night]) => ({
  time, high:new Color(high), low:new Color(low), sun:new Color(sun), strength, fill, night,
}))
const overcast = new Color('#8094a8'), pale = new Color('#d7e0e4')

/** 太阳、雾、穹顶与人造灯光共用一条色彩时间轴。 */
export class DayNightSystem {
  hour: number
  night = 0
  private sun = new DirectionalLight()
  private ambient = new HemisphereLight(0xebf6ff,0xffeacc)
  private uniforms = {
    topColor: {value: new Color()}, horizon: {value: new Color()},
    sunDir: {value: new Vector3()}, night: { value:0 }, time: {value:0}, wet: {value:0},
  }
  private fog = new Fog(0xe3f6ff)
  private sky: Mesh

  constructor(scene:Scene, readonly config:GameConfig) {
    this.hour = config.weather.startHour
    this.sun.castShadow = true
    const size = config.city.shadowRange/2
    Object.assign(this.sun.shadow.camera,{ left:-size,right:size,bottom:-size,top:size,near:2,far:360 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(2048,2048)
    this.sun.shadow.bias = -0.00023
    this.sun.shadow.normalBias = 0.025
    this.sun.shadow.radius = 1.65
    this.sky = new Mesh(new SphereGeometry(840,32,16),new ShaderMaterial({
      side: BackSide, depthWrite: false, uniforms:this.uniforms,
      vertexShader: 'varying vec3 ray; void main(){ ray = position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 ray;
      uniform vec3 topColor, horizon, sunDir;
      uniform float night,time,wet;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453123); }
      float noise(vec2 p){
        vec2 cell=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),
          mix(hash(cell+vec2(0.,1.)),hash(cell+vec2(1.,1.)),f.x),f.y);
      }
      void main(){
        vec3 n=normalize(ray);
        float h=clamp(n.y,0.,1.);
        vec3 col=mix(horizon,topColor,pow(min(1.,h*1.72),0.62));
        float glow=clamp(dot(n,sunDir),0.,1.);
        col += (pow(glow,22.)*0.24+smoothstep(.9993,.99955,glow)*1.2)*vec3(1.,.86,.61)*(1.-night)*(1.-wet);
        vec2 p=n.xz/(h+0.045)*1.35+vec2(time*.008,0.);
        float cloud=noise(p)*.66+noise(p*2.2)*.23+noise(p*5.5)*.11;
        col=mix(col,mix(vec3(1.,.985,.95),horizon,.25),smoothstep(.59,.71,cloud)*.76*smoothstep(.06,.3,h)*(1.-night)*(1.-wet));
        vec2 st=vec2(atan(n.z,n.x),n.y)*220.;
        col+=smoothstep(.995,.999,hash(floor(st)))*(1.-smoothstep(.07,.26,length(fract(st)-.5)))*night*smoothstep(.01,.24,h);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }))
    this.sky.renderOrder=-1
    this.sky.frustumCulled=false
    scene.add(this.sky,this.sun,this.sun.target,this.ambient)
    scene.fog = config.weather.fogEnabled ? this.fog : null
  }

  update(dt:number,p:Point,wet=0) {
    this.hour = wrap(this.hour + dt*24/this.config.city.dayLengthSeconds,24)
    const j = keyframes.findIndex(frame=>frame.time>this.hour)
    const a = keyframes[j-1], b = keyframes[j], k = (this.hour-a.time)/(b.time-a.time)
    this.night = lerp(a.night,b.night,k)
    const u = this.uniforms
    u.night.value=this.night
    u.time.value+=dt
    u.wet.value=wet
    u.topColor.value.copy(a.high).lerp(b.high,k).lerp(overcast,wet*(1-this.night*0.9))
    u.horizon.value.copy(a.low).lerp(b.low,k).lerp(pale,wet*(1-this.night*0.92))
    this.sky.position.set(p.x,2,p.z)
    this.fog.color.copy(u.horizon.value)
    this.fog.near=this.config.weather.fogNear*(1-wet*0.5)
    this.fog.far=this.config.weather.fogFar*(1-wet*0.47)
    this.sun.color.copy(a.sun).lerp(b.sun,k)
    this.sun.intensity=lerp(a.strength,b.strength,k)*(1-0.7*wet)
    this.ambient.intensity=lerp(a.fill,b.fill,k)*(1-0.14*wet)+0.25*this.night
    this.ambient.color.setRGB(0.91-this.night*0.49,0.96-this.night*0.42,1)
    this.ambient.groundColor.setRGB(1-this.night*0.69,0.87-this.night*0.51,0.74-this.night*0.3)
    const phase = (this.hour-6)*TAU/24
    u.sunDir.value.set(-Math.cos(phase),clamp(Math.abs(Math.sin(phase))*1.12,0.26,1.12),0.46).normalize()
    this.sun.target.position.set(Math.round(p.x),0,Math.round(p.z))
    this.sun.position.copy(this.sun.target.position).addScaledVector(u.sunDir.value,172)
  }
}
