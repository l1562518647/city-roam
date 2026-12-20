import type { InputSystem } from '../systems/InputSystem'

/** 触屏用左侧摇杆，另一个触点留给原生画布拖动，按住可持续加速。 */
export function touchControls(input:InputSystem) {
  const stick=document.getElementById('joystick')!,nub=stick.querySelector('i')!
  const directions=['KeyD','KeyA','KeyS','KeyW']
  const move=(event:PointerEvent)=>{
    if(!stick.hasPointerCapture(event.pointerId) || !input.active) return
    const rect=stick.getBoundingClientRect()
    const x=event.clientX-rect.left-rect.width/2,y=event.clientY-rect.top-rect.height/2
    const max=rect.width*0.33
    const scale=max/Math.max(Math.hypot(x,y),max)
    nub.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
    const axes=[x,-x,y,-y]
    directions.forEach((code,i)=>{if (axes[i]*scale>max*0.3) input.press(code);else input.release(code)})
  }
  stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId);move(e)})
  stick.addEventListener('pointermove',move)
  stick.addEventListener('lostpointercapture',()=>{nub.style.transform='';directions.forEach(code=>input.release(code))})
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-touch]')) {
    const code=button.dataset.touch!
    button.addEventListener('pointerdown',e=>{button.setPointerCapture(e.pointerId);input.press(code)})
    button.addEventListener('lostpointercapture',()=>input.release(code))
  }
}
