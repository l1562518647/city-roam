import { expect,it,vi,afterEach } from 'vitest'
import { Scene } from 'three'
import { createCity } from '../src/world/CityGenerator'
import { TaskSystem } from '../src/systems/TaskSystem'
import { InteractionSystem } from '../src/systems/InteractionSystem'
import { SaveSystem } from '../src/systems/SaveSystem'
import { VehicleController } from '../src/entities/Vehicle/VehicleController'
import { PedestrianController } from '../src/entities/Pedestrian/PedestrianController'
import { PlayerController } from '../src/entities/Player/PlayerController'
import { defaults } from './fixtures'

afterEach(()=>vi.unstubAllGlobals())
async function setup() {
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>undefined})})})
  const city=await createCity(new Scene(),defaults(),async()=>{})
  const {plan,collision,lights}=city
  const cars=new VehicleController(plan,collision)
  const player=new PlayerController(plan,collision)
  const group=new PedestrianController(lights,cars.parked,[])
  const tasks=new TaskSystem(plan)
  const actions=new InteractionSystem(tasks,player,cars,group)
  return {tasks,cars,plan,actions,player,group}
}
it('从中心广场到公交站，奖励、已盖章地点和目标导航一致',async()=>{
  const {tasks,cars,plan}=await setup()
  expect(tasks.entries.map(e=>e.state)).toEqual(['active','available','available'])
  expect(tasks.goal(plan.spawn,cars)?.name).toBe('中心广场')
  expect(tasks.interact(plan.spawn,null)).toBeNull()
  expect(tasks.action(0,'claim')).toBeNull()
  expect(tasks.interact({x:1,z:1},null)?.complete).toBe(true)
  expect(tasks.pending).toBe(1)
  expect(tasks.action(0,'claim')?.reward).toBe(100)
  expect(tasks.action(0,'claim')).toBeNull()
  expect(tasks.goal(plan.spawn,cars)?.kind).toBe('landmark')
  for(const [i,site] of [...tasks.landmarks].reverse().entries()) {
    expect(tasks.interact(site,{speed:0})).toBeNull()
    expect(tasks.interact(site,null)).not.toBeNull()
    expect(tasks.interact(site,null)).toBeNull()
    expect(tasks.entries[1].stamps.length).toBe(i+1)
    expect(tasks.goal(site,cars)?.name).not.toBe(site.name)
  }
  expect(tasks.action(1,'claim')?.reward).toBe(200)
  expect(tasks.goal(plan.spawn,cars)?.kind).toBe('vehicle')
  expect(tasks.interact(plan.bus,null)).toBeNull()
  cars.enter(plan.spawn)
  expect(tasks.goal(plan.spawn,cars)?.kind).toBe('bus')
  expect(tasks.interact(plan.bus,{speed:-4})).toBeNull()
  expect(tasks.interact({...plan.bus,z:plan.bus.z+5},{speed:0})).toBeNull()
  expect(tasks.interact(plan.bus,cars.active)?.complete).toBe(true)
  expect(tasks.action(2,'claim')?.reward).toBe(150)
  expect(tasks.balance).toBe(450)
  expect(tasks.finished).toBe(true)
  expect(new TaskSystem(plan,tasks.snapshot()).balance).toBe(450)
})
it('中途切换、关闭、损坏或禁用存储、失败和重新接取',async()=>{
  const {tasks,plan}=await setup()
  tasks.action(1,'start');tasks.interact(tasks.landmarks[2],null)
  const restored=new TaskSystem(plan,tasks.snapshot())
  expect(restored.progress).toBe('1 / 5')
  restored.action(2,'start');restored.action(1,'start')
  expect(restored.progress).toBe('1 / 5')
  restored.action(1,'abandon')
  expect(restored.tracked?.state).toBe('failed')
  expect(restored.interact(tasks.landmarks[0],null)).toBeNull()
  restored.action(1,'start')
  expect(restored.progress).toBe('0 / 5')
  expect(new TaskSystem(plan,{version:1,entries:[null,4,{}]}).balance).toBe(0)
  vi.stubGlobal('window',{localStorage:{getItem:()=>'{bad json'}})
  const save=new SaveSystem()
  expect(save.load()).toBeUndefined()
  save.save(restored.snapshot())
  expect(save.available).toBe(false)
})
it('仅在近处交互，门洞进出有碰撞检查，居民停步对话',async()=>{
  const {actions,player,group,plan}=await setup()
  expect(actions.current()?.key).toBe('F')
  const door=plan.sites.find(s=>s.kind==='door')!
  player.reset(door,0)
  expect(actions.current()?.act?.()?.message).toContain(door.name)
  expect(player.position.x).toBeGreaterThan(door.x)
  expect(actions.current()?.act?.()?.message).toContain('回到')
  expect(player.position.x).toBeLessThan(door.x)
  const walker=group.walkers[0]
  player.reset(walker.position,0)
  expect(actions.current()?.label).toContain('交谈')
  actions.current()?.act?.()
  expect(walker.talking).toBeGreaterThan(0)
})
