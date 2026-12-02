// 智慧工廠 — HUD、面板、彈窗
'use strict';
// ================= UI =================
function toast(msg,tone){if(tone==='bad')sfx('error');const d=document.createElement('div');d.className='toast '+(tone||'');d.textContent=msg;$('#toasts').appendChild(d);setTimeout(()=>d.remove(),2600);while($('#toasts').children.length>3)$('#toasts').firstChild.remove()}
const ic=id=>`<svg class="ic"><use href="#${id}"/></svg>`;
const pctS=(v,d=1)=>v==null?'—':fmt(v*100,d);
function costHTML(cost){
  if(!cost)return '';
  return `<span class="cost"><span${S.cash-cost.cash>=-credit()||SBX()?'':' class="short"'}>${ic('i-coin')}${fmt(cost.cash,cost.cash<1?2:cost.cash%1?1:0)}M</span></span>`;
}
function setChip(id,html,neg){const el=$('#c-'+id);el.querySelector('.v').innerHTML=html;el.classList.toggle('neg',!!neg)}
function updateHUD(){
  if(LV.mode){$('#date').innerHTML=`${courseOf(LV).name}<span>${$t`第 ${LV.no} 關・${LV.name}`}</span>`;return}
  const se=season(),sb=SBX();
  $('#date').innerHTML=`${dateLabel(S.turn)}<span>${$t`${LV.no?$t`第 ${LV.no} 關・`:''}${LV.name}・${se.name}季`}</span>`;
  if(sb)setChip('cash','∞',false);else{rollCash(S.cash,v=>`${fmt(v,1)}<small>M</small>`);$('#c-cash').classList.toggle('neg',S.cash<0)}
  setChip('dem',`${fmt(S.demand,0)}<small>${$t`件`}</small>`);
  setChip('crew',sb?'∞':`${S.crews-crewBusy()}<small>${$t`/${S.crews} 空閒`}</small>`,!sb&&S.crews-crewBusy()<=0);
  setChip('spare',sb?'∞':`${S.spares}<small>/${spareCap()}</small>`,!sb&&S.spares<=0);
  const cov=coverage();setChip('cov',`${Math.round(cov*100)}<small>%</small>`,cov<.5);
  const h=S.hist[S.hist.length-1];
  const setK=(id,cell,val,cls)=>{$(id).textContent=val;const c=$(cell);c.classList.remove('good','warn','bad');if(cls)c.classList.add(cls)};
  $('#kMW').textContent=h?fmt(h.oee*100,1):'—';
  const bld=MACHS.filter(o=>o.state==='build').length;$('#kPipe').textContent=bld?$t`+${bld} 台安裝中`:'';
  const g3=(v,a,b)=>v>=a?'good':v>=b?'warn':'bad';
  if(h){
    setK('#kE','#g-e',fmt(h.good,0),h.good>=h.dem*.97?'good':h.good>=h.dem*.85?'warn':'bad');
    setK('#kCF','#g-cf',pctS(h.A),g3(h.A,.9,.8));
    setK('#kAV','#g-av',pctS(h.P),g3(h.P,.9,.8));
    setK('#kPR','#g-pr',pctS(h.Q),g3(h.Q,.97,.93));
    setK('#kWK','#g-wk',h.loss==null?'—':pctS(h.loss),h.loss==null?'':h.loss<.02?'good':h.loss<.08?'warn':'bad');
    setK('#kTR','#g-tr',(h.net>=0?'+':'')+fmt(h.net,1),h.net>=0?'good':'bad');
  }else for(const[a,b]of[['#kE','#g-e'],['#kCF','#g-cf'],['#kAV','#g-av'],['#kPR','#g-pr'],['#kWK','#g-wk'],['#kTR','#g-tr']])setK(a,b,'—');
  const L=lineCapacity();
  $('#kWind').innerHTML=L.bn?$t`瓶頸：${STAGES[L.bn].name} <b>${L.st[L.bn].guess?'≈':''}${fmt(L.cap,0)}</b> 件/月・訂單 ${fmt(S.demand,0)}`:'';
  drawSpark();
  $('#nextLbl').textContent=S.over?$t`查看結算`:$t`結束 ${dateLabel(S.turn)}`;
  $('#nextSub').textContent=S.over?'':LV.turns?$t`剩 ${turnsLeft()} 個月`:$t`無回合限制`;
  $('#bGoals').innerHTML=sb?$t`${ic('i-wrench')}工具`:$t`${ic('i-target')}目標`;
  renderTray(true);
  if(selected)renderInspector();
  if(isBuildTool(tool))computeValid();
}
function drawSpark(){
  const cvs=$('#spark'),r=cvs.getBoundingClientRect();if(!r.width)return;
  const d=Math.min(2,devicePixelRatio||1);cvs.width=r.width*d;cvs.height=r.height*d;const c=cvs.getContext('2d');c.scale(d,d);
  const hs=S.hist.slice(-12),n=12,w=r.width,h=r.height,bw=w/n;
  c.clearRect(0,0,w,h);
  c.fillStyle='rgba(255,255,255,.05)';for(let k=0;k<n;k++)c.fillRect(k*bw+1.5,4,bw-3,h-16);
  const mx=Math.max(1,...hs.map(x=>Math.max(x.good,x.dem)));
  hs.forEach((x,k)=>{const idx=n-hs.length+k,bh=(x.good/mx)*(h-16);const g=c.createLinearGradient(0,h-12-bh,0,h-12);g.addColorStop(0,'#8de3f2');g.addColorStop(1,'#3fa9c0');c.fillStyle=g;c.fillRect(idx*bw+1.5,h-12-bh,bw-3,bh);
    const dy=h-12-(x.dem/mx)*(h-16);c.fillStyle='#ffc541';c.fillRect(idx*bw+1,dy-1,bw-2,2)});
  c.fillStyle='#8fa7ae';c.font='600 9px "Barlow Condensed",sans-serif';c.textAlign='left';c.fillText(hs.length?$t`近 12 月良品（長條）・訂單（黃線）`:$t`結束本月後開始累積生產紀錄`,0,h-1);
}
const isBuildTool=k=>!!(MACH[k]||FAC[k]||SENS[k]);
function computeValid(){
  validMap=new Map();
  if(!isBuildTool(tool))return;
  S.tiles.forEach((t,k)=>{if(parcelAt(t.i,t.j).owned&&(SENS[tool]?t.o:true))validMap.set(k,check(tool,t.i,t.j).ok)});
}

