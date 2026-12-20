import { expect,it } from 'vitest'
import { defaults } from './fixtures'
import { CityPlan } from '../src/world/CityPlan'
import { TrafficLightSystem } from '../src/world/TrafficLightSystem'
import { AIVehicleController } from '../src/entities/Vehicle/AIVehicleController'
import { carsOverlap, VehicleController } from '../src/entities/Vehicle/VehicleController'
import { VehiclePath, sampleRoute } from '../src/entities/Vehicle/VehiclePath'
import { CollisionWorld } from '../src/world/CollisionWorld'
import { distSq } from '../src/utils/math'

it('主支路全部车道有出口，弯道首尾连续并且沿右侧路面行进',()=>{
  for (const width of [12,16,22]) {
    const config=defaults();config.city.roadWidth=width
    const plan=new CityPlan(config), paths=new VehiclePath(new TrafficLightSystem(plan))
    let samples=0
    for (const lane of paths.lanes) {
      const routes=paths.options(lane)
      expect(routes.length).toBeGreaterThan(0)
      for(const r of routes) {
        const p={x:0,z:0,yaw:0}
        sampleRoute(r,r.length,p)
        if (distSq(p,r.exit.start)>0.000001) throw Error('转弯未衔接车道')
        for(let s=lane.length;s<r.length;s+=0.43) {
          sampleRoute(r,s,p)
          if(!plan.isRoad(p)) throw Error(JSON.stringify({width,p,lane,exit:r.exit}))
          samples++
        }
      }
    }
    expect(samples).toBeGreaterThan(5000)
  }
})

it('红灯时在停车线前静止，绿灯后仍然让行，清空后穿过路口',()=>{
  const cfg=defaults();cfg.city.vehicleCount=1
  const plan=new CityPlan(cfg),lights=new TrafficLightSystem(plan)
  const ai=new AIVehicleController(lights,[]), car=ai.cars[0]
  const {lane}=car.route
  const tick=(n:number,person:typeof plan.spawn|null)=>{
    for(let j=0;j<n;j++) ai.update(1/60,plan.spawn,[],person)
  }
  car.along=lane.stop-14;car.speed=10;sampleRoute(car.route,car.along,car)
  lane.to.green=1-lane.dir%2;lane.to.yellow=false
  tick(200,null)
  expect(car.speed).toBe(0)
  expect(car.wait).toBe('red')
  expect(car.along).toBeCloseTo(lane.stop,1)
  lane.to.green=lane.dir%2
  tick(80,lane.end)
  expect(car.wait).toBe('walker')
  expect(car.speed).toBe(0)
  tick(540,null)
  expect(ai.stats.passed).toBeGreaterThan(0)
})

it('两分钟交通模拟无重叠或闯红灯，包含转弯和跟车',()=>{
  const plan=new CityPlan(defaults()), lights=new TrafficLightSystem(plan)
  const parked=new VehicleController(plan,new CollisionWorld()).parked
  const ai=new AIVehicleController(lights,parked)
  expect(ai.cars.length).toBe(30)
  let queue=0
  for(let frame=0;frame<3600;frame++) {
    const before=ai.cars.map(c=>c.committed?null:c.route)
    lights.update(1/30)
    ai.update(1/30,plan.spawn,[],plan.spawn)
    for (const [i,c] of ai.cars.entries()) {
      if (c.wait==='car' && c.speed<1) queue++
      if(!plan.isRoad(c)) throw Error('偏离道路 '+frame)
      if(before[i]===c.route && c.committed && lights.color(c.route.lane.to,c.route.lane.dir)==='red') throw Error('闯红灯 '+frame)
      if(ai.cars.some((b,j)=>i<j && carsOverlap(c,b))) throw Error('车辆发生重叠 '+frame)
    }
  }
  expect(ai.stats.turns).toBeGreaterThan(10)
  expect(ai.stats.stops).toBeGreaterThan(30)
  expect(ai.stats.passed).toBeGreaterThan(120)
  expect(ai.stats.recovered).toBeLessThan(5)
  expect(queue).toBeGreaterThan(0)
})
