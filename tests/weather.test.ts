import { expect, it } from 'vitest'
import { Scene } from 'three'
import { WeatherSystem } from '../src/systems/WeatherSystem'
import { DayNightSystem } from '../src/systems/DayNightSystem'
import { VehicleController } from '../src/entities/Vehicle/VehicleController'
import { CityPlan } from '../src/world/CityPlan'
import { CollisionWorld } from '../src/world/CollisionWorld'
import { defaults } from './fixtures'

it('循环过午夜和日出，雾距随天气平滑变化，雨滴池不重复分配',()=>{
  const config=defaults(),scene=new Scene(),p={x:0,z:0}
  config.weather.startHour=23.9
  const sky=new DayNightSystem(scene,config)
  sky.update(config.city.dayLengthSeconds/24*0.2,p)
  expect(sky.hour).toBeCloseTo(0.1)
  expect(sky.night).toBe(1)
  sky.update(config.city.dayLengthSeconds/2,p,1)
  expect(sky.night).toBe(0)
  expect(scene.fog && 'far' in scene.fog && scene.fog.far).toBeLessThan(config.weather.fogFar)
  const weather=new WeatherSystem(scene,config.weather,0)
  const items=weather.pool.items.slice()
  expect(weather.pool.active).toBe(0)
  for(let i=0;i<3;i++) {
    weather.raining=true
    for(let j=0;j<90;j++) weather.update(0.05,{x:j*2,z:-j})
    expect(weather.wet).toBe(1)
    expect(weather.pool.active).toBe(config.weather.rainCount)
    weather.update(0.05,p,true)
    expect(weather.pool.active).toBe(0)
    weather.raining=false
    for(let j=0;j<160;j++) weather.update(0.05,p)
    expect(weather.wet).toBe(0)
    expect(weather.pool.active).toBe(0)
    expect(weather.pool.items.every((d,i)=>d===items[i])).toBe(true)
  }
})
it('相同初速下湿地制动距离更长',()=>{
  function stoppingDistance(wet:number) {
    const plan=new CityPlan(defaults()), cars=new VehicleController(plan,new CollisionWorld())
    cars.enter(plan.spawn)
    const car=cars.active!, start=car.z
    car.speed=16
    for(let i=0;i<120;i++) cars.update(1/60,{x:0,forward:0,handbrake:true},()=>false,wet)
    expect(car.speed).toBe(0)
    return start-car.z
  }
  expect(stoppingDistance(1)).toBeGreaterThan(stoppingDistance(0)*1.2)
})
