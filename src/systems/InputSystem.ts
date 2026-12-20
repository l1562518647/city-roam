import type { WalkInput } from '../entities/Player/PlayerController'

const keys = new Set(['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight','KeyE','KeyF','KeyM','KeyT','KeyC',
  'KeyH','KeyR','KeyP','KeyQ','KeyJ','KeyN','Space','Tab','Escape','Enter','F3','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'])

/** 逐帧取走按键边沿，丢失焦点时释放移动键。支持锁定鼠标和拖动两种视角。 */
export class InputSystem {
  private down = new Set<string>()
  private edges = new Set<string>()
  mouseX = 0
  mouseY = 0
  scroll = 0
  active = true
  onEscape = () => {}
  onBlur = () => {}
  private pointer: number|null=null
  private moved = 0
  private locked = false
  private leaving = false
  constructor(readonly canvas:HTMLCanvasElement) {
    window.addEventListener('keydown',event=>{
      if (event.metaKey || event.ctrlKey || event.altKey || !keys.has(event.code)) return
      if (!this.active && event.target instanceof HTMLButtonElement && ['Enter','Space','Tab'].includes(event.code)) return
      if (!this.active && event.code==='Tab' && !document.querySelector('#atlas:not([hidden])')) return
      event.preventDefault()
      if (event.repeat) return
      if(event.code==='Escape') { this.onEscape(); return }
      this.press(event.code)
    })
    window.addEventListener('keyup',event=>this.down.delete(event.code))
    window.addEventListener('blur',()=>{ this.reset(); this.onBlur() })
    document.addEventListener('visibilitychange',()=>{ if(document.hidden) { this.reset(); this.onBlur() } })
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('pointerdown',e=>{
      if(!this.active || this.locked || this.pointer!==null) return
      canvas.focus({preventScroll:true})
      this.pointer=e.pointerId; this.moved=0
      if(e.pointerType!=='mouse') canvas.setPointerCapture(e.pointerId)
    })
    window.addEventListener('pointerup', e=>{
      if(this.pointer!==e.pointerId) return
      if (this.moved<4 && e.pointerType==='mouse' && e.button===0 && e.target===canvas && this.active) {
        try { canvas.requestPointerLock?.()?.catch(()=>{}) } catch { /* 被禁用时仍可拖动 */ }
      }
      this.pointer=null
    })
    window.addEventListener('pointercancel',e=>{ if(this.pointer===e.pointerId) this.pointer=null })
    window.addEventListener('pointermove',e=>{
      if(!this.active || this.pointer!==e.pointerId || this.locked) return
      this.moved+=Math.abs(e.movementX)+Math.abs(e.movementY)
      this.mouseX+=e.movementX
      this.mouseY+=e.movementY
    })
    document.addEventListener('mousemove',e=>{
      if(!this.active || !this.locked) return
      this.mouseX+=e.movementX; this.mouseY+=e.movementY
    })
    document.addEventListener('pointerlockchange',()=>{
      const wasLocked=this.locked
      this.locked=document.pointerLockElement===canvas
      if(this.locked && !this.active) this.unlock()
      if(wasLocked && !this.locked && !this.leaving && this.active) this.onEscape()
      if(!this.locked) this.leaving=false
    })
    canvas.addEventListener('wheel',e=>{
      if(!this.active) return
      e.preventDefault()
      this.scroll+=Math.max(-1,Math.min(e.deltaY/100,1))
    },{passive:false})
  }
  press(code:string) {
    if(!this.down.has(code)) this.edges.add(code)
    this.down.add(code)
  }
  release(code:string) { this.down.delete(code) }
  held(code:string) { return this.down.has(code) }
  take(code:string) { return this.edges.delete(code) }
  get axes() {
    return { x: +this.held('KeyD')-+this.held('KeyA'), forward:+this.held('KeyW')-+this.held('KeyS') }
  }
  get walk():WalkInput {
    return { ...this.axes, sprint:this.held('ShiftLeft')||this.held('ShiftRight'),jump:this.take('Space') }
  }
  unlock() {
    if(document.pointerLockElement===this.canvas) {
      this.leaving=true; document.exitPointerLock()
    }
  }
  clearLook() { this.mouseX=this.mouseY=this.scroll=0 }
  reset() {
    this.pointer=null
    this.down.clear();this.edges.clear();this.clearLook()
  }
}
