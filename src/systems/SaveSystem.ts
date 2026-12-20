import type { Snapshot } from './TaskSystem'

/** 禁用存储、存档损坏或配额已满时保持游戏可用。 */
export class SaveSystem {
  private key='city-roam.qingwan.journal.v1'
  available=true
  load(): unknown {
    let raw:string|null
    try { raw=window.localStorage.getItem(this.key) }
    catch { this.available=false;return }
    try { if(raw) return JSON.parse(raw) } catch { /* 沿用新手册 */ }
  }
  save(progress: Snapshot) {
    try {
      window.localStorage.setItem(this.key,JSON.stringify(progress))
      this.available=true
    } catch { this.available=false }
  }
}
