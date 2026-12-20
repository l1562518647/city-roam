/** 固定容量的可复用对象，天气切换只改变活动范围。 */
export class ObjectPool<T> {
  readonly items: T[]
  active=0
  constructor(capacity:number,create:(i:number)=>T) {
    this.items=Array.from({length:capacity},(_,i)=>create(i))
  }
  resize(count:number,activate?:(item:T)=>void) {
    const size=Math.min(this.items.length,Math.max(0,Math.floor(count)))
    if (activate) for(let i=this.active;i<size;i++) activate(this.items[i])
    this.active=size
  }
}
