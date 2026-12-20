import assert from 'node:assert/strict'

// 默认种子下的连续旅程。只注入按键和鼠标增量，按固定时步推进，绝不改写角色位置或任务状态。
export async function tour(page) {
  const result=await page.evaluate(()=>{
    const g=window.game
    const dt=1/30, player=g.player.position
    let seconds=0, walked=0, driven=0, peak=0, impacts=0
    const log=[]
    const point=p=>[+p.x.toFixed(2),+p.z.toFixed(2)]
    const held=(key,down)=>{if(down)g.input.press(key);else g.input.release(key)}
    const frame=()=>{
      g.frame(dt);seconds+=dt
      const car=g.cars.active
      if(car) {
        driven+=Math.abs(car.speed)*dt;peak=Math.max(peak,car.speed)
        if(g.orbit.shake>0) impacts++
      } else walked+=g.player.speed*dt
    }
    const key=code=>{held(code,true);frame();held(code,false)}
    function stopWalking() {
      held('KeyW',false);held('ShiftLeft',false)
      for(let i=0;i<10;i++)frame()
    }
    function run(x,z,radius=1.3) {
      let best=Infinity, blocked=0
      held('KeyW',true)
      for (let n=0;n<1500;n++) {
        const d=Math.hypot(x-player.x,z-player.z)
        if(d<=radius) return
        if(best>d+0.12) {best=d;blocked=0}
        else if(++blocked>120) throw Error('步行受阻 '+JSON.stringify({p:point(player),target:[x,z],log}))
        held('ShiftLeft',d>3.5)
        const yaw=Math.atan2(x-player.x,player.z-z)
        g.input.mouseX=(yaw-g.orbit.yaw)/0.0028
        frame()
      }
      throw Error('步行超时')
    }
    function visit(site,claim=false) {
      run(site.x,site.z)
      stopWalking()
      const a=g.interactions.current()
      if(a?.key!=='E') throw Error('缺少交互 '+JSON.stringify({site,at:point(player),log}))
      log.push([a.label,point(player)])
      key('KeyE')
      if(claim) key('KeyE')
    }
    const [clock,fountain,ring,arch,wheel]=g.tasks.landmarks
    run(-2.8,9)
    visit({x:0,z:0},true)
    visit(fountain)
    run(1,-12)
    visit(ring)
    visit(clock)
    run(21,-22);run(21,-58);run(13,-79)
    visit(arch)
    run(13,-78);run(79,-78);run(95,-58)
    run(95,18);run(95,44);run(94,82)
    run(118,82);run(119,wheel.z+2)
    visit(wheel,true)
    run(119,wheel.z+2);run(119,82);run(97,82);run(95,44)
    run(95,15);run(95,-18);run(124,-18)
    const bay=g.cars.parked.find(c=>Math.abs(c.x-124)<2 && c.z> -17 && c.z< -10)
    if(!bay) throw Error('未找到测试车位')
    run(bay.x-1.85,bay.z-1.3,0.64)
    stopWalking()
    key('KeyF')
    const car=g.cars.active
    if(!car) throw Error('无法在停车场上车 '+JSON.stringify({at:point(player),log}))
    log.push(['上车',point(car)])
    const path=[[129,-25],[129,-43],[128,-67],[128,-74],[126,-78],[120,-80]]
    for(const [x,z] of path) {
      let blocked=0
      for(let n=0;n<580;n++) {
        const d=Math.hypot(car.x-x,car.z-z)
        if(d<1.6) break
        const yaw=Math.atan2(x-car.x,car.z-z)
        const diff=Math.atan2(Math.sin(yaw-car.yaw),Math.cos(yaw-car.yaw))
        const lead=car.steering*Math.abs(car.steering)*0.148
        held('KeyA',diff-lead< -0.035);held('KeyD',diff-lead>0.035)
        const speed=z<=-67?4.8:7
        held('KeyW',car.speed<speed)
        frame()
        if(car.speed<0.24) blocked++
        else blocked=0
        if(blocked>32 || n===579) throw Error('驾驶受阻 '+JSON.stringify({p:point(car),yaw:car.yaw,target:[x,z],log}))
      }
      log.push(['驾车',point(car)])
    }
    g.input.reset();held('Space',true)
    for(let i=0;i<35;i++) frame()
    held('Space',false)
    log.push(['停稳',point(car),g.interactions.current()?.label])
    key('KeyE');key('KeyE')
    g.engine.renderer.render(g.engine.scene,g.engine.camera)
    return {log,seconds,walked,driven,peak,impacts,coins:g.tasks.balance,done:g.tasks.finished}
  })
  console.log('全程行驶与步行',result)
  await page.screenshot({path:'artifacts/arrival.png'})
  assert.ok(result.walked>450 && result.driven>58 && result.peak>6)
  assert.equal(result.impacts,0)
  assert.equal(result.coins,450)
  assert.equal(result.done,true)
}
