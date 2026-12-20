import { expect, it } from 'vitest'
import { VehicleController, touchesCar } from '../src/entities/Vehicle/VehicleController'
import { CityPlan } from '../src/world/CityPlan'
import { CollisionWorld } from '../src/world/CollisionWorld'
import { defaults } from './fixtures'

it('附近上车、油门、转向、手刹、倒车、撞墙和安全下车',()=>{
  const plan=new CityPlan(defaults()), world=new CollisionWorld()
  const state=new VehicleController(plan,world), clear=()=>false
  expect(state.enter({x:0,z:0})).toBe(false)
  expect(state.enter(plan.spawn)).toBe(true)
  const car=state.active!, y0=car.yaw
  const step=(frames:number, forward:number, x=0, handbrake=false)=>{
    for(let i=0;i<frames;i++) state.update(1/60,{forward,x,handbrake},clear)
  }
  step(63,1)
  expect(car.speed).toBeGreaterThan(8)
  expect(state.exit(clear)).toBe(null)
  step(16,1,1)
  expect(car.yaw).toBeGreaterThan(y0)
  step(60,0,0,true)
  expect(car.speed).toBe(0)
  step(35,-1)
  expect(car.speed).toBeLessThan(-1)
  world.add(car.x,car.z-5,24,0.45,12)
  step(180,1)
  expect(state.impact).toBeGreaterThan(1)
  expect(Math.abs(car.speed)).toBeLessThan(0.1)
  const out=state.exit(clear)!
  expect(touchesCar(car,out,0.3)).toBe(false)
  expect(state.active).toBe(null)
})
