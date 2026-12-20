import { type Scene } from 'three'
import { type GameConfig } from '../config/GameConfig'
import { Random } from '../utils/math'
import { CityPlan } from './CityPlan'
import { CityBatch } from './CityBatch'
import { roads } from './RoadGenerator'
import { buildings } from './BuildingGenerator'
import { sidewalks, park, parking, plaza, station } from './PropGenerator'
import { landmarks } from './Landmarks'

/** 分阶段生成城市，在较大的批次之间给浏览器一次绘制进度的机会。 */
export async function createCity(scene: Scene, config: GameConfig, stage: (n:number,text:string)=>Promise<void>) {
  const plan = new CityPlan(config), batch = new CityBatch(plan)
  const random = new Random(config.city.seed), flora = new Random(config.city.seed+7)
  await stage(16,'铺设云杉大道…')
  roads(batch)
  batch.lights.build(batch)
  await stage(25,'建造晴湾市…')
  for (let i=0;i<plan.blocks.length;i++) {
    const block=plan.blocks[i]
    if (block.zone === 'civic' || block.zone === 'square') plaza(batch,block,flora)
    else if (block.zone === 'park') park(batch,block,flora)
    else if (block.zone === 'parking') parking(batch,block)
    else if (block.zone !== 'station') buildings(batch,block,random)
    sidewalks(batch,block,flora)
    if (i%14===13) await stage(25+30*i/plan.blocks.length,'种植行道树…')
  }
  station(batch,plan.bus)
  landmarks(batch)
  await stage(57,'点亮城市地标…')
  batch.finish(scene)
  return batch
}
