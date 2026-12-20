import type { Point } from '../utils/math'

/** 地图以中心广场为原点。改动 JSON 后刷新即可重新生成。 */
export interface CityConfig {
  seed: number
  citySize: number
  blockSize: number
  blockCount?: number
  roadWidth: number
  sidewalkWidth: number
  buildingHeightMin: number
  buildingHeightMax: number
  vehicleCount: number
  pedestrianCount: number
  trafficLightCycleSeconds: number
  dayLengthSeconds: number
  shadowRange: number
}
export interface TrafficConfig {
  vehicle: { maxSpeed: number; acceleration: number; brakeForce: number; turnSpeed: number; followDistance: number; stopDistance: number }
  pedestrian: { walkSpeed: number; crosswalkSpeed: number; avoidanceRadius: number }
  maxVisibleDistance: number
}
export interface WeatherConfig {
  startHour: number; fogEnabled: boolean; fogNear: number; fogFar: number
  raining: boolean; rainCount: number; rainSpeed: number; windSpeed: number
}
export interface Target extends Point { radius: number }
export type Task = { id: string; title: string; description: string; action: string; reward: number } & (
  { type: 'reach_point' | 'drive_to_point'; target: Target; followGrid?:boolean } | { type: 'collect'; targetCount: number }
)
export interface GameConfig { city: CityConfig; traffic: TrafficConfig; tasks: Task[]; weather: WeatherConfig }

export const controls = {
  walk: 3.6, run: 8.4, jump: 6.5, gravity: 18.5, radius: 0.36, interact: 3.2, enterCar: 5,
  reverse: 7, maxDrive: 28, camera: 5.05, zoomMin: 2.4, zoomMax: 10.5, sensitivity: 0.0028,
  timestep: 1 / 60, mapRadius: 98,
  parkSpeed: 0.35, busHalfDepth: 2.45, conversation: 2.8,
}

/** 对所有影响循环次数、内存、寻路的值先做范围检查，避免错误配置卡死页面。 */
export function validateConfig(config: GameConfig) {
  const { city: c, traffic, weather: w, tasks } = config
  const check = (ok: boolean, field: string) => { if (!ok) throw new Error('配置不正确，请检查 ' + field) }
  const number = (value: number, min: number, max: number, name: string, integer = false) =>
    check(Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value)), name)
  number(c.seed, 0, 4294967295, 'seed', true)
  if (c.blockCount !== undefined) {
    number(c.blockCount, 4, 14, 'blockCount', true)
    c.blockSize = c.citySize / c.blockCount
  }
  number(c.citySize, 400, 1400, 'citySize')
  number(c.blockSize, 80, 145, 'blockSize')
  number(c.citySize / c.blockSize, 4, 14, 'citySize / blockSize')
  number(c.roadWidth, 12, 22, 'roadWidth')
  number(c.sidewalkWidth, 4, 9, 'sidewalkWidth')
  number(c.buildingHeightMin, 7, 100, 'buildingHeightMin')
  number(c.buildingHeightMax, c.buildingHeightMin, 145, 'buildingHeightMax')
  number(c.vehicleCount, 0, 180, 'vehicleCount', true)
  number(c.pedestrianCount, 0, 300, 'pedestrianCount', true)
  number(c.trafficLightCycleSeconds, 16, 180, 'trafficLightCycleSeconds')
  number(c.dayLengthSeconds, 15, 86400, 'dayLengthSeconds')
  number(c.shadowRange, 16, 160, 'shadowRange')
  for (const key of ['maxSpeed','acceleration','brakeForce','turnSpeed','followDistance','stopDistance'] as const)
    number(traffic.vehicle[key], 0.2, 55, 'vehicle.' + key)
  for (const key of ['walkSpeed','crosswalkSpeed','avoidanceRadius'] as const)
    number(traffic.pedestrian[key], 0.2, 9, 'pedestrian.' + key)
  number(traffic.maxVisibleDistance, 60, 900, 'maxVisibleDistance')
  number(w.startHour, 0, 24, 'startHour')
  number(w.fogNear, 0, 700, 'fogNear')
  number(w.fogFar, w.fogNear + 1, 1000, 'fogFar')
  number(w.rainCount, 0, 12000, 'rainCount', true)
  number(w.rainSpeed, 1, 80, 'rainSpeed')
  number(w.windSpeed, -30, 30, 'windSpeed')
  check(typeof w.raining === 'boolean' && typeof w.fogEnabled === 'boolean', 'weather.json')
  check(Array.isArray(tasks) && tasks.length > 0 && new Set(tasks.map(t => t.id)).size === tasks.length, 'tasks.json')
  for (const task of tasks) {
    for (const s of [task.id, task.title, task.description, task.action]) check(typeof s === 'string' && !!s.trim(), 'tasks.json 文案')
    number(task.reward, 0, 1000000, task.id + ' reward', true)
    if (task.type === 'collect') number(task.targetCount, 1, 5, task.id + ' targetCount', true)
    else {
      check(task.type === 'reach_point' || task.type === 'drive_to_point', task.id + ' type')
      if(task.followGrid!==undefined) check(typeof task.followGrid==='boolean' && task.type==='drive_to_point',task.id+' followGrid')
      number(task.target?.radius, 1, 35, task.id + ' radius')
      for (const axis of ['x', 'z'] as const) number(task.target?.[axis], -c.citySize / 2, c.citySize / 2, task.id + '.' + axis)
    }
  }
  return config
}
