// 智慧工廠 — 測試關卡工具
'use strict';
const SBX_EVENTS=[['rush',$t`急單`],['bearing',$t`軸承異常`],['netdown',$t`網路中斷`],['sensorFail',$t`感測器故障`],['shortage',$t`原料缺貨`],['defect',$t`批次不良`],['audit',$t`客戶稽核`],['orderUp',$t`訂單成長`],['matUp',$t`原料漲價`],['cloudDown',$t`雲端中斷`],['driftSpike',$t`感測器老化`],['mixUp',$t`多樣少量`],['phishing',$t`釣魚郵件`],['ransomware',$t`勒索軟體`],['quiet',$t`平穩`]];
function sbxRefresh(){reindex();buildCache();rebuildDrawables();updateHUD();save()}
// 一鍵建立一條示範產線：每一站兩台機台，全部裝上感測器，加上閘道器與機房
function sbxLine(){
  const kinds={cut:'cnc',form:'mold',asm:'robot',qc:'aoi',pack:'pack'};let n=0;
  const spots=S.tiles.filter(t=>t.t==='floor'&&!t.road&&!t.o&&parcelAt(t.i,t.j).owned&&nearRoad(t.i,t.j,1)).sort((a,b)=>(a.j-b.j)||(a.i-b.i));
  let k=0;const made=[];for(const s of route())for(let c=0;c<2;c++){const t=spots[k];k+=2;if(!t)break;if(build(kinds[s],t,true)){const o=S.objs[S.objs.length-1];Object.assign(o,{sens:{cnt:1,vib:1,temp:1},state:'run',prog:1});made.push(o);n++}}
  reindex();
  const free=()=>S.tiles.filter(t=>t.t==='floor'&&!t.road&&!t.o&&parcelAt(t.i,t.j).owned);
  const near=(x,y)=>free().sort((a,b)=>Math.hypot(a.i-x,a.j-y)-Math.hypot(b.i-x,b.j-y))[0];
  if(made.length){const cx=made.reduce((a,o)=>a+o.i,0)/made.length,cy=made.reduce((a,o)=>a+o.j,0)/made.length;
    const s=near(cx,cy+2);if(s)build('srv',s,true);
    // 每 3 台機台放一台閘道器
    for(let g=0;g<made.length;g+=3){const grp=made.slice(g,g+3),gx=grp.reduce((a,o)=>a+o.i,0)/grp.length,gy=grp.reduce((a,o)=>a+o.j,0)/grp.length,t=near(gx,gy+1);if(t)build('gw',t,true)}}
  sbxRefresh();toast(n?$t`已建立 ${n} 台機台的示範產線`:$t`沒有可以放置的位置`,n?'good':'bad');
}
function sbxBulk(a){
  if(a==='fault')MACHS.forEach(o=>{if(o.state==='run'){o.state='fault';o.fault=pickFault()}});
  else if(a==='repair')MACHS.forEach(o=>{if(o.state==='fault'){o.state='run';o.fault=-1}o.health=100});
  else if(a==='wear')MACHS.forEach(o=>{o.health=30});
  else if(a==='finish')MACHS.forEach(o=>{if(o.state==='build'){o.state='run';o.prog=MACH[o.kind].build}});
  else if(a==='sensors')MACHS.forEach(o=>{o.sens={cnt:1,vib:1,temp:1}});
  else if(a==='clear'){S.objs=S.objs.filter(o=>o.type!=='mach');closeInspector()}
  else if(a==='clearAll'){S.objs=[];closeInspector()}
  sbxRefresh();
}
function showSandbox(){
  const x=S.sbx,on=v=>v?'true':'false';
  const html=`<div class="evhead"><div class="evicon tone-neutral">${ic('i-wrench')}</div><div><div class="sub">${$t`測試關卡`}</div><h2>${$t`測試工具`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
  <h4>${$t`規則`}</h4>
  <div class="sbx-tg">
    <button data-tg="events" aria-pressed="${on(x.events)}"><b>${$t`隨機事件`}</b><span>${x.events?$t`開啟：每月照常抽事件`:$t`關閉：每月都平穩`}</span></button>
    <button data-tg="instant" aria-pressed="${on(x.instant)}"><b>${$t`安裝即完成`}</b><span>${$t`不用等安裝期`}</span></button>
  </div>
  <h4>${$t`下個月強制事件${x.force?`：<b style="color:var(--accent)">${(SBX_EVENTS.find(e=>e[0]===x.force)||[])[1]}</b>`:''}`}</h4>
  <div class="sbx-chips">${SBX_EVENTS.map(([k,t])=>`<button class="btn sm" data-ev="${k}" aria-pressed="${x.force===k}">${t}</button>`).join('')}</div>
  <h4>${$t`快速建立`}</h4>
  <div class="sbx-chips"><button class="btn sm pri" data-line="1">${$t`示範產線（含感測器與網路）`}</button></div>
  <h4>${$t`批次操作`}</h4>
  <div class="sbx-chips">
    <button class="btn sm" data-bulk="finish">${$t`全部安裝完成`}</button><button class="btn sm" data-bulk="sensors">${$t`全部裝上感測器`}</button><button class="btn sm" data-bulk="fault">${$t`全部故障`}</button><button class="btn sm" data-bulk="repair">${$t`全部修復`}</button>
    <button class="btn sm" data-bulk="wear">${$t`健康度設為 30%`}</button><button class="btn sm danger" data-bulk="clear">${$t`清除所有機台`}</button><button class="btn sm danger" data-bulk="clearAll">${$t`清除所有設備`}</button>
  </div>
  <p style="font-size:12.5px">${$t`測試關卡資金無限、不會破產、不計成績。按「結束本月」照常結算，可以觀察 OEE、瓶頸與數據管線。`}</p>`;
  const c=openModal(html,'wide',true);
  $('#mX').onclick=closeModal;
  for(const b of c.querySelectorAll('[data-tg]'))b.onclick=()=>{x[b.dataset.tg]=!x[b.dataset.tg];reindex();updateHUD();save();showSandbox()};
  for(const b of c.querySelectorAll('[data-ev]'))b.onclick=()=>{x.force=x.force===b.dataset.ev?'':b.dataset.ev;save();showSandbox()};
  for(const b of c.querySelectorAll('[data-line]'))b.onclick=()=>{closeModal();sbxLine()};
  for(const b of c.querySelectorAll('[data-bulk]'))b.onclick=()=>{sbxBulk(b.dataset.bulk);toast($t`完成`,'good')};
}
