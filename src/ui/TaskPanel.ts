import type { Action,TaskSystem } from '../systems/TaskSystem'
import { taskLabels } from '../systems/TaskSystem'
import { icon } from './icons'

/** 任务手册独立显示每项任务的操作和盖章记录。 */
export function journal(tasks:TaskSystem,available:boolean,act:(index:number,action:Action)=>void) {
  const entries=document.getElementById('entries')!,stamps=document.getElementById('stamps')!
  entries.replaceChildren();stamps.replaceChildren()
  tasks.entries.forEach((entry,i)=>{
    const {task,state}=entry
    const card=document.createElement('article')
    card.className=(entry===tasks.tracked?'tracked ':'')+state
    const heading=document.createElement('h3')
    heading.textContent=String(i+1).padStart(2,'0')+'　'+task.title
    const tag=document.createElement('span')
    tag.textContent=state==='active' && tasks.tracked===entry?'追踪中':taskLabels[state]
    heading.append(tag)
    const p=document.createElement('p');p.textContent=task.description
    const row=document.createElement('div');row.className='card-actions'
    const reward=document.createElement('b');reward.innerHTML=icon('coin');reward.append(' '+task.reward)
    row.append(reward)
    const add=(action:Action,label:string)=>{
      const button=document.createElement('button')
      button.className='action '+(action==='abandon'?'secondary':'')
      button.textContent=label
      button.addEventListener('click',()=>{
        if(action==='abandon' && button.dataset.confirm!=='yes') {
          button.dataset.confirm='yes';button.textContent='确认放弃进度'
          return
        }
        act(i,action)
      })
      row.append(button)
    }
    if(state==='completed') add('claim','领取奖励')
    else if(state!=='claimed') {
      if(state==='active') add('abandon','放弃')
      if(state!=='active' || entry!==tasks.tracked) add('start',state==='active'?'追踪':state==='failed'?'重新接取':'接取任务')
      else {
        const btn=document.createElement('button')
        btn.className='action';btn.dataset.action='atlas';btn.textContent='查看地图'
        row.append(btn)
      }
    }
    card.append(heading,p,row);entries.append(card)
  })
  for (const mark of tasks.landmarks) {
    const done=tasks.entries.some(e=>e.stamps.includes(mark.name))
    const stamp=document.createElement('span')
    stamp.className=done?'stamped':''
    stamp.innerHTML=icon(done?'check':'star')
    stamp.append(mark.name);stamps.append(stamp)
  }
  document.getElementById('saving')!.textContent=available?'任务与金币自动保存到此浏览器':'当前浏览器无法保存，进度仅在本次游戏有效'
}
