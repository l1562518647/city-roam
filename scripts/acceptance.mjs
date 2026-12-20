import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'

/** 合并不同画面用于人工检查。无需连接网络或安装图片工具。 */
export async function contactSheet(browser, names, output='overview', columns=2, width=780) {
  const sources=await Promise.all(names.map(async name=>'data:image/png;base64,'+(await readFile('artifacts/'+name+'.png')).toString('base64')))
  const page=await browser.newPage()
  try {
    const image=await page.evaluate(async ({sources,columns,width})=>{
      const images=await Promise.all(sources.map(async src=>{const image=new Image();image.src=src;await image.decode();return image}))
      const height=Math.round(width*0.625)
      const canvas=document.createElement('canvas');canvas.width=columns*width;canvas.height=Math.ceil(images.length/columns)*height
      const ctx=canvas.getContext('2d');ctx.fillStyle='#152f3b';ctx.fillRect(0,0,canvas.width,canvas.height)
      images.forEach((im,i)=>{
        const scale=Math.min(width/im.width,height/im.height)
        const w=im.width*scale,h=im.height*scale
        ctx.drawImage(im,(i%columns)*width+(width-w)/2,Math.floor(i/columns)*height+(height-h)/2,w,h)
      })
      return canvas.toDataURL().split(',')[1]
    },{sources,columns,width})
    await writeFile('artifacts/'+output+'.png',Buffer.from(image,'base64'))
  } finally {await page.close()}
}

/** 菜单和操作走实际输入。长途往返用开发模式定位，任务条件仍由游戏检查。 */
export async function acceptance(page,browser) {
  page.setDefaultTimeout(10000)
  const key=code=>page.keyboard.press(code)
  const snap=async name=>{
    await page.waitForTimeout(260)
    await page.screenshot({path:'artifacts/'+name+'.png'})
  }
  const wait=(condition,arg)=>page.waitForFunction(condition,arg)
  const panel=async (code,name)=>{
    await key(code)
    await wait(value=>window.game.hud.panel===value,name)
  }
  const click=async action=>page.locator('[data-action="'+action+'"]:visible').first().click()
  await page.reload();await wait(()=>!!window.game)
  assert.equal(await page.locator('#mission-title').textContent(),'前往中心广场')
  await panel('Tab','atlas');await snap('atlas')
  const frozen=await page.evaluate(()=>window.game.sky.hour)
  await click('zoom-in')
  await page.getByRole('button',{name:/晴湾钟楼/}).click()
  assert.equal(await page.evaluate(()=>window.game.navigation.goal?.name),'晴湾钟楼')
  await click('unpin');await click('locate')
  assert.equal(await page.evaluate(()=>window.game.sky.hour),frozen)
  await panel('m',null)
  await panel('j','journal');await snap('journal');await panel('Escape',null)
  await panel('Escape','pause');await snap('pause')
  await click('help');await wait(()=>window.game.hud.panel==='help')
  await panel('Escape','pause');await panel('Escape',null)
  await key('t');await wait(()=>window.game.sky.hour>17)
  await snap('sunset')
  await key('t');await key('r');await wait(()=>window.game.weather.wet>0.85)
  await snap('rain')
  await key('F3');await wait(()=>!document.querySelector('#profile').hidden)
  await snap('debug');await key('F3')
  await key('r');await key('t');await wait(()=>window.game.sky.hour<8)
  await key('t');await wait(()=>window.game.sky.hour>=10)
  await page.reload();await wait(()=>!!window.game)
  await page.keyboard.down('Shift');await page.keyboard.down('w')
  await wait(()=>window.game.player.position.z<5.2)
  await page.keyboard.up('w');await page.keyboard.up('Shift')
  await key('e');await wait(()=>window.game.tasks.entries[0].state==='completed')
  await key('e');await wait(()=>window.game.tasks.balance===100)
  await snap('square')
  for(let i=0;i<5;i++) {
    await page.evaluate(i=>{
      const g=window.game,at=g.tasks.landmarks[i]
      g.player.reset(at,0);g.orbit.yaw=0
    },i)
    await key('e')
    await wait(n=>window.game.tasks.entries[1].stamps.length===n,i+1)
    if(i===1) {
      await page.reload();await wait(()=>window.game?.tasks.entries[1].stamps.length===2)
    }
  }
  await key('e');await wait(()=>window.game.tasks.balance===300)
  await page.evaluate(()=>window.game.player.reset(window.game.city.plan.spawn,0))
  await key('f');await wait(()=>!!window.game.cars.active)
  await page.evaluate(()=>{
    const g=window.game
    Object.assign(g.cars.active,{...g.city.plan.bus,yaw:Math.PI/2,speed:0})
  })
  await key('e');await wait(()=>window.game.tasks.entries[2].state==='completed')
  await key('e');await wait(()=>window.game.tasks.finished)
  await page.reload();await wait(()=>window.game?.tasks.finished)
  assert.equal(await page.evaluate(()=>window.game.tasks.balance),450)
  await panel('j','journal');await snap('completed');await panel('Escape',null)
  const first=await page.evaluate(()=>{
    const g=window.game,door=g.city.plan.sites.find(s=>s.kind==='door')
    g.player.reset(door,0);return door
  })
  await key('e');await wait(x=>window.game.player.position.x>x,first.x);await snap('inside')
  await key('e');await wait(x=>window.game.player.position.x<x,first.x)
  await page.setViewportSize({width:390,height:844});await snap('narrow')
  await panel('m','atlas');await snap('narrow-map');await panel('Escape',null)
  await page.setViewportSize({width:1440,height:900})
  await contactSheet(browser,['street','atlas','drive','journal','rain','pause'])
  console.log('地图、任务、奖励、读档、暂停、昼夜、雨天、性能面板与室内进出通过')
}
