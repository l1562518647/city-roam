import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

/** 持续运行昼夜、天气及交通，记录各段帧率和资源计数。只对资源有界性做断言。 */
export async function soak(page,seconds=120) {
  const count=Math.max(4,Math.ceil(seconds/10))
  const report=await page.evaluate(async count=>{
    const g=window.game, r=g.engine.renderer
    const samples=[]
    for(let i=0;i<count;i++) {
      if(i%2===0) g.toggleRain()
      g.nextHour()
      const start=performance.now()
      const frames=r.info.render.frame
      let minHeap=Infinity
      do {
        minHeap=Math.min(minHeap,performance.memory?.usedJSHeapSize??Infinity)
        await new Promise(resolve=>requestAnimationFrame(resolve))
      } while(performance.now()-start<10000)
      samples.push({
        seconds:(i+1)*10,hour:Math.round(g.sky.hour*10)/10,rain:g.weather.raining,
        fps:+((r.info.render.frame-frames)*1000/(performance.now()-start)).toFixed(1),
        calls:r.info.render.calls,triangles:r.info.render.triangles,
        geometries:r.info.memory.geometries,textures:r.info.memory.textures,
        programs:r.info.programs?.length,heapMB:Number.isFinite(minHeap)?Math.round(minHeap/1048576):null,
        vehicles:g.traffic.cars.length,walkers:g.people.walkers.length,
        passed:g.traffic.stats.passed,crossed:g.people.stats.crossed,
      })
    }
    return samples
  },count)
  await writeFile('artifacts/stability.json',JSON.stringify(report,null,2))
  console.table(report)
  const base=report[3], last=report.at(-1)
  for(const s of report.slice(3)) {
    assert.ok(s.fps>0 && s.geometries<=base.geometries+2 && s.textures<=base.textures+1)
    assert.equal(s.vehicles,base.vehicles);assert.equal(s.walkers,base.walkers)
  }
  assert.ok(last.passed>0 && last.crossed>0)
}
