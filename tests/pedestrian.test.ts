import { it, expect, vi, afterEach } from 'vitest'
import { Scene } from 'three'
import { createCity } from '../src/world/CityGenerator'
import { TrafficLightSystem } from '../src/world/TrafficLightSystem'
import { CityPlan } from '../src/world/CityPlan'
import { PedestrianController } from '../src/entities/Pedestrian/PedestrianController'
import { AIVehicleController } from '../src/entities/Vehicle/AIVehicleController'
import { touchesCar, VehicleController } from '../src/entities/Vehicle/VehicleController'
import { defaults } from './fixtures'

afterEach(()=>vi.unstubAllGlobals())
it('60 名行人与 30 辆车共用信号灯，只在斑马线上横穿且不会与车体重合',async()=>{
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>undefined})})})
  const city=await createCity(new Scene(),defaults(),async()=>{})
  const {plan,lights,collision}=city
  const parked=new VehicleController(plan,collision).parked
  const fleet=new AIVehicleController(lights,parked)
  const group=new PedestrianController(lights,parked,fleet.cars)
  expect(group.walkers.length).toBe(60)
  let signals=0
  for(let i=0;i<2400;i++) {
    lights.update(1/30)
    fleet.update(1/30,plan.spawn,group.walkers,plan.spawn)
    group.update(1/30,plan.spawn,plan.spawn)
    if(i%4) continue
    for(const w of group.walkers) {
      if(w.wait==='signal') signals++
      const p=w.position
      if(plan.isRoad(p) && !w.link.crossing) throw Error('离开斑马线 '+JSON.stringify(p))
      if(collision.blocked(p,0.32)) throw Error('走入建筑 '+JSON.stringify(p))
      if(fleet.occupied(p,0.32) || parked.some(car=>touchesCar(car,p,0.32))) throw Error('与车身重合 '+JSON.stringify(p))
    }
  }
  expect(signals).toBeGreaterThan(5)
  expect(group.stats.crossed).toBeGreaterThan(8)
  expect(fleet.stats.turns).toBeGreaterThan(10)
},12000)

it('交通和行人数量允许设为零，视野变化时回收对象',()=>{
  const cfg=defaults();cfg.city.vehicleCount=cfg.city.pedestrianCount=0
  const lights=new TrafficLightSystem(new CityPlan(cfg))
  const fleet=new AIVehicleController(lights,[])
  const group=new PedestrianController(lights,[],fleet.cars)
  expect(group.walkers).toHaveLength(0)
  expect(fleet.cars).toHaveLength(0)
  cfg.city.vehicleCount=10;cfg.city.pedestrianCount=20
  const traffic=new AIVehicleController(lights,[])
  const crowd=new PedestrianController(lights,[],traffic.cars)
  const actors=new Set([...traffic.cars,...crowd.walkers])
  for(let k=0;k<240;k++) {
    const focus={x:300,z:-320}
    traffic.update(1/60,focus,crowd.walkers,focus)
    crowd.update(1/60,focus,focus)
  }
  expect([...traffic.cars,...crowd.walkers].every(a=>actors.has(a))).toBe(true)
  expect(traffic.cars.every(c=>c.x>30)).toBe(true)
  expect(crowd.walkers.every(w=>w.position.x>30)).toBe(true)
})