// ---- dock & tray ----
const thumbs={};
function thumb(kind){
  if(thumbs[kind])return thumbs[kind];
  const cvs=document.createElement('canvas');cvs.width=232;cvs.height=132;const c=cvs.getContext('2d');c.scale(2,2);
  c.translate(58,48);
  const fl='#a9c2bd';poly(c,[iso(-.5,-.5),iso(.5,-.5),iso(.5,.5),iso(-.5,.5)],kind==='road'?'#6b7579':fl);
  poly(c,[iso(-.5,.5),iso(.5,.5),[iso(.5,.5)[0],iso(.5,.5)[1]+5],[iso(-.5,.5)[0],iso(-.5,.5)[1]+5]],'#b4bcbf');
  poly(c,[iso(.5,-.5),iso(.5,.5),[iso(.5,.5)[0],iso(.5,.5)[1]+5],[iso(.5,-.5)[0],iso(.5,-.5)[1]+5]],'#9aa3a6');
  OUTLINE=CART()?.9:0;
  if(MACH[kind])drawMachine(c,0,0,kind,null);
  else if(SENS[kind]){c.save();c.translate(0,-10);c.scale(1.6,1.6);c.fillStyle=SENS[kind].col;c.beginPath();c.arc(0,0,7,0,6.283);c.fill();c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke();
    c.strokeStyle=SENS[kind].col;c.lineWidth=1.4;for(const r of[10,13]){c.beginPath();c.arc(0,0,r,-.7,.7);c.stroke();c.beginPath();c.arc(0,0,r,Math.PI-.7,Math.PI+.7);c.stroke()}c.restore()}
  else if(kind==='road'){c.strokeStyle='rgba(255,205,40,.95)';c.lineWidth=1.4;for(const u of[.08,.92]){const a=iso(u-.5,-.5),b=iso(u-.5,.5);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}}
  else drawFac(c,0,0,kind,null);
  OUTLINE=0;
  thumbs[kind]=cvs;return cvs;
}
const TRAY={get mach(){return lvMachs()},get data(){return Object.keys(SENS).concat(['gw','egw','srv'].filter(k=>lvFacs().includes(k)))},get fac(){return ['ntp','fw','mes','ware','road'].filter(k=>lvFacs().includes(k))}};
const SPEC={gw:$t`半徑 4.5 格・12 GB/月`,egw:$t`現場擷取特徵・振動 ×0.2`,srv:$t`連線半徑 10 格`,ntp:$t`全廠時間同步`,fw:$t`保護半徑 7 格`,mes:$t`效能 +4%・稽核過關`,ware:$t`備品庫容 +10`,road:$t`每格 0.1M`};
function itemSpec(k){
  if(MACH[k])return $t`${STAGES[MACH[k].stage].short}・${fmt(MACH[k].rate,0)} 件/月`;
  if(SENS[k])return $t`點機台安裝・${fmt(SENS[k].data,1)} GB/月`;
  return SPEC[k]||'';
}
function renderTray(light){
  const tr=$('#tray');
  if(TRAY[cat]){
    if(!light||!tr.dataset.cat||tr.dataset.cat!==cat){
      tr.innerHTML='';tr.dataset.cat=cat;
      for(const k of TRAY[cat]){
        const src=MACH[k]||FAC[k]||SENS[k],b=document.createElement('button');b.className='item';b.dataset.k=k;
        b.appendChild(thumb(k).cloneNode());b.querySelector('canvas').getContext('2d').drawImage(thumb(k),0,0);
        b.insertAdjacentHTML('beforeend',`<div class="nm">${src.name}</div><div class="sp">${itemSpec(k)}</div><div class="cs"></div>`);
        b.addEventListener('click',()=>setTool(tool===k?null:k));tr.appendChild(b);
      }
    }
    for(const b of tr.querySelectorAll('.item')){
      const k=b.dataset.k,src=MACH[k]||FAC[k]||SENS[k];
      b.setAttribute('aria-pressed',String(tool===k));
      const cs=b.querySelector('.cs');
      cs.textContent=SBX()?$t`免費`:`${fmt(src.cash,src.cash<1?2:src.cash%1?1:0)}M`;cs.classList.toggle('short',!SBX()&&S.cash-src.cash<-credit());
    }
    tr.hidden=!!(selected&&W<700);
  }else if(cat==='land'){
    tr.dataset.cat='land';tr.innerHTML=`<div class="hint">${$t`點選任一`}<b>${$t`還沒承租的廠房區塊`}</b>${$t`查看租金，再按一次確認承租。每個區塊 6×6 格。`}</div>`;tr.hidden=false;
  }else if(cat==='bull'){
    tr.dataset.cat='bull';tr.innerHTML=`<div class="hint">${$t`點選`}<b>${$t`機台或設施`}</b>${$t`會先顯示回收金額，再按一次拆除；點`}<b>${$t`走道`}</b>${$t`直接移除。`}</div>`;tr.hidden=false;
  }else{tr.hidden=true;tr.dataset.cat=''}
}
function setTool(k){
  cancelPreview(true);
  tool=k||'inspect';
  if(autoOverlay){setOverlay(null);autoOverlay=false}
  if(MACH[tool]&&!overlay){setOverlay('flow');autoOverlay=true}
  if((SENS[tool]||tool==='gw'||tool==='egw'||tool==='srv'||tool==='fw')&&!overlay){setOverlay('net');autoOverlay=true}
  if(tool==='buy'&&overlay!=='land'){setOverlay('land');autoOverlay=true}
  validMap=null;if(isBuildTool(tool))computeValid();
  renderTray(true);
}
function setCat(c){
  cat=c;for(const b of document.querySelectorAll('.cat'))b.setAttribute('aria-pressed',String(b.dataset.cat===c));
  if(c==='inspect')setTool(null);
  else if(c==='land')setTool('buy');
  else if(c==='bull')setTool('bulldoze');
  else{setTool(null);closeInspector()}
  if(c!=='inspect')closeInspector();
  renderTray();
}
function setOverlay(o){overlay=o;for(const b of document.querySelectorAll('.lay'))b.setAttribute('aria-pressed',String(b.dataset.ov===o));
  const lg=$('#legend');
  if(o==='data'){lg.hidden=false;lg.innerHTML=`<b style="color:#7fe3a8">${$t`綠色`}</b>${$t`＝數據有送到機房，`}<b>${$t`灰色`}</b>${$t`＝看不見的黑盒子。標籤是機台上月 OEE（需要計數感測器）。`}`}
  else if(o==='net'){lg.hidden=false;lg.innerHTML=$t`藍圈是閘道器的收訊範圍，綠圈是機房的連線範圍；虛線是機台的數據路徑，紅色代表斷線。標籤是每台閘道器的資料量／頻寬。`}
  else if(o==='flow'){lg.hidden=false;lg.innerHTML=$t`機台依站別上色，標籤是每一站每月的有效產能；紅框閃爍的是瓶頸站，整條線的產量由它決定。標「≈」的站有機台沒有計數數據，只能用銘牌產能估算，實際可能更低。`}
  else lg.hidden=true;
}
function cancelPreview(){preview=null;$('#confirm').hidden=true}
function showConfirm(){
  const el=$('#confirm');if(!preview){el.hidden=true;return}
  let title='',body='',okLbl=$t`建造`,ok=true;
  const t=preview.t,c=preview.chk;
  if(preview.tool==='buy'){
    const p=c.p;title=$t`承租廠房 ${parcelName(p)}`;
    body=p.owned?$t`這個區塊已經是你的廠房了`:`${$t`6×6 格廠房地坪，可以擺放機台與設施。`}<br>${costHTML(c.cost)}${c.ok?'':` <span class="err">${c.r}</span>`}`;
    okLbl=$t`承租`;ok=c.ok;
  }else if(preview.tool==='bulldoze'){
    const b=c;title=$t`拆除 ${tname(b.o)}`;body=$t`回收 <b>${b.cash}M</b>。拆除後無法復原。`;okLbl=$t`拆除`;
  }else if(SENS[preview.tool]){
    const k=preview.tool,o=c.o;title=`${SENS[k].name}${o?`<span class="pill mute">${tname(o)}</span>`:''}`;
    let info=`${SENS[k].reveal}<br>`;
    if(o){const g=FACS.filter(f=>f.kind==='gw').find(g=>Math.hypot(g.i-o.i,g.j-o.j)<=FAC.gw.range);
      info+=g?(NET.up.get(g)?$t`裝好後數據會經由閘道器送到機房。`:`<span class="err">${$t`附近的閘道器還沒連上機房。`}</span>`):`<span class="err">${$t`4.5 格內沒有閘道器，裝好後數據送不出去。`}</span>`;info+='<br>'}
    body=info+costHTML(c.cost)+(c.ok?'':` <span class="err">${c.r}</span>`);okLbl=$t`安裝`;ok=c.ok;
  }else{
    const m=MACH[preview.tool],f=FAC[preview.tool];
    title=`${(m||f).name}<span class="pill mute">${parcelName(parcelAt(t.i,t.j))}・(${t.i},${t.j})</span>`;
    let info='';
    if(m){const L=lineCapacity(),s=L.st[m.stage],road=nearRoad(t.i,t.j,1),add=m.rate*(1-.07)*(road?1:.85);
      info=$t`${STAGES[m.stage].name}站產能 <b>${fmt(s?s.cap:0,0)}</b> → <b>${fmt((s?s.cap:0)+add,0)}</b> 件/月`;
      info+=L.bn===m.stage?`　<span class="pill good">${$t`補強瓶頸`}</span>`:L.bn?`　<span class="pill mute">${$t`目前瓶頸是${STAGES[L.bn].short}`}</span>`:'';
      info+='<br>';if(!road)info+=`<span class="err">${$t`1 格內沒有走道：物料人工搬運，效能 −15%`}</span><br>`}
    else if(f){info=`${f.desc}<br>`;
      if(preview.tool==='fw'){const n=FACS.filter(f=>['gw','egw','srv'].includes(f.kind)&&Math.hypot(f.i-t.i,f.j-t.j)<=FAC.fw.range).length;info+=$t`範圍內的閘道器與機房 <b>${n}</b> 台會受到保護<br>`}
      if(preview.tool==='mes'&&!facsOf('srv').some(s=>Math.hypot(s.i-t.i,s.j-t.j)<=FAC.srv.range))info+=`<span class="err">${$t`10 格內沒有機房，MES 連不上機台數據`}</span><br>`;
      if(preview.tool==='gw'||preview.tool==='egw'){const n=MACHS.filter(o=>Math.hypot(o.i-t.i,o.j-t.j)<=FAC.gw.range).length,ok2=facsOf('srv').some(s=>Math.hypot(s.i-t.i,s.j-t.j)<=FAC.srv.range);info+=$t`範圍內機台 <b>${n}</b> 台・`+(ok2?$t`可以連上機房`:`<span class="err">${$t`10 格內沒有機房`}</span>`)+'<br>'}
      if(preview.tool==='srv'){const n=facsOf('gw').filter(g=>Math.hypot(g.i-t.i,g.j-t.j)<=FAC.srv.range).length;info+=$t`範圍內閘道器 <b>${n}</b> 台<br>`}}
    body=info+costHTML(c.cost)+(c.ok?'':` <span class="err">${c.r}</span>`);ok=c.ok;
  }
  el.innerHTML=`<div class="ci"><div class="ct">${title}</div><div class="cb">${body}</div></div><button class="btn" id="cNo">${$t`取消`}</button><button class="btn pri" id="cOk" ${ok?'':'disabled'}>${okLbl}</button>`;
  el.hidden=false;
  $('#cNo').onclick=()=>cancelPreview();
  $('#cOk').onclick=confirmPreview;
}
function confirmPreview(){
  if(!preview)return;
  if(preview.tool==='buy'){if(preview.chk.ok)buyParcel(preview.chk.p);cancelPreview();return}
  if(preview.tool==='bulldoze'){doBulldoze(preview.t);cancelPreview();return}
  const t=preview.t;if(build(preview.tool,t)){cancelPreview(true);if(isBuildTool(tool))computeValid()}
}

