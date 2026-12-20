import type { App } from '../App'

/** 读取上一帧渲染统计，帧率按真实墙钟计算，避免受补帧上限影响。 */
export class DebugPanel {
  private profile=document.getElementById('profile')!
  private frames=0
  private start=0
  fps=0
  get active(){return !this.profile.hidden}
  toggle() {this.profile.hidden=!this.profile.hidden;this.start=0}
  update(g:App) {
    if(!this.active) return
    const now=performance.now()
    if(!this.start) {this.start=now;this.frames=0}
    this.frames++
    if (now-this.start<500 && this.frames!==1) return
    if(this.frames>1) {
      this.fps=Math.round(this.frames*1000/(now-this.start));this.frames=0;this.start=now
    }
    const {render,memory}=g.engine.renderer.info
    const heap=(performance as Performance & {memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize
    this.profile.textContent=[
      'FPS  '+(this.fps||'…')+'    Draw calls  '+render.calls,
      '三角面  '+render.triangles.toLocaleString(),
      'JS 堆  '+(heap?Math.round(heap/1048576)+' MB':'浏览器未提供'),
      '几何体  '+memory.geometries+'  纹理  '+memory.textures,
      '静态实例  '+g.city.count.toLocaleString()+'  动态  '+g.actors.count.toLocaleString(),
      '车流  '+g.traffic.cars.length+'  行人  '+g.people.walkers.length+'  雨滴  '+g.weather.pool.active,
      '位置  '+g.focus.x.toFixed(1)+' / '+g.focus.z.toFixed(1),
    ].join('\n')
  }
}
