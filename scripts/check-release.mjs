import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'three/addons/libs/fflate.module.js'

const offlineUrl=pathToFileURL(resolve('release/城市漫游.html')).href
const virtualUrl='https://city-roam.test/preview/qingwan/'
const mime={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml'}

/** 离线检查交付物，站点包挂在虚拟子目录下，禁止访问外部资源。 */
export async function checkRelease(browser) {
  const urls=[offlineUrl, virtualUrl]
  const site=unzipSync(await readFile('release/city-roam-web.zip'))
  if(process.env.GAME_URL) urls.push(process.env.GAME_URL)
  for(const url of urls) {
    const offline=url===offlineUrl
    const page=await browser.newPage({offline:offline || url===virtualUrl,viewport:{width:1366,height:768}})
    const errors=[]
    page.setDefaultTimeout(12000)
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
    page.on('request',req=>{if(offline && /^https?:/.test(req.url())) errors.push('离线时发出外部请求 '+req.url())})
    if(url===virtualUrl) await page.route('**/*',route=>{
      const request=route.request().url()
      const name=request.slice(url.length)||'index.html'
      if(!request.startsWith(url) || !Object.hasOwn(site,name)) {
        errors.push('站点资源缺失 '+request)
        return route.abort()
      }
      return route.fulfill({contentType:mime[name.split('.').pop()],body:Buffer.from(site[name])})
    })
    await page.goto(url)
    await page.waitForSelector('#loading[hidden]',{state:'attached'}).catch(error=>{console.error(errors);throw error})
    assert.equal(await page.evaluate(()=>typeof window.game),'undefined')
    const key=code=>page.keyboard.press(code)
    await key('f')
    await page.locator('#dash').waitFor()
    await page.keyboard.down('w')
    await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>14)
    await page.keyboard.up('w');await page.keyboard.down('Space')
    await page.waitForFunction(()=>document.getElementById('gear').textContent==='P')
    await page.keyboard.up('Space')
    await key('Escape')
    await page.locator('#pause').waitFor()
    await page.locator('[data-action="rescue"]').click()
    await page.locator('#walking').waitFor()
    await key('m');await page.locator('#atlas').waitFor()
    await key('Escape');await key('j')
    await page.locator('#entries article').nth(1).getByRole('button',{name:'接取任务'}).click()
    await page.waitForFunction(()=>document.getElementById('mission-title').textContent==='收集城市地标')
    await page.reload()
    await page.locator('#mission-title').waitFor()
    assert.equal(await page.locator('#mission-title').textContent(),'收集城市地标')
    assert.deepEqual(errors,[])
    console.log(offline?'离线双击版':'静态部署版','加载、驾驶、停车、救援、地图、任务、刷新读档通过')
    await page.close()
  }
}
