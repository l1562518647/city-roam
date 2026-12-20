import { VehicleController } from '../src/entities/Vehicle/VehicleController'
import { Scene } from 'three'
import { it, expect, vi, afterEach } from 'vitest'
import { createCity } from '../src/world/CityGenerator'
import { defaults } from './fixtures'

// 单测不依赖 GPU，仅替代 Canvas2D 的标牌绘制。浏览器测试覆盖实际渲染。
afterEach(()=>vi.unstubAllGlobals())
it('默认城市所有门口、地标、车位和出生点均可达', async () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, {
    get: () => () => undefined,
  }) }) })
  const city = await createCity(new Scene(),defaults(),async()=>{})
  const { plan, collision } = city
  expect(plan.sites.filter(s=>s.kind==='landmark')).toHaveLength(5)
  expect(plan.sites.filter(s=>s.kind==='door')).toHaveLength(2)
  expect(plan.buildings.length).toBeGreaterThan(100)
  for (const site of plan.sites) expect(collision.blocked(site,0.39),site.name).toBe(false)
  expect(collision.blocked(plan.spawn,0.45)).toBe(false)
  const cars = new VehicleController(plan,collision)
  expect(cars.enter(plan.spawn)).toBe(true)
  for(let i=0;i<136;i++) cars.update(1/60,{forward:1,x:0,handbrake:false},()=>false)
  expect(cars.impact).toBe(0)
  expect(plan.isRoad(cars.active!)).toBe(true)
  expect(cars.active!.speed).toBeGreaterThan(16)
  for (const car of plan.bays) for (const dz of [-1.16,0,1.16]) {
    expect(collision.blocked({x:car.x,z:car.z+dz},1.01),JSON.stringify(car)).toBe(false)
  }
})
