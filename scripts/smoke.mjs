import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { acceptance } from './acceptance.mjs'
import { tour } from './tour.mjs'
import { checkRelease } from './check-release.mjs'
import { soak } from './soak.mjs'

// 仅使用独立的临时会话，不访问用户个人配置。
const url = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: true,
  args: process.env.SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
})
async function checkGame() {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  page.on('pageerror', error => errors.push(error.stack))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
    if (message.type() === 'warning') console.warn(message.text().slice(0, 300))
  })
  page.on('response', response => { if (!response.ok() && response.status() !== 304) errors.push(response.url()) })
  const full=process.argv.includes('--full')
  const play = full || process.argv.includes('--walk')
  const drive=full || process.argv.includes('--drive')
  const trip=process.argv.includes('--tour')
  const endurance=process.argv.includes('--soak')
  await page.goto(play || drive || endurance ? url+'?test' : url)
  await page.waitForSelector('#loading[hidden]', { state: 'attached', timeout: 30000 }).catch(async error => {
    console.error(await page.locator('#status').textContent(), errors)
    throw error
  })
  await page.waitForTimeout(850)
  const info = await page.evaluate(() => {
    const gl = document.querySelector('#view').getContext('webgl2')
    const extension = gl?.getExtension('WEBGL_debug_renderer_info')
    return { width: gl?.drawingBufferWidth, height: gl?.drawingBufferHeight,
      renderer: extension && gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) }
  })
  console.log(info)
  assert.ok(info.width > 0 && info.height > 0)
  await page.screenshot({ path: 'artifacts/street.png' })
  if (process.argv.includes('--fps')) {
    console.log(await page.evaluate(() => new Promise(resolve => {
      let frames = 0
      const begin = performance.now()
      const next = now => {
        frames++
        if (now-begin < 2200) requestAnimationFrame(next)
        else resolve({ fps: Math.round(frames*1000/(now-begin)), memoryMB: Math.round(performance.memory?.usedJSHeapSize/1e6) })
      }
      requestAnimationFrame(next)
    })))
  }
  if (play) {
    const state = () => page.evaluate(()=>{
      const g=window.game
      return { ...g.player.position, y:g.player.jumpHeight, yaw:g.orbit.yaw, zoom:g.orbit.zoom, hour:g.sky.hour, render:g.engine.renderer.info.render }
    })
    const a=await state()
    console.log('开局',a)
    await page.keyboard.down('w')
    await page.keyboard.down('Shift')
    await page.waitForFunction(()=>window.game.player.speed>6)
    await page.keyboard.press('Space')
    await page.waitForFunction(()=>window.game.player.jumpHeight>0.55)
    await page.screenshot({path:'artifacts/jump.png'})
    await page.waitForTimeout(650)
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await page.mouse.move(520,410)
    await page.mouse.down()
    await page.mouse.move(815,490,{steps:6})
    await page.mouse.up()
    await page.mouse.wheel(0,-170)
    await page.waitForTimeout(260)
    const b=await state()
    console.log('跑跳、转向和缩放后',b)
    assert.ok(b.z<a.z-5 && b.y===0 && b.yaw>a.yaw+0.4 && b.zoom<a.zoom)
    await page.screenshot({path:'artifacts/turn.png'})
  }
  if(drive) {
    if(play) await page.reload()
    await page.waitForFunction(()=>!!window.game)
    await page.keyboard.press('f')
    await page.waitForFunction(()=>!!window.game.cars.active)
    await page.waitForTimeout(500)
    await page.screenshot({path:'artifacts/drive.png'})
    await page.keyboard.down('w')
    await page.waitForFunction(()=>window.game.cars.active.speed>10)
    await page.keyboard.up('w')
    await page.keyboard.down('Space')
    await page.waitForFunction(()=>window.game.cars.active.speed===0)
    await page.keyboard.up('Space')
    const car=await page.evaluate(()=>({...window.game.cars.active}))
    console.log('驾车并停车后',car)
    assert.ok(car.z<52)
    await page.keyboard.press('f')
    await page.waitForFunction(()=>window.game.cars.active===null)
    await page.waitForTimeout(350)
    assert.equal(await page.evaluate(()=>window.game.player.jumpHeight),0,'离车后不应误触跳跃')
    await page.screenshot({path:'artifacts/exit.png'})
  }
  if(full) await acceptance(page,browser)
  if(endurance) await soak(page)
  if(trip) {
    // 隔离常规验收写入的进度，不清空其他标签页或用户存档。
    const tripPage=await browser.newPage({viewport:{width:1440,height:900}})
    tripPage.on('pageerror',error=>errors.push(error.stack))
    await tripPage.goto(url+'?test=step')
    await tripPage.waitForFunction(()=>!!window.game)
    await tour(tripPage)
    await tripPage.close()
  }
  assert.deepEqual(errors, [])
  console.log('WebGL 启动通过')
}
try {
  if(process.argv.includes('--release')) await checkRelease(browser)
  else await checkGame()
} finally {
  await browser.close()
}
