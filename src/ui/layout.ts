import { icon, type SymbolName } from './icons'

const button=(action:string,symbol:SymbolName,label:string,key='')=>
  '<button type="button" data-action="'+action+'" title="'+label+(key?' ('+key+')':'')+'" aria-label="'+label+'">'+icon(symbol)+'</button>'
const key=(code:string,text:string)=>'<span><kbd>'+code+'</kbd>'+text+'</span>'
const section=(id:string,iconName:SymbolName,title:string,shortcut:string)=>
  '<section id="'+id+'" class="sheet" hidden aria-label="'+title+'"><header>'+icon(iconName)+'<h2>'+title+'</h2><span>'+shortcut+'</span>'+button('close','close','关闭','Esc')+'</header>'

/** 外层界面只创建一次。任务和存档中的文字一律通过 textContent 写入。 */
export const layout=
  '<div id="play-ui">'+
  '<button id="mission" data-action="journal" title="任务手册 (J)">'+
    '<span class="mission-icon">'+icon('flag')+'</span><span class="mission-copy">'+
      '<span class="mission-series"><b id="mission-kind">漫游任务</b><i id="mission-no"></i></span>'+
      '<strong id="mission-title"></strong><small id="mission-note"></small>'+
    '</span><kbd>J</kbd></button>'+
  '<div class="top-tools"><button id="time-block" data-action="pause" title="时间与天气">'+
    '<span id="weather-icon"></span><b id="clock"></b><i></i>'+icon('coin')+'<b id="money"></b></button>'+
    button('pause','pause','暂停游戏','Esc')+'</div>'+
  '<div id="beacon" hidden><div class="tag"><span id="beacon-name"></span><b id="distance"></b></div>'+
    '<div class="needle">'+icon('north')+'</div><div class="waypin">'+icon('flag')+'</div><i></i></div>'+
  '<button id="radar" data-action="atlas" aria-label="打开晴湾市地图" title="打开地图 (M / Tab)">'+
    '<canvas id="mini" aria-label="小地图"></canvas><b>N</b><span>'+icon('pin')+'<strong id="district"></strong><kbd>M</kbd></span></button>'+
  '<div id="bottom-center"><button id="interact" data-action="interact" hidden><kbd id="prompt-key"></kbd><strong id="prompt-action"></strong></button></div>'+
  '<div id="assist"><div id="walking">'+key('WASD','移动')+key('Shift','奔跑')+key('空格','跳跃')+'</div>'+
    '<div id="dash" hidden><div class="drive-num"><b id="gear"></b><strong id="speed"></strong><span>km/h</span></div>'+
    '<div class="dial"><i id="meter"></i></div><div>'+key('空格','手刹')+key('F','下车')+'</div></div>'+
    '<button class="show-help" data-action="help">'+key('H','操作指南')+'</button></div>'+
  '<div id="touch"><div id="joystick" aria-label="移动"><i></i></div>'+
    '<button data-touch="ShiftLeft">跑</button><button data-touch="Space">跳</button><button data-touch="KeyF">车</button></div>'+
  '<pre id="profile" hidden></pre></div>'+
  '<aside id="modal" role="dialog" aria-modal="true" hidden>'+
    section('atlas','map','晴湾市地图','M / Tab')+
      '<div class="map-body"><div class="map-frame"><canvas id="atlas-canvas" aria-label="晴湾市全图，点击设置目的地"></canvas>'+
        '<div class="map-zoom">'+button('zoom-in','plus','放大')+button('zoom-out','minus','缩小')+button('locate','target','回到当前位置')+'</div>'+
        '<div class="north">'+icon('north')+'N</div><div id="ruler"></div></div>'+
        '<div class="map-sidebar"><div class="kicker">城市导览</div><h3 id="map-heading"></h3><p id="map-tip"></p>'+
        '<div id="sites"></div><button class="action secondary" data-action="unpin">'+icon('restore')+'恢复任务导航</button>'+
        '<div class="legend"><span>目标</span><span>车辆</span><span>地标</span><span>店铺</span></div></div></div></section>'+
    section('journal','book','任务手册','J')+
      '<div class="paper"><div id="entries"></div><div id="stamps"></div><footer id="saving"></footer></div></section>'+
    section('pause','pause','游戏暂停','Esc')+
      '<div class="paper"><div class="title-art"><small>晴湾市　/　QINGWAN</small><strong>城市漫游</strong>'+icon('compass')+'</div>'+
      '<button class="action" data-action="close">'+icon('play')+'继续漫游</button><div class="menu-row">'+
        '<button data-action="atlas">'+icon('map')+'地图</button><button data-action="journal">'+icon('book')+'任务</button>'+
        '<button data-action="help">'+icon('keys')+'操作</button></div>'+
      '<div class="options"><button data-action="hour">'+icon('sunset')+'切换时段 <span id="hour-option"></span>'+icon('next')+'</button>'+
      '<button data-action="rain">'+icon('rain')+'天气 <span id="rain-option"></span>'+icon('next')+'</button>'+
      '<button data-action="quality">'+icon('star')+'画质 <span id="quality-option"></span>'+icon('next')+'</button>'+
      '<button data-action="debug">'+icon('info')+'性能面板 <span id="debug-option"></span>'+icon('next')+'</button></div>'+
      '<button class="rescue" data-action="rescue">'+icon('restore')+'返回出生点</button></div></section>'+
    section('help','keys','操作指南','H')+
      '<div class="paper"><h3>步行与探索</h3><div class="shortcuts">'+
      key('W A S D','沿镜头方向移动')+key('Shift','按住奔跑')+key('空格','跳跃')+key('E','交互、签到或领奖')+key('F','靠近车辆上车')+key('J','任务手册')+
      '</div><h3>驾驶</h3><div class="shortcuts">'+key('W / S','加速、刹车或倒车')+key('A / D','向左或向右转弯')+key('空格','手刹')+key('F','停稳后下车')+
      '</div><h3>视角与城市</h3><div class="shortcuts">'+key('鼠标','点击锁定或按住拖动')+key('滚轮','缩放镜头或地图')+key('方向键','旋转镜头')+key('Tab / M','全城地图')+key('T / R','切换时段或天气')+key('F3','性能面板')+key('Esc','暂停、解锁或关闭')+key('H','操作指南')+
      '</div><p>地图可拖动，点击可通行的位置即可导航。若车辆受困，可在暂停菜单返回出生点，任务进度会保留。</p></div></section>'+
  '</aside>'+
  '<output id="toast" aria-live="polite" hidden></output>'
