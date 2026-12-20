import { describe,it,expect,vi,afterEach } from 'vitest'
import { Scene } from 'three'
import { validateConfig } from '../src/config/GameConfig'
import { createCity } from '../src/world/CityGenerator'
import { VehicleController, axle, carRadius } from '../src/entities/Vehicle/VehicleController'
import { NavigationGrid } from '../src/world/NavigationGrid'
import { offset } from '../src/utils/math'
import { defaults } from './fixtures'

afterEach(()=>vi.unstubAllGlobals())
describe('修改城市配置后保持可玩',()=>{
  it.each([
    [400,5,12,4],[480,6,22,9],[600,5,18,8],[640,5,12,6],[870,6,22,5],[800,10,16,6],
  ])('%i 米、每边 %i 个街区、路宽 %i 米、人行道 %i 米',async(citySize,blockCount,roadWidth,sidewalkWidth)=>{
    vi.stubGlobal('document',{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>undefined})})})
    const cfg=defaults()
    Object.assign(cfg.city,{citySize,blockCount,roadWidth,sidewalkWidth})
    const {plan,collision}=await createCity(new Scene(),validateConfig(cfg),async()=>{})
    const cars=new VehicleController(plan,collision)
    expect(plan.blocks.length).toBe(blockCount**2)
    expect(collision.blocked(plan.spawn,0.36),'出生点').toBe(false)
    expect(cars.enter(plan.spawn),'出生时可上车').toBe(true)
    for(const site of plan.sites) expect(collision.blocked(site,0.4),site.name).toBe(false)
    for(const bay of plan.bays) for(const d of [-axle,0,axle]) {
      expect(collision.blocked(offset(bay,bay.yaw,0,d),carRadius),JSON.stringify(bay)).toBe(false)
    }
    const nav=new NavigationGrid(plan,collision,true)
    expect(nav.find(cars.parked[0],plan.bus).length,'驾车路线').toBeGreaterThan(1)
    expect(plan.isRoad(plan.bus),'公交站不在行车道').toBe(false)
  })
})