// ---- inspector ----
function placeInspector(){const el=$('#insp');if(!el)return;const narrow=W<700;const target=narrow?$('#bottom'):$('#side');if(el.parentNode!==target){if(narrow)target.insertBefore(el,target.firstChild);else target.appendChild(el)}}
function select(s){selected=s;renderInspector();if(W<700)$('#tray').hidden=true}
function closeInspector(){selected=null;$('#insp').hidden=true;if(TRAY[cat])$('#tray').hidden=false}
function statusOf(o){
  if(o.state==='build')return ['info',$t`安裝中`];
  if(o.state==='fault')return ['bad',o.waitSpare?$t`故障・缺備品`:o.waitCrew?$t`故障・等技術員`:$t`故障停機`];
  if(alertOf(o))return ['warn',$t`振動預警`];
  return ['good',$t`生產中`];
}
const Q_='?';
function renderInspector(){
  const el=$('#insp');if(!selected){el.hidden=true;return}
  let h='';
  const o=selected.o&&byId.get(selected.o.id);
  if(selected.o&&!o){closeInspector();return}
  if(o&&o.type==='mach'){
    const m=MACH[o.kind],[cls,txt]=statusOf(o),sc=seen(o,'cnt'),sv=seen(o,'vib'),stp=seen(o,'temp');
    const hc=o.health>70?'var(--good)':o.health>45?'var(--warn)':'var(--bad)',has=o.A!=null;
    h=`<div class="ih"><div><h3>${tname(o)}・${m.name}</h3><p>${$t`${STAGES[m.stage].name}站・標準產能 ${fmt(m.rate,0)} 件/月・機齡 ${o.age} 個月`}</p><div style="margin-top:8px"><span class="pill ${cls}">${txt}</span></div></div><button class="xbtn" id="iX" aria-label="${$t`關閉`}">${ic('i-x')}</button></div>
    <div class="stats">
      <div><span>${$t`上月產量`}</span><b>${sc&&has?fmt(o.out,0):Q_}</b><small>${$t`件`}</small></div>
      <div><span>OEE</span><b>${sc&&has?fmt(o.A*o.P*o.Q*100,1):Q_}</b><small>%</small></div>
      <div><span>${$t`稼動率 A`}</span><b>${sc&&has?fmt(o.A*100,1):Q_}</b><small>%</small></div>
      <div><span>${$t`效能 P`}</span><b>${sc&&has?fmt(o.P*100,1):Q_}</b><small>%</small></div>
      <div><span>${$t`良率 Q`}</span><b>${stp&&has?fmt(o.Q*100,1):Q_}</b><small>%</small></div>
      <div><span>${$t`故障機率`}</span><b>${sv?fmt(faultProb(o)*100,1):Q_}</b><small>${$t`%/月`}</small></div>
    </div>
    <div class="stats" style="grid-template-columns:1fr"><div><span>${$t`設備健康度（振動數據）`}</span><b>${sv?Math.round(o.health):Q_}</b><small>${sv?'%':''}</small><div class="hbar"><i style="width:${sv?o.health:0}%;background:${hc}"></i></div></div></div>
    <h4 style="margin:10px 0 6px">${$t`感測器`}</h4><div class="sens">${Object.keys(SENS).map(k=>{const on=o.sens[k],vis=seen(o,k);
      return `<div class="srow"><i style="background:${SENS[k].col}"></i><b>${SENS[k].short}</b><span>${on?(vis?$t`數據正常`:$t`沒有連上網路`):$t`未安裝`}</span>${on?'':`<button class="btn sm" data-sens="${k}">${$t`安裝 ${fmt(SENS[k].cash,2)}M`}</button>`}</div>`}).join('')}</div>
    ${LV.sampling&&sensList(o).length?`<div class="seg mini">${SAMPLE.map((s,k)=>`<button data-samp="${k}" aria-pressed="${(o.samp??1)===k}"><b>${$t`取樣率：${s.name}`}</b><span>${s.desc}</span></button>`).join('')}</div>`:''}`;
    if(feat('dq')&&sensList(o).length){const d=dqParts(o);
      h+=d?`<div class="stats" style="grid-template-columns:1fr"><div><span>${$t`數據品質`}</span><b>${fmt(d.dq*100,0)}</b><small>%</small><div class="hbar"><i style="width:${d.dq*100}%;background:${d.dq>.88?'var(--good)':d.dq>.7?'var(--warn)':'var(--bad)'}"></i></div></div></div>
        <div class="dqp">${[[$t`缺值`,d.miss],[$t`漂移`,d.drift],[$t`時間不同步`,d.time],[$t`異常值`,d.outl]].map(([n,v])=>`<span class="${v>.001?'bad':''}">${n} −${fmt(v*100,0)}%</span>`).join('')}</div>`:''}
    if(feat('setup')&&o.state!=='build')h+=`<div class="stats"><div><span>${$t`換線損失`}</span><b>${sc?fmt(S.mix*o.setup*100,1):Q_}</b><small>${$t`% 稼動`}</small></div><div><span>${$t`每月換線`}</span><b>${S.mix}</b><small>${$t`次`}</small></div></div>`;
    if(aiOn()&&sv&&o.state==='run'){const sc2=faultProb(o)*(S.ai.q||.6),thr=AI_SENS[S.ai.sens??1].thr;h+=`<div class="stats" style="grid-template-columns:1fr"><div><span>${$t`AI 故障風險分數（警報門檻 ${fmt(thr,2)}）`}</span><b>${fmt(sc2,2)}</b><div class="hbar"><i style="width:${Math.min(100,sc2/ (thr*2)*100)}%;background:${sc2>thr?'var(--bad)':'var(--good)'}"></i></div></div></div>`}
    let note='';
    if(!anySeen(o)&&o.state!=='build')note=$t`這台是黑盒子：沒有任何數據送到機房，看不出它的效能、健康度與不良率。`;
    if(o.state==='fault'){const f=FAULTS[o.fault]||FAULTS[0];note=`<b>${f.n}</b>${$t`：維修費 ${f.cost}M${f.spare?$t`，需要 ${f.spare} 件備品`:''}，下個月由技術員修復。`}${o.waitCrew?$t`目前沒有空閒的技術員。`:''}${o.waitSpare?$t`備品不足，請到市場購買。`:''}`}
    else if(alertOf(o))note=$t`振動數據顯示軸承磨耗：健康度 ${Math.round(o.health)}%，建議排定保養。`;
    if(!nearRoad(o.i,o.j,1))note+=(note?'<br>':'')+$t`1 格內沒有走道，物料人工搬運，效能 −15%。`;
    if(note)h+=`<div class="note">${note}</div>`;
    const canT=sc&&o.state==='run',canO=stp&&o.state==='run';
    h+=`<div class="acts">${o.state==='run'?`<button class="btn sm" id="iPM" ${o.pm?'aria-pressed="true"':''}>${ic('i-wrench')}${o.pm?$t`已排定保養（取消）`:$t`排定保養 0.4M`}</button>`:''}
      ${o.state==='run'?`<button class="btn sm" id="iTune" ${canT?'':'disabled'} ${o.tune?'aria-pressed="true"':''} title="${$t`需要計數感測器的數據`}">${ic('i-gear')}${o.tune?$t`已排定調校（取消）`:$t`調校參數 0.5M`}</button>`:''}
      ${o.state==='run'?`<button class="btn sm" id="iOpt" ${canO?'':'disabled'} ${o.opt?'aria-pressed="true"':''} title="${$t`需要溫度感測器的數據`}">${ic('i-flask')}${o.opt?$t`已排定優化（取消）`:$t`製程優化 0.8M`}</button>`:''}
      ${feat('setup')&&o.state==='run'?`<button class="btn sm" id="iSmed" ${sc&&o.setup>.005?'':'disabled'} ${o.smed?'aria-pressed="true"':''} title="${$t`需要計數感測器的數據`}">${ic('i-gear')}${o.setup<=.005?$t`已導入快速換模`:o.smed?$t`已排定 SMED（取消）`:$t`快速換模 SMED 1M`}</button>`:''}
      ${feat('dq')&&sensList(o).length?`<button class="btn sm" id="iCal" ${o.calib?'aria-pressed="true"':''}>${ic('i-sensor')}${o.calib?$t`已排定校正（取消）`:$t`校正感測器 0.1M`}</button>`:''}
      <button class="btn sm danger" id="iDel">${$t`${ic('i-bulldoze')}拆除`}</button></div>`;
  }else if(o){
    const f=FAC[o.kind];let extra='';
    if(o.kind==='gw'||o.kind==='egw'){const L=NET.load.get(o)||0,n=MACHS.filter(m=>NET.asg.get(m)===o).length,up=NET.up.get(o),down=S.sec.down.find(d=>d.id===o.id);
      extra=`<div class="stats"><div><span>${$t`資料量 / 頻寬`}</span><b>${fmt(L,1)}</b><small>/ ${FAC.gw.cap} GB</small><div class="hbar"><i style="width:${Math.min(100,L/FAC.gw.cap*100)}%;background:${L>FAC.gw.cap?'var(--bad)':'var(--sky)'}"></i></div></div><div><span>${$t`連接機台`}</span><b>${n}</b><small>${$t`台`}</small></div></div>`
        +(down?`<div class="note">${$t`被勒索軟體加密，還要 ${down.t} 個月才恢復。`}</div>`:'')+(feat('sec')&&!fwProt(o)?`<div class="note">${$t`沒有防火牆保護：勒索軟體可以從辦公網路擴散進來。`}</div>`:'')
        +(up?(L>FAC.gw.cap?`<div class="note">${$t`超過頻寬：約 ${Math.round((1-FAC.gw.cap/L)*100)}% 的數據會遺失。再加一台閘道器分擔，或調低取樣率。`}</div>`:''):`<div class="note">${$t`沒有連上機房：10 格內要有機房，數據才送得出去。`}</div>`)}
    if(o.kind==='srv'){const n=gwsAll().filter(g=>Math.hypot(g.i-o.i,g.j-o.j)<=FAC.srv.range).length;extra=`<div class="stats"><div><span>${$t`連線的閘道器`}</span><b>${n}</b><small>${$t`台`}</small></div><div><span>${$t`數據覆蓋率`}</span><b>${Math.round(coverage()*100)}</b><small>%</small></div></div>`;
      if(feat('cloud')){const L=NET.delivered,st=NET.store;extra+=`<div class="stats" style="grid-template-columns:1fr"><div><span>${$t`全廠每月送達 / 機房可存`}</span><b>${fmt(L,1)}</b><small>/ ${st} GB</small><div class="hbar"><i style="width:${Math.min(100,L/st*100)}%;background:${L>st?(S.cloud?'var(--sky)':'var(--bad)'):'var(--good)'}"></i></div></div></div>`+(L>st?`<div class="note">${S.cloud?$t`超過的 ${fmt(L-st,1)} GB 上傳雲端，每月約 ${fmt((L-st)*CLOUD_GB,2)}M。`:$t`超過的 ${fmt(L-st,1)} GB 會遺失：再蓋一座機房、開啟雲端儲存，或用邊緣閘道器減少資料量。`}</div>`:'')}}
    if(o.kind==='fw'){const n=FACS.filter(f=>['gw','egw','srv'].includes(f.kind)&&Math.hypot(f.i-o.i,f.j-o.j)<=FAC.fw.range).length;extra=`<div class="stats"><div><span>${$t`保護中的設備`}</span><b>${n}</b><small>${$t`台`}</small></div><div><span>${$t`全廠保護率`}</span><b>${Math.round(fwCoverage()*100)}</b><small>%</small></div></div>`}
    if(o.kind==='mes')extra=`<div class="stats"><div><span>${$t`狀態`}</span><b style="font-size:15px">${mesOn()?$t`已連線`:$t`連不上機房`}</b></div><div><span>${$t`機台效能`}</span><b>${mesOn()?'+4':'0'}</b><small>%</small></div></div>`;
    h=`<div class="ih"><div><h3>${f.name}</h3><p>${parcelName(parcelAt(o.i,o.j))}・(${o.i},${o.j})</p></div><button class="xbtn" id="iX" aria-label="${$t`關閉`}">${ic('i-x')}</button></div>${extra}<div class="note">${f.desc}</div><div class="acts">${o.kind==='srv'?`<button class="btn sm pri" id="iData">${ic('i-data')}${$t`匯出生產數據`}</button>`:''}<button class="btn sm danger" id="iDel">${$t`${ic('i-bulldoze')}拆除`}</button></div>`;
  }else{
    const t=selected.t,p=parcelAt(t.i,t.j);
    const name=t.road?$t`物流走道`:TNAME[t.t];
    h=`<div class="ih"><div><h3>${name}</h3><p>${$t`區塊 ${parcelName(p)}・(${t.i},${t.j})`}</p><div style="margin-top:8px"><span class="pill ${p.owned?'good':'mute'}">${p.owned?$t`已承租`:$t`未承租`}</span></div></div><button class="xbtn" id="iX" aria-label="${$t`關閉`}">${ic('i-x')}</button></div>
    <div class="note">${t.t==='floor'?(p.owned?$t`可以擺放機台、閘道器與機房。`:$t`承租這個區塊後才能使用。`):$t`廠區外圍，不能擺放設備。`}</div>
    ${p.owned||t.t!=='floor'?'':`<div class="acts"><button class="btn sm pri" id="iBuy">${$t`${ic('i-land')}承租 ${parcelPrice(p)}M`}</button></div>`}`;
  }
  el.innerHTML=h;el.hidden=false;
  $('#iX').onclick=closeInspector;
  const pm=$('#iPM');if(pm)pm.onclick=()=>{o.pm=!o.pm;renderInspector();toast(o.pm?$t`已排定：下個月保養`:$t`已取消保養`)};
  const tu=$('#iTune');if(tu)tu.onclick=()=>{o.tune=!o.tune;renderInspector();if(o.tune)toast($t`已排定：下個月依數據調校參數`)};
  const op=$('#iOpt');if(op)op.onclick=()=>{o.opt=!o.opt;renderInspector();if(o.opt)toast($t`已排定：下個月依數據優化製程`)};
  for(const b of el.querySelectorAll('[data-sens]'))b.onclick=()=>{build(b.dataset.sens,tile(o.i,o.j));renderInspector()};
  for(const b of el.querySelectorAll('[data-samp]'))b.onclick=()=>{o.samp=+b.dataset.samp;reindex();renderInspector();updateHUD();save()};
  const dd=$('#iData');if(dd)dd.onclick=showData;
  const sm=$('#iSmed');if(sm)sm.onclick=()=>{o.smed=!o.smed;renderInspector();if(o.smed)toast($t`已排定：下個月導入快速換模`)};
  const cl=$('#iCal');if(cl)cl.onclick=()=>{o.calib=!o.calib;renderInspector();if(o.calib)toast($t`已排定：下個月校正這台的感測器`)};
  const del=$('#iDel');if(del)del.onclick=()=>{setCat('bull');const t=tile(o.i,o.j);preview={tool:'bulldoze',t,chk:bullInfo(t)};showConfirm()};
  const by=$('#iBuy');if(by)by.onclick=()=>{setCat('land');const t=selected?selected.t:null;if(!t)return;preview={tool:'buy',t,chk:check('buy',t.i,t.j)};showConfirm()};
}

