import type { ActorBatch } from '../ActorBatch'
import type { Vehicle } from './VehicleController'

const frame='#243444', glass='#2b5266', tire='#202839', white='#fff4da', rim='#b8ccd4'

/** 三种车身共用轮组和灯光。只有近车渲染门把手、轮辐及车牌。 */
export function drawCar(b:ActorBatch,c:Vehicle,ground:number,night:number,lod:number,driven:boolean) {
  const paint=c.color, roof=c.style===0?white:paint, suv=c.style===1
  const tail=c.brake?'#ff2714':night>0.25?'#ff4731':'#c33324'
  const lit=night>0.25, height=suv?0.69:0.59, shift=suv?0.23:0.09
  b.push(c.x,ground,c.z,0,-c.yaw)
  b.shadow(0,0.054,0,2.48,4.83)
  if(lod===0) {
    b.box(0,0.58,0,1.9,0.85,4.03,paint)
    b.box(0,1.18,shift,1.65,height,2.38,glass)
    b.box(0,1.19+height*0.5,shift,1.69,0.12,2.35,roof)
    for(const side of [-1,1]) {
      b.box(side*0.85,0.33,0,0.26,0.6,3.29,tire)
      b.part('light',side*0.59,0.67,-2.039,0.5,0.15,0.08,lit?'#ffffd2':'#cedae5')
      b.part('light',side*0.59,0.67,2.039,0.54,0.149,0.08,tail)
    }
    b.pop()
    return
  }
  b.bevel(0,0.396,0,1.867,0.3,4.123,frame)
  b.bevel(0,0.667,0,1.921,0.657,4.178,paint)
  b.bevel(0,0.945,0,1.874,0.174,3.96,paint)
  b.bevel(0,1.193,shift,1.724,height,2.62,glass)
  b.bevel(0,1.2+height*0.47,shift,1.757,0.147,2.246,roof)
  // 挡风玻璃与后窗倾角不同，B 柱和车架随车顶配色。
  b.bevel(0,1.233,shift-1.238,1.644,height+0.166,0.133,glass,0.58)
  b.bevel(0,1.235,shift+1.229,1.671,height+0.117,0.132,glass,-0.43)
  b.bevel(0,1.35,shift+1.219,1.42,0.068,0.105,'#598197',-0.43)
  for(const s of [-1,1]) {
    b.bevel(s*0.826,1.219,shift-1.203,0.095,height+0.157,0.094,roof,0.586)
    b.bevel(s*0.822,1.226,shift+1.192,0.114,height+0.082,0.138,roof,-0.435)
    b.box(s*0.874,1.223,shift+0.046,0.069,height-0.025,0.116,frame)
    b.bevel(s*0.926,0.959,0,0.098,0.092,2.96,frame)
    b.bevel(s*0.611,0.774,2.055,0.558,0.245,0.119,'#542e32')
    b.part('light',s*0.618,0.786,2.123,0.454,0.106,0.018,tail)
    b.part('light',s*0.776,0.711,2.126,0.128,0.05,0.022,'#ffb333')
    b.bevel(s*0.595,0.743,-2.064,0.596,0.255,0.13,frame)
    b.part('light',s*0.615,0.761,-2.135,0.47,0.142,0.027,lit?'#fffbd2':'#e2ebee')
    b.bevel(s*0.984,1.059,-0.87,0.271,0.146,0.169,paint)
    if(lod>1) {
      b.box(s*0.985,1.063,-0.791,0.197,0.093,0.042,glass)
      for (const u of [0.046,0.99]) b.bevel(s*0.96,0.803,u,0.038,0.057,0.25,frame)
      b.box(s*0.956,0.684,0.22,0.016,0.558,0.017,'#83634b')
      b.bevel(s*0.498,0.434,2.058,0.559,0.09,0.087,'#67777d')
      b.box(s*0.219,1.024,-1.68,0.12,0.025,0.67,roof)
      b.box(s*0.219,1.552+(suv?0.047:0),shift,0.12,0.011,1.93,c.style===0?paint:frame)
    }
    for (const side of [-1,1]) {
      b.push(s*0.898,0.342,side*1.286,0,side<0?-c.steering*0.38:0)
      b.part('tube',0,0,0,0.688,0.248,0.688,tire,0,0,Math.PI/2)
      b.part('tube',s*0.127,0,0,0.443,0.032,0.443,rim,0,0,Math.PI/2)
      if(lod>1) {
        b.part('tube',s*0.145,0,0,0.341,0.028,0.341,frame,0,0,Math.PI/2)
        for (let k=0;k<3;k++) b.box(s*0.16,0,0,0.029,0.334,0.068,'#e0ded2',k*Math.PI/3-c.spin)
      }
      b.pop()
    }
  }
  b.box(0,0.653,-2.098,0.635,0.266,0.068,frame)
  b.bevel(0,0.393,2.056,1.818,0.195,0.154,frame)
  b.bevel(0,0.713,2.099,0.587,0.206,0.031,'#edebdb')
  b.bevel(0,0.925,2.043,0.097,0.113,0.055,'#d7e0df',0,0,0.78)
  if(lod>1) {
    b.bevel(0,0.663,-2.146,0.479,0.127,0.045,white)
    for(let k=-3;k<=3;k++) b.box(k*0.06,0.722,2.12,k===-3?0.06:0.038,0.082,0.022,k===-3?'#40669d':frame)
    b.box(0,1.48+(suv?0.047:0),shift+1.146,1.697,0.089,0.205,roof)
    b.part('light',0,1.426+(suv?0.047:0),shift+1.208,0.63,0.051,0.057,tail)
    if (driven && c.speed<0) b.part('light',0,0.578,2.119,0.4,0.062,0.029,white)
  }
  b.pop()
}
