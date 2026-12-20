import { App } from './App'
import { Engine } from './core/Engine'
import { ResourceManager } from './core/ResourceManager'
import { createCity } from './world/CityGenerator'

const resources = new ResourceManager()
async function start() {
  const config = await resources.config()
  const engine = new Engine(document.querySelector<HTMLCanvasElement>('#view')!)
  const city = await createCity(engine.scene, config, (n,s)=>resources.stage(n,s))
  await resources.stage(76,'准备出发…')
  const app = new App(engine, city)
  await resources.stage(92,'渲染街景…')
  app.frame(0)
  engine.renderer.render(engine.scene,engine.camera)
  resources.ready()
  if(import.meta.env.DEV) {
    const test=new URLSearchParams(location.search).get('test')
    if(test!==null) Object.assign(window,{game:app})
    if(test==='step') return
  }
  engine.start(app.frame)
}
start().catch(error=>resources.fail(error))
