import { expect, it } from 'vitest'
import { PlayerController } from '../src/entities/Player/PlayerController'
import { CollisionWorld } from '../src/world/CollisionWorld'
import { CityPlan } from '../src/world/CityPlan'
import { defaults } from './fixtures'

it('玩家跟随镜头、奔跑、跳跃落地并在墙前停住',()=>{
  const world=new CollisionWorld(), player=new PlayerController(new CityPlan(defaults()),world)
  player.reset({x:0,z:0},0)
  const walk={x:0,forward:1,sprint:false,jump:false}
  const step=(frames:number)=>{for(let k=0;k<frames;k++) player.update(1/60,walk,Math.PI/2,()=>false)}
  step(60)
  expect(player.position.x).toBeGreaterThan(3)
  expect(player.position.z).toBeCloseTo(0)
  walk.sprint=true;walk.jump=true;step(1);walk.jump=false;step(17)
  expect(player.jumpHeight).toBeGreaterThan(0.9)
  expect(player.speed).toBeGreaterThan(7)
  world.add(10,0,1,5,18)
  step(120)
  expect(player.position.x).toBeLessThan(9.2)
  expect(player.position.x).toBeGreaterThan(8.95)
  expect(player.jumpHeight).toBe(0)
})

it('跳上矮台后可正常站立和离开，顶棚会限制起跳高度',()=>{
  const world=new CollisionWorld(), player=new PlayerController(new CityPlan(defaults()),world)
  const move={x:0,forward:1,sprint:false,jump:true}
  const advance=(n:number)=>{
    for(let i=0;i<n;i++) {
      player.update(1/60,move,Math.PI/2,()=>false)
      move.jump=false
    }
  }
  player.reset({x:0,z:0},0)
  world.add(2.5,0,2.4,2,0.84)
  advance(33)
  move.forward=0
  advance(40)
  expect(player.ground).toBe(0.84)
  expect(player.jumpHeight).toBe(0)
  move.forward=1
  advance(72)
  expect(player.position.x).toBeGreaterThan(5)
  expect(player.ground).toBe(0.12)
  world.add(player.position.x,0,3,3,5,2.58)
  move.forward=0;move.jump=true
  let high=0
  for(let i=0;i<60;i++) {advance(1);high=Math.max(high,player.ground+player.jumpHeight)}
  expect(high).toBeCloseTo(0.6)
  expect(player.jumpHeight).toBe(0)
})