// ---- modals ----

function openModal(html,cls,dismiss){
  const m=$('#modal'),c=$('#mcard');c.className='card '+(cls||'');c.innerHTML=html;m.hidden=false;modalOpen=true;c.scrollTop=0;
  m.onclick=e=>{if(dismiss&&e.target===m)closeModal()};
  return c;
}
function closeModal(){$('#modal').hidden=true;modalOpen=false}
function showEvent(ev){
  if(!ev._cined)sfx('event');
  const c=openModal(`<div class="evhead"><div class="evicon tone-${ev.tone}">${ic(ev.icon)}</div><div><div class="sub">${$t`${dateLabel(S.turn)}・本月事件`}</div><h2>${ev.title}</h2></div></div><p>${ev.desc}</p><div class="choices">${ev.choices.map((x,k)=>`<button class="choice" data-k="${k}"><b>${x.label}</b><span>${x.sub}</span></button>`).join('')}</div>`,'',false);
  for(const b of c.querySelectorAll('.choice'))b.onclick=()=>{const x=ev.choices[+b.dataset.k];x.apply(ev);ev.picked=x.label;closeModal();runTurn(ev)};
}
function tileKPI(label,val,unit,cls){return `<div class="tile ${cls||''}"><span>${label}</span><b>${val}</b><small>${unit}</small></div>`}
function showReport(rep){
  const e=rep.ev,g3=(v,a,b)=>v>=a?'good':v>=b?'warn':'bad';
  const row=(l,v,neg)=>`<tr><td>${l}</td><td class="${neg?'negc':''}">${neg&&v?'−':''}${fmt(Math.abs(v),2)}</td></tr>`;
  const next=dateLabel(S.turn),fill=rep.demand?rep.sold/rep.demand:0;
  const html=`<div class="sub">${$t`${rep.label}・月報`}</div><h2>${$t`本月良品 ${fmt(rep.good,0)} 件`}<small style="font-size:15px;color:var(--muted);margin-left:8px">${$t`訂單 ${fmt(rep.demand,0)} 件`}</small></h2>
  <div class="evhead" style="margin-top:14px"><div class="evicon tone-${e.tone}" style="width:44px;height:44px;border-radius:14px">${ic(e.icon)}</div><div><b>${e.title}</b><div style="font-size:12.5px;color:var(--muted);margin-top:2px">${e.picked?$t`你的決定：${e.picked}・`:''}${e.note}</div></div></div>
  <h4>${$t`生產績效`}</h4>
  <div class="tiles">
    ${tileKPI('OEE',pctS(rep.oee),'%',g3(rep.oee,.75,.6))}
    ${tileKPI($t`稼動率 A`,pctS(rep.A),'%',g3(rep.A,.9,.8))}
    ${tileKPI($t`效能 P`,pctS(rep.P),'%',g3(rep.P,.9,.8))}
    ${tileKPI($t`良率 Q`,pctS(rep.Q),'%',g3(rep.Q,.97,.93))}
    ${tileKPI($t`交貨達成`,pctS(Math.min(1,fill)),'%',g3(fill,.97,.85))}
    ${tileKPI($t`瓶頸站`,STAGES[rep.bn].short,fmt(rep.cap,0))}
  </div>
  <canvas id="rchart"></canvas>
  <h4>${$t`數據管線`}</h4>
  <div class="tiles">
    ${tileKPI($t`數據覆蓋率`,pctS(rep.cov,0),'%',g3(rep.cov,.8,.5))}
    ${tileKPI($t`資料量`,fmt(rep.data,1),'GB')}
    ${tileKPI($t`數據遺失率`,rep.loss==null?'—':pctS(rep.loss),'%',rep.loss==null?'':rep.loss<.02?'good':rep.loss<.08?'warn':'bad')}
  </div>
  ${feat('cloud')?`<div class="tiles" style="margin-top:8px">${tileKPI($t`上傳雲端`,fmt(rep.cloudGB||0,1),'GB')}${tileKPI($t`數據成本`,fmt(rep.dcost,2),$t`M/月`,rep.dcost<=2.2?'good':'bad')}${tileKPI($t`機房可存`,rep.store,'GB')}</div>`:''}
  ${rep.dq!=null&&rep.dq!==undefined?`<div class="tiles" style="margin-top:8px">${tileKPI($t`平均數據品質`,fmt(rep.dq*100,0),'%',rep.dq>=.88?'good':rep.dq>=.7?'warn':'bad')}${tileKPI($t`定期校正`,S.calPlan?$t`開`:$t`關`,'')}${tileKPI($t`資料清理`,S.clean?$t`開`:$t`關`,'')}</div>`:''}
  ${rep.cm?cmHTML(rep.cm):''}
  ${rep.loss6?`<h4>${$t`六大損失（本月少做的件數，由大到小）`}</h4><canvas id="r6"></canvas>`:''}
  ${feat('sec')?`<div class="tiles" style="margin-top:8px">${tileKPI($t`網路分段保護`,fmt(fwCoverage()*100,0),'%',fwCoverage()>=1?'good':'bad')}${tileKPI($t`備份`,S.backup?$t`開`:$t`關`,'')}${tileKPI('MES',mesOn()?$t`已連線`:$t`無`,'')}</div>`:''}
  <h4>${$t`財務（百萬元）`}</h4>
  <table class="fin">
    <tr><td>${$t`銷貨收入（${fmt(rep.sold,0)} 件 × ${fmt(PRICE*1e6,0)} 元）`}</td><td class="pos">${fmt(rep.rev,2)}</td></tr>
    ${row($t`原料`,rep.cost.mat,true)}${row($t`機台保養`,rep.cost.om,true)}${row($t`技術員薪資`,rep.cost.crew,true)}${rep.cost.fac?row($t`設施營運`,rep.cost.fac,true):''}
    ${rep.cost.repair?row($t`故障維修`,rep.cost.repair,true):''}${rep.cost.pm?row($t`預防保養`,rep.cost.pm,true):''}${rep.cost.improve?row($t`調校與製程優化`,rep.cost.improve,true):''}
    ${rep.cost.ret?row($t`客訴退貨（沒有 AOI 檢測）`,rep.cost.ret,true):''}${rep.cost.event?row($t`事件支出`,rep.cost.event,true):''}${rep.cost.interest?row($t`融資利息`,rep.cost.interest,true):''}
    <tr class="total"><td>${$t`本月淨利`}</td><td class="${rep.net>=0?'pos':'negc'}">${rep.net>=0?'+':'−'}${fmt(Math.abs(rep.net),2)}</td></tr>
  </table>
  ${rep.built.length||rep.inc.length?`<h4>${$t`現場紀錄`}</h4><ul class="inc">${rep.built.map(b=>`<li class="good">${$t`${b} 安裝完成，開始生產`}</li>`).join('')}${rep.inc.map(x=>`<li class="${x.tone}">${x.txt}</li>`).join('')}</ul>`:''}
  <div class="mfoot"><button class="btn" id="rData">${ic('i-data')}${$t`匯出數據`}</button><button class="btn pri" id="rGo">${S.over?$t`查看結算`:$t`進入 ${next}`} ${ic('i-arrow')}</button></div>`;
  openModal(html,'wide',false);sfx('report');
  drawReportChart();if(rep.loss6)drawLoss6(rep.loss6);
  $('#rData').onclick=()=>showData(rep);
  $('#rGo').onclick=()=>{closeModal();if(S.over)showFinal();else fxAfterReport(rep)};
}
// 預知保養的混淆矩陣：命中、誤報、漏報、正常
function cmHTML(cm){
  const prec=cm.tp+cm.fp?cm.tp/(cm.tp+cm.fp):null,rec=cm.tp+cm.fn?cm.tp/(cm.tp+cm.fn):null;
  return `<h4>${$t`預知保養成效（有振動數據的機台）`}</h4><div class="cm">
    <div class="h"></div><div class="h">${$t`實際會壞`}</div><div class="h">${$t`實際不會壞`}</div>
    <div class="h">${$t`有警報`}</div><div class="c good"><b>${cm.tp}</b><span>${$t`命中：保養後避開故障`}</span></div><div class="c warn"><b>${cm.fp}</b><span>${$t`誤報：白做保養`}</span></div>
    <div class="h">${$t`沒警報`}</div><div class="c bad"><b>${cm.fn}</b><span>${$t`漏報：沒預警就壞了`}</span></div><div class="c"><b>${cm.tn}</b><span>${$t`正常運轉`}</span></div></div>
    <p style="font-size:12.5px">${$t`精確率（警報有多準）${prec==null?'—':fmt(prec*100,0)+'%'}・召回率（故障抓到多少）${rec==null?'—':fmt(rec*100,0)+'%'}`}</p>`;
}
// 六大損失的柏拉圖（水平長條，由大到小）
function drawLoss6(L){
  const cvs=$('#r6');if(!cvs)return;const r=cvs.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cvs.width=r.width*d;cvs.height=r.height*d;const c=cvs.getContext('2d');c.scale(d,d);
  const items=[[$t`故障停機`,L.brk,'#e5483b'],[$t`換線調整`,L.setup,'#f08a24'],[$t`小停機`,L.minor,'#f2c230'],[$t`速度降低`,L.speed,'#9b59b6'],[$t`製程不良`,L.defect,'#3d8fd1'],[$t`開機損失`,L.start,'#2f9e5a']].sort((a,b)=>b[1]-a[1]);
  if(L.unk>0)items.push([$t`未量測`,L.unk,'#5b6a73']);
  const w=r.width,h=r.height,rowH=h/items.length,mx=Math.max(1,...items.map(x=>x[1])),lw=74;
  c.font='600 11px "Noto Sans TC",sans-serif';c.textBaseline='middle';
  items.forEach(([n,v,col],k)=>{const y=k*rowH+rowH/2,bw=(w-lw-56)*v/mx;c.fillStyle='#8fa7ae';c.textAlign='left';c.fillText(n,0,y);
    c.fillStyle=col;c.fillRect(lw,y-rowH*.32,bw,rowH*.64);c.fillStyle='#edf4f2';c.font='600 11px "Barlow Condensed",sans-serif';c.fillText(fmt(v,0),lw+bw+6,y);c.font='600 11px "Noto Sans TC",sans-serif'});
}
function drawReportChart(){
  const cvs=$('#rchart');if(!cvs)return;const r=cvs.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cvs.width=r.width*d;cvs.height=r.height*d;const c=cvs.getContext('2d');c.scale(d,d);
  const hs=S.hist.slice(-12),w=r.width,h=r.height,padL=36,padR=34,padT=22,padB=20,n=Math.max(4,hs.length),bw=(w-padL-padR)/n;
  const mx=Math.max(1,...hs.map(x=>Math.max(x.good,x.dem)))*1.15;
  c.font='600 10px "Barlow Condensed",sans-serif';c.fillStyle='#8fa7ae';c.textAlign='left';c.fillText($t`良品（長條）・訂單（黃線）・OEE（折線）`,0,10);
  c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=1;
  for(let k=0;k<=2;k++){const y=padT+(h-padT-padB)*k/2;c.beginPath();c.moveTo(padL,y);c.lineTo(w-padR,y);c.stroke();c.textAlign='right';c.fillText(fmt(mx*(1-k/2),0),padL-4,y+3)}
  c.textAlign='left';c.fillText('100%',w-padR+4,padT+3);c.fillText('40%',w-padR+4,h-padB+3);
  hs.forEach((x,k)=>{const bh=x.good/mx*(h-padT-padB),X=padL+k*bw;const g=c.createLinearGradient(0,h-padB-bh,0,h-padB);g.addColorStop(0,'#8de3f2');g.addColorStop(1,'#3fa9c0');c.fillStyle=g;c.fillRect(X+3,h-padB-bh,bw-6,bh);
    const dy=h-padB-x.dem/mx*(h-padT-padB);c.fillStyle='#ffc541';c.fillRect(X+2,dy-1,bw-4,2.2);
    c.fillStyle='#8fa7ae';c.textAlign='center';c.fillText(x.l.slice(5),X+bw/2,h-5)});
  const yO=v=>padT+(1-clamp((v-.4)/.6,0,1))*(h-padT-padB);
  c.strokeStyle='#7fe3a8';c.lineWidth=2;c.beginPath();hs.forEach((x,k)=>{const X=padL+k*bw+bw/2;k?c.lineTo(X,yO(x.oee)):c.moveTo(X,yO(x.oee))});c.stroke();
  hs.forEach((x,k)=>{const X=padL+k*bw+bw/2;c.fillStyle='#7fe3a8';c.beginPath();c.arc(X,yO(x.oee),k===hs.length-1?4:2.5,0,6.283);c.fill()});
}
// ---- 數據匯出：課堂作業用的 CSV ----
function csvText(){
  const head='month,day,machine,type,state,count,vibration_mm_s,temperature_C';
  const v=x=>x==null?'':x;
  return [head].concat(S.log.map(r=>`${dateLabel(r.m)},${r.d},${r.id},${r.kind},${r.state},${v(r.cnt)},${v(r.vib)},${v(r.temp)}`)).join('\n');
}
function showData(rep){
  const rows=S.log.length,ms=new Set(S.log.map(r=>r.id)).size,mo=new Set(S.log.map(r=>r.m)).size;
  const prev=S.log.slice(-8);
  const html=`<div class="evhead"><div class="evicon tone-neutral">${ic('i-data')}</div><div><div class="sub">${$t`機房・邊緣伺服器`}</div><h2>${$t`匯出生產數據`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
  <p>${$t`每台有連上網路的機台，每天一筆紀錄：產量、振動（mm/s）、溫度（°C）。沒有感測器的欄位是空的；閘道器超載或斷線的日子整筆遺失。保留最近 12 個月。`}</p>
  <div class="tiles">${tileKPI($t`紀錄筆數`,fmt(rows,0),$t`筆`)}${tileKPI($t`機台`,ms,$t`台`)}${tileKPI($t`月份`,mo,$t`個月`)}</div>
  ${rows?`<div class="csvprev"><table><tr><th>month</th><th>day</th><th>machine</th><th>state</th><th>count</th><th>vib</th><th>temp</th></tr>${prev.map(r=>`<tr><td>${dateLabel(r.m)}</td><td>${r.d}</td><td>${r.id}</td><td>${r.state}</td><td>${r.cnt??''}</td><td>${r.vib??''}</td><td>${r.temp??''}</td></tr>`).join('')}</table></div>`:`<div class="note">${$t`還沒有數據：裝上感測器、接好閘道器與機房，結束一個月後就會開始累積。`}</div>`}
  <p style="font-size:12.5px">${$t`課堂練習：找出故障前振動先升高的機台、比較各機台的產量與停機天數、看閘道器超載時哪幾天數據不見了。`}</p>
  <div class="mfoot">${rep?`<button class="btn" id="dBack">${$t`回到月報`}</button>`:''}<button class="btn" id="dCopy" ${rows?'':'disabled'}>${$t`複製 CSV`}</button><button class="btn pri" id="dDl" ${rows?'':'disabled'}>${ic('i-data')}${$t`下載 CSV`}</button></div>`;
  openModal(html,'wide',true);
  $('#mX').onclick=()=>{closeModal();if(rep)showReport(rep)};
  const bk=$('#dBack');if(bk)bk.onclick=()=>showReport(rep);
  $('#dDl').onclick=async()=>{
    const name=`smartfactory-${LV.id}-${dateLabel(S.turn)}.csv`,data='\ufeff'+csvText();
    // 在 claude.ai 上由 downloads 能力讓使用者確認存檔；本機或 GitHub Pages 用一般下載連結
    const dl=window.claude&&window.claude.use?await window.claude.use('downloads').catch(()=>null):null;
    if(dl){try{await dl.save({filename:name,data});toast($t`已下載 CSV`,'good')}catch(e){if(e&&e.code!=='declined')toast($t`這個環境不能下載，請改用「複製 CSV」`,'bad')}return}
    try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/csv'}));a.download=name;document.body.appendChild(a);a.click();a.remove();toast($t`已下載 CSV`,'good')}catch(e){toast($t`這個環境不能下載，請改用「複製 CSV」`,'bad')}};
  $('#dCopy').onclick=async()=>{try{await navigator.clipboard.writeText(csvText());toast($t`已複製，可以貼到 Excel 或試算表`,'good')}catch(e){const ta=document.createElement('textarea');ta.value=csvText();document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();toast($t`已複製，可以貼到 Excel 或試算表`,'good')}};
}
function showMarket(){
  if(SBX()){showSandbox();return}
  const sc=$('#mcard').scrollTop;
  const html=`<div class="evhead"><div class="evicon tone-neutral">${ic('i-cart')}</div><div><div class="sub">${$t`人力・備品・維護`}</div><h2>${$t`市場與營運`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
  <h4>${$t`人力與備品`}</h4>
  <div class="mrow">${ic('i-crew')}<div class="mi"><b>${$t`技術員 ${S.crews} 位（${crewBusy()} 位在安裝機台）`}</b><span>${$t`安裝新機台、故障維修、調校與優化都要一位技術員・薪資 ${CREW_PAY}M/月・招募費 ${CREW_HIRE}M`}</span></div><div class="mb">
    <button class="btn sm" data-a="hire">${$t`招募`}</button><button class="btn sm" data-a="fire" ${S.crews<=Math.max(1,crewBusy())?'disabled':''}>${$t`資遣一位`}</button></div></div>
  <div class="mrow">${ic('i-gear')}<div class="mi"><b>${$t`備品（軸承、刀具）0.5M / 件`}</b><span>${$t`庫存 ${S.spares} / ${spareCap()} 件・主軸軸承損壞與刀具崩刃需要備品才能修`}</span></div><div class="mb">
    <button class="btn sm" data-a="sp1">${$t`買 1 件`}</button><button class="btn sm" data-a="sp3">${$t`買 3 件・1.5M`}</button></div></div>
  <h4>${$t`維護策略`}</h4>
  <div class="seg">${POLICY.map((p,k)=>`<button data-a="pol${k}" aria-pressed="${S.policy===k}"><b>${p.name}</b><span>${p.desc}</span></button>`).join('')}</div>
  ${marketExtra()}
  <h4>${$t`財務`}</h4>
  <div class="tiles">${tileKPI($t`現金`,fmt(S.cash,1),'M',S.cash<0?'bad':'')}${tileKPI($t`信用額度`,credit(),'M')}${tileKPI($t`原料`,fmt(matPrice()*1e6,0),$t`元/件`)}</div>
  <p style="font-size:12.5px">${$t`每件售價 ${fmt(PRICE*1e6,0)} 元。現金可以透支到信用額度（隨機台數量提高），透支部分每月計息 2%。月底透支超過額度即宣告破產。`}</p>
  <h4>${$t`生產數據`}</h4>
  <div class="mrow">${ic('i-data')}<div class="mi"><b>${$t`匯出 CSV`}</b><span>${$t`最近 12 個月每台機台每天的產量、振動、溫度`}</span></div><div class="mb"><button class="btn sm pri" data-a="data">${$t`開啟`}</button></div></div>`;
  const c=openModal(html,'wide',true);c.scrollTop=sc;
  $('#mX').onclick=closeModal;
  for(const b of c.querySelectorAll('[data-a]'))b.onclick=()=>{if(b.dataset.a==='data'){showData();return}market(b.dataset.a);showMarket()};
}
function tg(id,on,title,desc){return `<button data-a="${id}" aria-pressed="${on}"><b>${title}</b><span>${desc}</span></button>`}
function marketExtra(){
  let h='';
  if(feat('cloud'))h+=`<h4>${$t`雲端儲存`}</h4><div class="sbx-tg">${tg('cloud',S.cloud,S.cloud?$t`雲端儲存：開啟`:$t`雲端儲存：關閉`,$t`機房存不下的數據上傳雲端，每 GB 0.05M；關閉時多的數據直接遺失。目前每月送達 ${fmt(NET.delivered,1)} GB、機房可存 ${NET.store} GB。`)}</div>`;
  if(feat('dq'))h+=`<h4>${$t`數據治理`}</h4><div class="sbx-tg">${tg('calPlan',S.calPlan,$t`定期校正計畫 0.2M/月`,$t`每 6 個月自動校正所有感測器`)}${tg('clean',S.clean,$t`資料清理管線 0.3M/月`,$t`自動濾掉異常值與重複資料`)}</div>`;
  if(feat('ai')){const A=S.ai,ok=A.samples>=30&&A.fails>=3;
    h+=`<h4>${$t`預知保養模型`}</h4><div class="mrow">${ic('i-chip')}<div class="mi"><b>${A.trained?$t`模型已上線・準確度 ${fmt(A.q*100,0)}%`:$t`還沒有模型`}</b><span>${$t`訓練資料：振動數據 ${fmt(A.samples,0)} / 30 機台月・看過的故障 ${A.fails} / 3 次`}</span></div><div class="mb"><button class="btn sm pri" data-a="train" ${ok?'':'disabled'}>${A.trained?$t`重新訓練 1.5M`:$t`訓練模型 3M`}</button></div></div>
    <div class="seg">${AI_SENS.map((x,k)=>`<button data-a="sens${k}" aria-pressed="${(A.sens??1)===k}"><b>${$t`警報：${x.name}`}</b><span>${x.desc}</span></button>`).join('')}</div>
    <p style="font-size:12.5px">${$t`模型上線後，「預知保養」策略改用模型的風險分數決定要不要保養。`}</p>`}
  if(feat('sec'))h+=`<h4>${$t`資安`}</h4><div class="sbx-tg">${tg('backup',S.backup,$t`異地備份 0.15M/月`,$t`機房被加密時可以很快還原，數據不會遺失`)}<button disabled><b>${$t`網路分段保護率 ${Math.round(fwCoverage()*100)}%`}</b><span>${S.sec.trained?$t`已完成資安訓練`:$t`尚未做資安訓練`}</span></button></div>`;
  return h;
}
function market(a){
  const pay=(m)=>{if(S.cash-m<-credit()){toast($t`資金與信用額度不足`,'bad');return false}S.cash-=m;return true};
  if(a.startsWith('sp')){const n=+a.slice(2);if(S.spares+n>spareCap()){toast($t`備品倉放不下，請蓋備品倉`,'bad');return}if(pay(.5*n)){S.spares+=n;toast($t`購入備品 ${n} 件`,'good');sfx('coin')}}
  else if(a==='hire'){if(pay(CREW_HIRE)){S.crews++;toast($t`新技術員報到`,'good');sfx('coin')}}
  else if(a==='fire'){if(S.crews>Math.max(1,crewBusy()))S.crews--}
  else if(a.startsWith('pol'))S.policy=+a.slice(3);
  else if(a==='cloud'){S.cloud=!S.cloud;reindex()}
  else if(a==='calPlan')S.calPlan=!S.calPlan;
  else if(a==='clean')S.clean=!S.clean;
  else if(a==='backup')S.backup=!S.backup;
  else if(a.startsWith('sens'))S.ai.sens=+a.slice(4);
  else if(a==='train'){const A=S.ai,c=A.trained?1.5:3;if(A.samples<30||A.fails<3){toast($t`訓練資料還不夠`,'bad');return}if(pay(c)){A.trained=true;A.q=clamp(.55+.12*Math.log2(A.samples/30)+.025*A.fails,.55,.93);toast($t`模型訓練完成，準確度 ${fmt(A.q*100,0)}%`,'good');sfx('research')}}
  updateHUD();save();
}
function goalsHTML(){
  return evalGoals().map(r=>{const w=r.d.lower?clamp((100-r.v)/(100-r.g.t)*100,0,100):clamp(r.v/r.g.t*100,0,100);
    return `<div class="goal ${r.met?'met':''}"><div class="gl"><span>${r.d.name}</span><b>${fmt(r.v,r.d.unit==='%'?1:0)} ${r.d.lower?'≤':'/'} ${fmt(r.g.t,0)} ${r.d.unit}</b></div><div class="gbar"><i style="width:${w}%"></i></div></div>`}).join('');
}
function showGoals(){
  if(SBX()){showSandbox();return}
  const left=turnsLeft();
  const html=`<div class="evhead"><div class="evicon tone-warn">${ic('i-target')}</div><div><div class="sub">${$t`第 ${LV.no} 關・${LV.name}・還剩 ${left} 個月`}</div><h2>${$t`關卡目標`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
  <p>${$t`第 ${LV.turns} 個月結束時，同時達成越多目標，評等越高；全部達成且現金為正就是 S。`}</p>
  ${goalsHTML()}
  <h4>${$t`這一關的重點`}</h4>
  <ul class="steps">${(LV.learn||[]).map(x=>`<li><span>${x}</span></li>`).join('')}</ul>`;
  openModal(html,'',true);$('#mX').onclick=closeModal;
}
// 進入關卡時的任務簡報
function showBrief(hasSave){
  const L=LV;
  if(L.mode){
    const html=`<div class="evhead"><div class="evicon tone-warn" style="background:linear-gradient(160deg,#ffd970,#ee9b16);color:#3a2600">${ic(courseOf(L).icon)}</div><div><div class="sub">${courseOf(L).name}・${$t`第 ${L.no} 關`}・${L.tag}</div><h2>${L.name}</h2></div></div>
    <p>${L.desc}</p>
    <h4>${$t`這一關的重點`}</h4>
    <ul class="steps">${(L.learn||[]).map(x=>`<li><span>${x}</span></li>`).join('')}</ul>
    ${modeBriefHTML(L)}
    <div class="mfoot"><button class="btn" id="bLv">${$t`${ic('i-land')}關卡選單`}</button><button class="btn pri" id="iGo">${$t`開始`}</button></div>`;
    openModal(html,'',true);
    $('#iGo').onclick=closeModal;
    $('#bLv').onclick=()=>{closeModal();showLevels()};
    return;
  }
  const html=`<div class="evhead"><div class="evicon tone-warn" style="background:linear-gradient(160deg,#ffd970,#ee9b16);color:#3a2600">${ic(L.sandbox?'i-wrench':'i-factory')}</div><div><div class="sub">${L.sandbox?$t`測試關卡・不計成績`:$t`第 ${L.no} 關・${L.turns} 個月`}</div><h2>${L.name}</h2></div></div>
  <p>${L.desc}</p>
  ${L.goals.length?`<h4>${$t`過關目標`}</h4>${goalsHTML()}`:''}
  <h4>${L.sandbox?$t`怎麼用`:$t`這一關的重點`}</h4>
  <ul class="steps">${(L.learn||[]).map(x=>`<li><span>${x}</span></li>`).join('')}</ul>
  ${L.no===1&&!hasSave?`<p style="font-size:12.5px">${$t`操作：單指拖曳移動、雙指縮放；電腦可用滾輪縮放。點機台可以看它的數據；選了設備後點一下格子預覽，再點一次確認。進度自動存在這個瀏覽器。`}</p>`:''}
  <div class="mfoot"><button class="btn" id="bLv">${$t`${ic('i-land')}關卡選單`}</button>${hasSave?`<button class="btn" id="iNew">${$t`重新開始`}</button><button class="btn pri" id="iGo">${$t`繼續 ${dateLabel(S.turn)}`}</button>`:`<button class="btn pri" id="iGo">${$t`開始`}</button>`}</div>`;
  openModal(html,'',false);
  $('#iGo').onclick=closeModal;
  $('#bLv').onclick=()=>{closeModal();showLevels()};
  const nb=$('#iNew');if(nb)nb.onclick=()=>{closeModal();startLevel(L.id,true)};
}
function showMenu(){
  const html=`<div class="evhead"><div class="evicon tone-neutral">${ic('i-menu')}</div><div><div class="sub">${LV.no?$t`第 ${LV.no} 關・`:''}${LV.name}${LV.mode?'':'・'+dateLabel(S.turn)}</div><h2>${$t`選單`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
  <div class="choices">
    <button class="choice" id="mLv"><b>${$t`關卡選單`}</b><span>${$t`進度已自動儲存，可以隨時回來繼續`}</span></button>
    <button class="choice" id="mHelp"><b>${$t`本關說明`}</b><span>${$t`目標、重點與操作提示`}</span></button>
    <button class="choice" id="mCourse"><b>${$t`切換課程`}</b><span>${$t`目前：${courseOf(LV).name}`}</span></button>
    ${LV.mode&&((PROGRESS[LV.id]||{}).stars>0||ADMIN.visible)?`<button class="choice" id="mRef"><b>${LV.mode==='plc'?$t`參考解答`:$t`參考參數`}</b><span>${$t`過關後可以對照看看`}</span></button>`:''}
    ${LV.mode?'':`<button class="choice" id="mData"><b>${$t`匯出生產數據`}</b><span>${$t`下載或複製 CSV，用 Excel 或 Python 分析`}</span></button>`}
    <button class="choice" id="mSet"><b>${$t`設定`}</b><span>${$t`音樂、音效、環境音、日夜循環、畫面風格`}</span></button>
    ${LV.course==='cloud'?`<button class="choice" id="mTut"><b>${$t`重新播放新手導引`}</b><span>${$t`一步一步接上第一顆感測器`}</span></button>`:''}
    <button class="choice" id="mNew"><b>${$t`重新開始本關`}</b><span>${$t`目前進度會被覆蓋`}</span></button>
    ${ADMIN.visible?`<button class="choice" id="mAdm"><b>${$t`管理介面`}</b><span>${$t`設定開放哪些關卡`}</span></button>`:''}
  </div><div id="mConf"></div>`;
  openModal(html,'',true);
  $('#mX').onclick=closeModal;
  $('#mLv').onclick=()=>{closeModal();showLevels()};
  $('#mHelp').onclick=()=>{closeModal();showBrief(false)};
  const md=$('#mData');if(md)md.onclick=()=>showData();
  $('#mCourse').onclick=()=>{closeModal();showCourses()};
  const mr=$('#mRef');if(mr)mr.onclick=()=>showReference();
  $('#mSet').onclick=()=>showSettings();
  const mt=$('#mTut');if(mt)mt.onclick=()=>{closeModal();startLevel('tutorial',true)};
  const ma=$('#mAdm');if(ma)ma.onclick=()=>{closeModal();showAdmin()};
  $('#mNew').onclick=()=>{$('#mConf').innerHTML=`<p>${$t`確定要放棄目前進度嗎？`}</p><div class="mfoot"><button class="btn" id="cN">${$t`取消`}</button><button class="btn pri" id="cY">${$t`確定重新開始`}</button></div>`;$('#cN').onclick=()=>{$('#mConf').innerHTML=''};$('#cY').onclick=()=>{closeModal();startLevel(LV.id,true)}};
}
function showFinal(){
  const {grade,stars}=gradeOf();sfx(stars>=2?'win':'lose');
  const tot=S.hist.reduce((s,h)=>s+h.good,0),avgO=S.hist.length?S.hist.reduce((s,h)=>s+h.oee,0)/S.hist.length:0;
  const nxt=LEVELS.find(l=>l.no===LV.no+1);
  const nextOpen=nxt&&levelOpen(nxt);
  const html=`<div class="sub">${$t`第 ${LV.no} 關・${LV.name}・${S.over==='bankrupt'?$t`資金斷鏈`:$t`營運期結束`}`}</div><h2>${S.over==='bankrupt'?$t`工廠被債權銀行接管`:$t`工廠營運成績單`}</h2>
  <div class="grade">${grade}</div><div class="stars" aria-label="${$t`${stars} 顆星`}">${[0,1,2].map(k=>`<svg class="ic ${k<stars?'on':''}"><use href="#i-star"/></svg>`).join('')}</div>
  <div class="tiles" style="margin-top:16px">${tileKPI($t`累計良品`,fmt(tot,0),$t`件`)}${tileKPI($t`平均 OEE`,fmt(avgO*100,1),'%')}${tileKPI($t`數據覆蓋`,fmt(coverage()*100,0),'%')}${tileKPI($t`期末現金`,fmt(S.cash,1),'M',S.cash<0?'bad':'good')}</div>
  ${goalsHTML()}
  ${stars?'':`<p>${$t`至少拿到一顆星（評等 C）才算過關。`}</p>`}
  <div class="mfoot"><button class="btn" id="fData">${$t`匯出數據`}</button><button class="btn" id="fMap">${$t`回到地圖`}</button><button class="btn" id="fRe">${$t`再玩一次`}</button>${nxt?`<button class="btn pri" id="fNext" ${nextOpen?'':'disabled'}>${nextOpen?$t`下一關：${nxt.name}`:$t`下一關尚未開放`}</button>`:`<button class="btn pri" id="fLv">${$t`關卡選單`}</button>`}</div>`;
  openModal(html,'',false);
  $('#fData').onclick=()=>showData();
  $('#fMap').onclick=closeModal;$('#fRe').onclick=()=>{closeModal();startLevel(LV.id,true)};
  const fn=$('#fNext');if(fn)fn.onclick=()=>{closeModal();startLevel(nxt.id)};
  const fl=$('#fLv');if(fl)fl.onclick=()=>{closeModal();showLevels()};
}
// ---- 設定：音樂、音效、環境音、日夜 ----
function soundIcon(){const b=$('#bSound');if(!b)return;b.innerHTML=`${ic(SETTINGS.mute?'i-mute':'i-sound')}${SETTINGS.mute?$t`靜音`:$t`聲音`}`;b.setAttribute('aria-pressed',String(!SETTINGS.mute))}
function showSettings(){
  audioStart();
  const sl=(k,label)=>`<div class="set-row"><label for="set-${k}">${label}</label><input type="range" id="set-${k}" min="0" max="100" value="${Math.round(SETTINGS[k]*100)}"><output>${Math.round(SETTINGS[k]*100)}</output></div>`;
  const html=`<div class="evhead"><div class="evicon tone-neutral">${ic('i-sound')}</div><div><div class="sub">${$t`偏好設定・存在這個瀏覽器`}</div><h2>${$t`設定`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
  <h4>${$t`聲音`}</h4>
  ${sl('music',$t`背景音樂`)}${sl('sfx',$t`音效`)}${sl('amb',$t`環境音`)}
  <div class="sbx-tg" style="margin-top:12px">
    <button id="setMute" aria-pressed="${SETTINGS.mute}"><b>${$t`全部靜音`}</b><span>${SETTINGS.mute?$t`目前靜音`:$t`目前有聲音`}</span></button>
    <button id="setDay" aria-pressed="${SETTINGS.daynight}"><b>${$t`日夜循環`}</b><span>${SETTINGS.daynight?$t`約 2.5 分鐘一輪，夜晚亮燈`:$t`固定白天`}</span></button>
    <button id="setCine" aria-pressed="${SETTINGS.cine!==false}"><b>${$t`事件動畫`}</b><span>${SETTINGS.cine!==false?$t`月底先在地圖上演出事件與結果`:$t`直接顯示事件與月報`}</span></button>
  </div>
  <h4>${$t`背景音樂`}</h4>
  <div class="sbx-tg">
    <button data-mstyle="upbeat" aria-pressed="${SETTINGS.musicStyle!=='calm'}"><b>${$t`輕快`}</b><span>${$t`有鼓、貝斯與旋律的完整曲子，依季節輪播 9 首`}</span></button>
    <button data-mstyle="calm" aria-pressed="${SETTINGS.musicStyle==='calm'}"><b>${$t`悠閒`}</b><span>${$t`柔和的氛圍音樂，隨季節即興`}</span></button>
  </div>
  <div class="set-row np"><span>${$t`正在播放：`}<b id="npName">${nowPlaying()}</b></span>${SETTINGS.musicStyle!=='calm'?`<button class="btn sm" id="npNext">${$t`下一首 ›`}</button>`:''}</div>
  ${I18N_READY?$raw`<h4>語言 Language</h4>
  <div class="sbx-tg">
    <button data-lang="zh" aria-pressed="${LANG==='zh'}"><b>中文</b><span>繁體中文介面</span></button>
    <button data-lang="en" aria-pressed="${LANG==='en'}"><b>English</b><span>English interface</span></button>
  </div>`:''}
  <h4>${$t`畫面風格`}</h4>
  <div class="sbx-tg">
    <button data-style="cartoon" aria-pressed="${CART()}"><b>${$t`卡通`}</b><span>${$t`粗輪廓線、鮮豔色彩、建物彈跳出現`}</span></button>
    <button data-style="detail" aria-pressed="${!CART()}"><b>${$t`精緻`}</b><span>${$t`細膩光影與紋理、柔和色調`}</span></button>
  </div>
  <p style="font-size:12.5px">${$t`背景音樂會隨季節換曲子；音樂與音效都是即時合成，不需要下載音檔。`}</p>`;
  const c=openModal(html,'',true);
  $('#mX').onclick=closeModal;
  for(const k of['music','sfx','amb']){const r=$('#set-'+k);r.oninput=()=>{SETTINGS[k]=r.value/100;r.nextElementSibling.textContent=r.value;applyVolumes();saveSettings()};r.onchange=()=>{if(k==='sfx')sfx('coin')}}
  $('#setMute').onclick=()=>{SETTINGS.mute=!SETTINGS.mute;saveSettings();applyVolumes();soundIcon();showSettings()};
  $('#setDay').onclick=()=>{SETTINGS.daynight=!SETTINGS.daynight;saveSettings();showSettings()};
  for(const b of c.querySelectorAll('[data-mstyle]'))b.onclick=()=>{SETTINGS.musicStyle=b.dataset.mstyle;saveSettings();showSettings()};
  if($('#npNext'))$('#npNext').onclick=()=>{musicNext();$('#npName').textContent=nowPlaying()};
  for(const b of c.querySelectorAll('[data-lang]'))b.onclick=()=>setLang(b.dataset.lang);
  $('#setCine').onclick=()=>{SETTINGS.cine=SETTINGS.cine===false;saveSettings();showSettings()};
  for(const b of c.querySelectorAll('[data-style]'))b.onclick=()=>{if(SETTINGS.style===b.dataset.style)return;SETTINGS.style=b.dataset.style;saveSettings();applyStyle();showSettings()};
}
// 切換畫面風格：重畫精靈圖、縮圖、地形快取，並讓地圖重新彈出一次
function applyStyle(){initSprites();for(const k in thumbs)delete thumbs[k];if(S){buildCache();rebuildDrawables();INTRO_T=time;renderTray()}}
