import type { App } from '../App'
import { distance } from '../utils/math'
import { Minimap, type MapPoint } from './Minimap'
import { icon } from './icons'

/** 大地图负责选点和缩放；分离拖动与点击，地图标记不改任务结算范围。 */
export class Atlas {
  readonly map:Minimap
  private canvas=document.querySelector<HTMLCanvasElement>('#atlas-canvas')!
  private heading=document.getElementById('map-heading')!
  private tip=document.getElementById('map-tip')!
  private sites=document.getElementById('sites')!
  private navigation
  private dragging:{x:number;y:number;distance:number}|null=null
  constructor(private game:App) {
    this.navigation=game.navigation
    const {navigation,city,traffic}=game
    this.map=new Minimap(city.plan,navigation,traffic,document.querySelector<HTMLCanvasElement>('#mini')!,this.canvas)
    const c=this.canvas
    c.addEventListener('wheel',e=>{
      e.preventDefault()
      this.zoom(e.deltaY>0?0.8:1.25)
    },{passive:false})
    c.addEventListener('pointerdown',e=>{
      c.setPointerCapture(e.pointerId)
      this.dragging={x:e.clientX,y:e.clientY,distance:0}
    })
    c.addEventListener('pointermove',e=>{
      if(!this.dragging) return
      const d=this.dragging, x=e.clientX-d.x, y=e.clientY-d.y
      d.x=e.clientX;d.y=e.clientY;d.distance+=Math.abs(x)+Math.abs(y)
      if(d.distance>4) {this.map.move(x,y);this.render()}
    })
    c.addEventListener('pointercancel',()=>{this.dragging=null})
    c.addEventListener('pointerup',e=>{
      if(this.dragging && this.dragging.distance<=4) {
        const rect=c.getBoundingClientRect(), at=this.map.pick(e.clientX-rect.left,e.clientY-rect.top)
        if(at) this.pin(at)
        else this.tip.textContent='这里是海面，请选择岛上的地点。'
      }
      this.dragging=null
    })
  }
  pin(at:MapPoint) {
    const {tasks,focus,city,navigation}=this.game
    if(city.collision.blocked(at,0.39)) {this.tip.textContent='这里有障碍，请选择门口、道路或空地。';return}
    if(at.kind==='landmark' && at.site && tasks.tracked?.state==='active' && tasks.tracked.task.type==='collect' &&
      !tasks.tracked.stamps.includes(at.site.name)) {
      tasks.selectedStamp=at.site
      navigation.marker=null
    } else navigation.marker={x:at.x,z:at.z,kind:'custom',name:at.name}
    navigation.update(0,focus,true)
    this.show()
  }
  clear() {
    this.navigation.marker=null;this.game.tasks.selectedStamp=null
    this.navigation.update(0,this.game.focus,true)
    this.show()
  }
  zoom(factor:number,player=false) {
    this.map.setZoom(factor,player?this.game.focus:undefined)
    this.render()
  }
  show() {
    const {goal,route,marker}=this.navigation,{tasks,city,focus}=this.game
    this.heading.textContent=goal?goal.name+' · '+Math.round(distance(goal,focus))+' m':'自由探索'
    this.tip.textContent=goal && !route.length?'暂无可行路线，可先沿方位标记靠近。':
      marker?'到达后自动恢复任务导航。':'点选地图或地点即可导航，滚轮缩放，拖动查看。'
    this.sites.replaceChildren()
    const locations:MapPoint[]=city.plan.sites.map(site=>({...site,site}))
    for(const e of tasks.entries) if(e.task.type==='reach_point') {
      const {target}=e.task
      locations.unshift({...target,kind:'point',name:city.plan.district(target)})
    }
    for(const s of locations) {
      const button=document.createElement('button')
      const kind=s.kind
      const stamped=tasks.entries.some(e=>e.stamps.includes(s.name))
      button.className=(s.name===goal?.name?'current ':'')+(stamped?'stamped':'')
      button.innerHTML=icon(stamped?'check':kind==='landmark'?'star':kind==='door'?'home':kind==='bus'?'bus':'flag')
      button.append(s.name)
      const dist=document.createElement('small')
      dist.textContent=Math.round(distance(s,focus))+' m';button.append(dist)
      button.addEventListener('click',()=>this.pin(s))
      this.sites.append(button)
    }
    this.render()
  }
  render() {
    if (!this.canvas.clientWidth) return
    this.map.render(true,this.game.focus,this.game.orbit.yaw)
    const ruler=document.getElementById('ruler')!,scale=this.canvas.clientWidth/(this.game.city.plan.bounds.r-this.game.city.plan.bounds.l+this.game.city.plan.city.roadWidth+44)*this.map.zoom
    const meters=scale>2?20:scale>1?50:100
    ruler.style.width=meters*scale+'px';ruler.textContent=meters+' m'
  }
}
