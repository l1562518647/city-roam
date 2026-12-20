/** 共用的晴湾路标图形。按键和操作按钮同时提供文本名称。 */
const paths = {
  flag:'<path d="M5 21V4c5-5 9 5 15 0v10c-6 5-10-5-15 0"/>',
  sun:'<circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5m0-15.6-1.5 1.5M5.7 18.3l-1.5 1.5"/>',
  moon:'<path d="M20.5 14.2A9 9 0 1 1 9.8 3.5a8 8 0 0 0 10.7 10.7Z" fill="currentColor"/><path d="M18 2v6m-3-3h6"/>',
  sunset:'<path d="M2 17h20M5 21h14M6 13a6 6 0 0 1 12 0M12 2v2M3 6l2 2m16-2-2 2"/>',
  rain:'<path d="M6 14a4 4 0 1 1 .2-8A6 6 0 0 1 17.5 8a3 3 0 1 1 .5 6ZM7 17l-1 3m7-3-1 4m7-4-1 3"/>',
  coin:'<circle cx="12" cy="12" r="10" fill="#ffc336" stroke="#fff0a1"/><path d="m12 5 5 7-5 7-5-7Z" fill="#fff2ac" stroke="none"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  play:'<path d="M6 4v16l14-8Z" fill="currentColor"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  back:'<path d="m14 5-7 7 7 7"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  home:'<path d="m3 11 9-8 9 8v10h-6v-7H9v7H3Z"/>',
  map:'<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17"/>',
  book:'<rect x="5" y="3" width="16" height="18" rx="2"/><path d="M3 8h4m-4 4h4m-4 4h4m4-8h6m-6 4h4"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  star:'<path d="m12 2 3 6.8 7 .8-5.2 5 1.6 7L12 18l-6.4 3.6 1.6-7L2 9.6 9 9Z" fill="currentColor"/>',
  check:'<path d="m4 13 5 5L20 6" stroke-width="3.2"/>',
  car:'<path d="m4 9 2-5h12l2 5m-16 9v2m16-2v2M5 13h2m10 0h2"/><rect x="2" y="9" width="20" height="8" rx="3"/>',
  target:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  plus:'<path d="M5 12h14m-7-7v14"/>',
  minus:'<path d="M5 12h14"/>',
  keys:'<rect x="1" y="5" width="22" height="14" rx="3"/><path d="M5 9h.2m4.5 0h.2m4.5 0h.2m4.2 0h.2M5 12h.2m4.5 0h.2m4.5 0h.2m4.2 0h.2M8 15h8"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3Zm13 1 5 5m-5 0 5-5"/>',
  restore:'<path d="M3 11a9 9 0 1 1 3 8M3 4v7h7"/>',
  compass:'<circle cx="12" cy="12" r="10"/><path d="m17 6-3 8-7 4 3-8Z"/>',
  north:'<path d="m12 4 9 16-9-4-9 4Z" fill="currentColor"/>',
  bus:'<rect x="4" y="3" width="16" height="16" rx="4"/><path d="M4 12h16M7 19v2m10-2v2M8 15.5h.4m7.2 0h.4M4 6h16"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',
}
export type SymbolName=keyof typeof paths
export function icon(name: SymbolName) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>'
}
