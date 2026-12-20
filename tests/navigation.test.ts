import { expect,it,vi,afterEach } from 'vitest'
import { Scene } from 'three'
import { createCity } from '../src/world/CityGenerator'
import { NavigationGrid } from '../src/world/NavigationGrid'
import { defaults } from './fixtures'
import type { Point } from '../src/utils/math'

afterEach(()=>vi.unstubAllGlobals())
it('出生点通往全部地标和店铺，驾车能抵达公交站，不穿墙',async()=>{
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>undefined})})})
  const {plan,collision}=await createCity(new Scene(),defaults(),async()=>{})
  const walking=new NavigationGrid(plan,collision), driving=new NavigationGrid(plan,collision,true)
  function path(grid:NavigationGrid, start:Point, end:Point) {
    const route=grid.find(start,end)
    expect(route.length,JSON.stringify({start,end})).toBeGreaterThan(1)
    expect(route[0]).toEqual({x:start.x,z:start.z})
    expect(route.at(-1)).toEqual({x:end.x,z:end.z})
    for(let i=1;i<route.length;i++) expect(collision.cast({...route[i-1],y:0.65},{...route[i],y:0.65},grid.driving?1.3:0.44)).toBe(1)
    return route
  }
  let a:Point={x:0,z:0}
  path(walking,plan.spawn,a)
  for(const site of plan.sites) {
    path(walking,a,site)
    a=site
  }
  const route=path(driving,plan.bays[0],plan.bus)
  expect(route.filter(p=>plan.isRoad(p)).length/route.length).toBeGreaterThan(0.6)
  const building=plan.buildings[0]
  expect(walking.find(plan.spawn,building)).toHaveLength(0)
})
