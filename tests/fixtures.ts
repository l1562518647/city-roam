import city from '../public/config/city.json'
import traffic from '../public/config/traffic.json'
import weather from '../public/config/weather.json'
import tasks from '../public/config/tasks.json'
import { validateConfig, type GameConfig } from '../src/config/GameConfig'

export const defaults = () => validateConfig(structuredClone({city,traffic,weather,tasks}) as GameConfig)
