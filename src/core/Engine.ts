import { Color, PerspectiveCamera, PCFShadowMap, Scene, WebGLRenderer } from 'three'

/** 只管理渲染尺寸和时间。逻辑层可独立暂停或分步推进。 */
export class Engine {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(55, 1, 0.08, 940)
  private pixelLimit = 1.6
  private resized = true

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.scene.background = new Color('#95dcff')
    this.resize()
    window.addEventListener('resize', this.resize)
  }

  readonly resize = () => {
    this.resized = true
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.pixelLimit))
    this.renderer.setSize(width, height, false)
  }

  quality(limit: number, shadows: boolean) {
    this.pixelLimit = limit
    this.renderer.shadowMap.enabled = shadows
    this.resize()
  }

  start(update: (dt: number) => boolean) {
    let last = performance.now()
    this.renderer.setAnimationLoop(now => {
      const dt = Math.min(Math.max(0, now - last) / 1000, 0.1)
      last = now
      if (update(dt) || this.resized) {
        this.renderer.render(this.scene, this.camera)
        this.resized = false
      }
    })
  }
}
