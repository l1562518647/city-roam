import { validateConfig, type GameConfig } from '../config/GameConfig'

/** 网页版读取静态配置，离线版从同一套 JSON 的内嵌副本启动。 */
export class ResourceManager {
  private progress = document.querySelector<HTMLProgressElement>('#progress')!
  private status = document.getElementById('status')!
  private loading = document.getElementById('loading')!

  async stage(value: number, text: string) {
    this.progress.value = value
    this.status.textContent = text
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
  }

  async config(): Promise<GameConfig> {
    await this.stage(8, '读取城市规划…')
    const data=document.getElementById('offline-config')?.textContent
    if(data) return validateConfig(JSON.parse(data))
    const [city, traffic, tasks, weather] = await Promise.all(['city', 'traffic', 'tasks', 'weather'].map(async name => {
      const response = await fetch(import.meta.env.BASE_URL + 'config/' + name + '.json', { cache: 'no-cache' })
      if (!response.ok) throw new Error('读取 ' + name + '.json 失败（' + response.status + '）')
      return response.json()
    }))
    return validateConfig({ city, traffic, tasks, weather })
  }

  ready() { this.progress.value=100;this.loading.hidden = true }
  fail(error: unknown) {
    console.error(error)
    this.loading.hidden = false
    this.progress.hidden = true
    this.status.textContent = '无法进入城市。' + (error instanceof Error ? error.message : String(error)) + '。请使用开启硬件加速的浏览器，从本机或静态服务器访问。'
  }
}
