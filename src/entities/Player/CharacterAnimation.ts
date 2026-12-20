import type { ActorBatch } from '../ActorBatch'
import { clamp, type Point } from '../../utils/math'

export interface Walker {
  position:Point; yaw:number; speed:number; phase:number
  bobTime:number; jumpHeight:number; ground:number
}
export interface Outfit { skin:string; hair:string; shirt:string; pants:string; shoes:string; scale:number; cap?:string }
export const tourist:Outfit={
  skin:'#f4ae78', hair:'#392b2a', shirt:'#ffa426', pants:'#263d54', shoes:'#ed4b30', scale:1, cap:'#ec4128',
}
const ivory = '#fff5d9'

/** 摆臂与异侧大腿同相，回摆时屈膝，腾空时双腿错开。正面朝 -Z。 */
export function drawWalker(b:ActorBatch, walker:Walker, outfit:Outfit, detail=2) {
  const { position:p, speed, yaw, jumpHeight:air, ground, phase } = walker
  const { skin, hair, shirt, pants, shoes, scale, cap } = outfit
  const swing=Math.sin(phase), movement=clamp(speed/2.3,0,1), run=clamp((speed-3.7)/4.5,0,1)
  const breath=Math.sin(walker.bobTime*2.76)*0.008
  const lift=movement*(0.028+0.026*run)*Math.abs(swing)
  const jump=clamp(air*3,0,1)
  b.push(p.x,ground,p.z,0,-yaw,0,scale)
  b.shadow(0,0.057,0,0.85+air*0.14,0.62)
  b.push(0,air+lift+0.825,0)
  if (detail===0) {
    b.box(0,0.32,0,0.53,0.72,0.3,shirt)
    b.box(0,0.93,0,0.31,0.44,0.37,skin)
    b.box(0,1.08,0.07,0.36,0.2,0.31,hair)
    for (const side of [-1,1]) b.box(0.12*side,-0.36,0,0.18,0.82,0.21,pants,swing*movement*0.35*side)
    b.pop();b.pop()
    return
  }
  const hero=detail===2
  const jacket = hero ? '#ed7121' : shirt
  for(const s of [-1,1]) {
    const leg=s*swing*movement*(0.48+0.4*run)*(1-jump)+jump*(s===1 ? 0.86 : -0.4)
    const knee=movement*Math.max(0,-Math.cos(phase)*s)*(0.55+run*0.7)+jump*(s===1?1.1:0.76)
    b.push(0.127*s,0,0,leg+0.05,0,s*0.017)
    b.bevel(0,-0.172,0,0.218,0.449,0.252,pants)
    b.push(0,-0.345,0,-knee-0.06)
    b.bevel(0,-0.161,0,0.18,0.366,0.212,pants)
    b.bevel(0,-0.363,-0.057,0.202,0.164,0.329,shoes)
    if(hero) {
      b.bevel(0,-0.264,0,0.187,0.12,0.218,ivory)
      b.bevel(0,-0.193,0,0.2,0.077,0.227,'#354d66')
      b.bevel(0,-0.433,-0.054,0.218,0.079,0.345,ivory)
      b.box(0,-0.342,0.102,0.13,0.042,0.023,ivory)
      b.box(0,-0.294,-0.141,0.145,0.04,0.061,ivory)
    }
    b.pop();b.pop()
  }
  b.push(0,breath,0,-0.029-run*0.19-jump*0.12,swing*movement*0.08,0)
  b.bevel(0,0.286,0,0.484,0.613,0.335,shirt)
  b.bevel(0,0.053,0,0.47,0.112,0.338,jacket)
  b.bevel(0,0.62,0,0.23,0.18,0.22,skin)
  if(hero) {
    b.part('soft',0,0.53,0.036,0.58,0.229,0.443,'#ffbf35',-0.39)
    b.bevel(0,0.6,-0.026,0.45,0.105,0.363,ivory)
    b.box(0,0.31,-0.169,0.025,0.5,0.016,'#ea7624')
    for(const s of [-1,1]) {
      b.bevel(0.176*s,0.37,0,0.075,0.495,0.406,'#254359',0,0,-s*0.092)
      b.bevel(0.176*s,0.36,-0.2,0.089,0.068,0.03,'#deb05e')
    }
    // 旅行背包的翻盖、搭扣、侧袋、徽章和卷起的地图。
    b.part('soft',0,0.28,0.224,0.433,0.551,0.245,'#143549',-0.087)
    b.bevel(0,0.327,0.26,0.427,0.397,0.199,'#19707a',-0.058)
    b.bevel(0,0.443,0.33,0.455,0.172,0.089,'#278993',-0.05)
    b.bevel(0,0.246,0.368,0.309,0.182,0.089,'#ce6933')
    b.box(0,0.294,0.409,0.307,0.044,0.017,'#ffc05c')
    b.box(0,0.443,0.38,0.084,0.081,0.012,'#fff3c9',0,0,Math.PI/4)
    b.box(0,0.443,0.388,0.044,0.044,0.01,'#f75b33',0,0,Math.PI/4)
    for(const side of [-1,1]) {
      b.box(side*0.154,0.372,0.37,0.033,0.19,0.028,'#804d33')
      b.box(side*0.154,0.354,0.39,0.046,0.042,0.018,'#ffd17e')
      b.bevel(side*0.22,0.212,0.226,0.071,0.18,0.14,'#15485f')
    }
    b.part('tube',0.214,0.333,0.248,0.069,0.18,0.069,ivory)
    b.part('tube',0.214,0.415,0.248,0.076,0.04,0.076,'#e04736')
  }
  for(const s of [-1,1]) {
    const a = -s*swing*movement*(0.43+0.32*run)*(1-jump) - s*jump*0.86
    b.push(0.279*s,0.49,0,a,0,s*(0.088+jump*0.61))
    b.bevel(0,-0.105,0,0.166,0.344,0.201,shirt)
    b.push(0,-0.25,0,0.129+0.44*run+jump*0.46)
    b.bevel(0,-0.103,0,0.148,0.265,0.172,hero?shirt:skin)
    if(hero) b.bevel(0,-0.229,0,0.154,0.073,0.177,jacket)
    b.bevel(0,-0.314,-0.008,0.139,0.166,0.16,skin)
    b.pop();b.pop()
  }
  b.push(0,0.883,-0.02,0.027+run*0.125,Math.sin(walker.bobTime*1.04)*0.042)
  if(hero) {
    b.part('soft',0,-0.034,-0.021,0.388,0.435,0.396,skin)
    b.part('soft',0,0.061,0.047,0.423,0.362,0.382,hair)
    for(const side of [-1,1]) {
      b.bevel(0.191*side,-0.049,-0.003,0.078,0.113,0.089,skin)
      b.bevel(0.164*side,0.071,-0.117,0.092,0.221,0.131,hair)
      b.bevel(0.078*side,-0.051,-0.22,0.04,0.065,0.022,'#271f23')
      b.box(0.079*side,-0.034,-0.235,0.013,0.013,0.007,ivory)
      b.box(0.088*side,0.012,-0.221,0.07,0.016,0.009,hair,0,0,side*0.09)
      b.bevel(0.089*side,-0.044,0.188,0.197,0.167,0.11,hair,0,0,-side*0.1)
    }
    b.bevel(0,-0.091,-0.227,0.054,0.039,0.029,'#de8557')
    b.box(0,-0.153,-0.21,0.075,0.012,0.011,'#9c523b')
    b.part('soft',0,0.17,0.006,0.506,0.257,0.502,cap!)
    b.bevel(0,0.108,-0.215,0.444,0.061,0.283,cap!,0.08)
    b.bevel(0,0.128,0.26,0.175,0.072,0.016,'#c02d22')
    b.bevel(0,0.112,0.27,0.127,0.036,0.016,ivory)
    b.part('tube',0,0.302,0,0.068,0.035,0.068,'#b42f27')
    b.box(0,0.189,-0.246,0.087,0.072,0.016,ivory,0,0,0.68)
  } else {
    b.bevel(0,-0.03,-0.025,0.343,0.39,0.37,skin)
    b.bevel(0,0.069,0.034,0.389,0.271,0.36,hair)
    b.box(0,0.018,0.125,0.351,0.285,0.16,hair)
    for (const s of [-1,1]) b.box(s*0.072,-0.055,-0.216,0.029,0.053,0.016,'#2a2630')
    if (cap) {
      b.bevel(0,0.154,0,0.42,0.173,0.438,cap)
      b.box(0,0.1,-0.21,0.38,0.04,0.18,cap)
    }
  }
  b.pop();b.pop();b.pop();b.pop()
}
