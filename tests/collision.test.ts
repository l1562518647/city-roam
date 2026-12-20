import { expect, it } from 'vitest'
import { CollisionWorld } from '../src/world/CollisionWorld'
import { CityPlan } from '../src/world/CityPlan'
import { validateConfig } from '../src/config/GameConfig'
import { defaults } from './fixtures'

it('深度、边角、负坐标、跳跃与近墙相机', () => {
  const world = new CollisionWorld()
  world.add(-20, 0, 8, 4, 4)
  world.add(0, 0, 0.2, 7, 0.65)
  expect(world.blocked({x:-20,z:0},0.4)).toBe(true)
  expect(world.blocked({x:-15.7,z:2.3},0.4)).toBe(false)
  expect(world.blocked({x:-15.8,z:2.3},0.4)).toBe(true)
  expect(world.blocked({x:0,z:-1},0.3,1)).toBe(false)
  expect(world.blocked({x:0,z:-1},0.3)).toBe(true)
  expect(world.cast({x:-20,y:1,z:5}, {x:-20,y:3,z:0})).toBeCloseTo(0.56)
  expect(world.cast({x:-20,y:5,z:5}, {x:-20,y:5,z:0})).toBe(1)
})

it('街区、道路与目标共用城市数据，出生点避开行车道', () => {
  const plan = new CityPlan(defaults())
  expect(plan.blocks.length).toBe(64)
  expect(plan.xs.at(-1)!.at - plan.xs[0].at).toBe(800)
  expect(plan.isRoad(plan.spawn)).toBe(false)
  expect(plan.district({x:0,z:0})).toBe('中心广场')
  expect(plan.district(plan.bus)).toBe('晴湾公交站')
  const config = defaults()
  config.city.blockCount = 10
  expect(new CityPlan(validateConfig(config)).blocks.length).toBe(100)
  config.city.blockCount = 0
  expect(() => validateConfig(config)).toThrow(/blockCount/)
})
