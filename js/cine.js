// 智慧工廠 — 事件動畫：月底先在地圖上演出事件，結算後再演出結果
'use strict';
const CINE={on:false,t:0,dur:0,phase:'',kind:'',ev:null,rep:null,done:null,cam:null,people:[],flash:0,tgt:null,shake:0,qs:[],truck:null,hits:[],built:[],pms:[]};
const cineOn=()=>SETTINGS.cine!==false&&!RM&&!window.__noCine;
const wpt=(i,j)=>iso(i+.5,j+.5,1);
function ownedCenter(){let sx=0,sy=0,n=0;for(const p of S.parcels)if(p.owned){sx+=p.px*PS+PS/2;sy+=p.py*PS+PS/2;n++}return n?[sx/n,sy/n]:[N/2,N/2]}
function cineCam(wx,wy,z,ms=800){CINE.cam={x0:cam.x,y0:cam.y,z0:cam.z,x1:wx,y1:wy,z1:clamp(z,.3,2.4),t0:performance.now(),ms}}
function fitZoom(){return clamp(Math.min((W-80)/(N*TW),(H-260)/(N*TH+160)),.3,1)}
// 地圖下方的廠區入口（卡車、稽核人員從這裡進來）
function gate(){const j=N-1;for(let i=2;i<N-2;i++){const t=tile(i,j);if(t&&t.t==='lot')return [i,j]}return [2,N-1]}
function cineCaption(ic_,title,sub,tone){
  const el=$('#cine');
  el.innerHTML=`<div class="evicon tone-${tone||'neutral'}">${ic(ic_)}</div><div class="cine-tx"><b>${title}</b><span>${sub||''}</span></div><button class="btn sm" id="cineSkip" data-silent="1">${$t`略過 ›`}</button>`;
  el.hidden=false;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
  $('#qbanner').classList.remove('show');
  $('#cineSkip').onclick=cineEnd;
}
function playCine(phase,data,done){
  if(!cineOn()){done();return}
  const ev=data.ev,rep=data.rep||null;
  Object.assign(CINE,{on:true,t:0,phase,ev,rep,done,flash:0,hits:[],built:[],pms:[],cam:null,shake:0,qs:[],truck:null,people:[],tgt:null,gw:null,zap:false,kind:phase==='pre'?ev.id:'post'});
  const oc=ownedCenter(),ow=iso(oc[0],oc[1],1);
  let dur=2.6;
  const focus=(o,z=1.6)=>{if(!o)return;CINE.tgt=[o.i,o.j];const w=wpt(o.i,o.j);cineCam(w[0],w[1]-24,z)};
  if(phase==='pre'){
    const k=ev.id,o=ev.target&&byId.get(ev.target);
    cineCaption(ev.icon,ev.title,ev.desc||ev.note,ev.tone);
    if(k==='cloudDown'||k==='phishing'){dur=2.8;focus(facsOf('srv')[0],1.5);sfx(k==='cloudDown'?'alarm':'error')}
    else if(k==='driftSpike'){dur=2.6;focus(o,1.8);sfx('error')}
    else if(k==='ransomware'){dur=3.6;cineCam(ow[0],ow[1],fitZoom()*1.25);CINE.hitGw=(ev.hitGw||[]).map(id=>byId.get(id)).filter(Boolean);sfx(CINE.hitGw.length?'alarm':'coin')}
    else if(k==='rush'||k==='orderUp'||k==='shortage'||k==='matUp'||k==='mixUp'){dur=3;const g=gate();CINE.truck={i0:g[0]+.5,j0:N+3,i1:g[0]+.5,j1:N-1.2,kind:k};const w=wpt(g[0],N-2);cineCam(w[0],w[1]-30,1.15);sfx(k==='rush'?'alarm':k==='orderUp'?'coin':'error')}
    else if(k==='bearing'){dur=3.4;if(ev.visible){focus(o,1.7);CINE.shake=o.id;sfx('alarm')}else{cineCam(ow[0],ow[1],fitZoom()*1.2);CINE.qs=MACHS.filter(m=>m.state==='run').map(m=>({o:m,ph:VR()*6}));sfx('error')}}
    else if(k==='netdown'){dur=3;const g=byId.get(ev.gw);if(g){focus(g,1.6);CINE.gw=g}sfx('alarm')}
    else if(k==='sensorFail'){dur=2.6;focus(o,1.8);sfx('error')}
    else if(k==='defect'){dur=3;focus(o,1.6);sfx(ev.visible?'alarm':'error')}
    else if(k==='audit'){dur=3.6;const g=gate(),tgt=MACHS[0]||{i:oc[0]|0,j:oc[1]|0};CINE.tgt=[tgt.i,tgt.j];
      for(let n=0;n<4;n++)CINE.people.push({x:g[0]+.5+n*.3,y:N-.6,tx:tgt.i+.5+(n-1.5)*.45,ty:tgt.j+1.3+(n%2)*.3,col:['#2b3a44','#5b6a73','#2b3a44','#7a3d3d'][n],ph:VR()*6,delay:n*.2,clip:true});
      const w=wpt(tgt.i,tgt.j+1);cineCam(w[0],w[1]-10,1.4);sfx('crowd')}
  }else{
    const hits=rep.hitIds.map(id=>byId.get(id)).filter(Boolean),built=rep.builtIds.map(id=>byId.get(id)).filter(Boolean),pms=rep.pmIds.map(id=>byId.get(id)).filter(Boolean),all=[...hits,...built,...pms];
    dur=2.4;
    if(all.length){let sx=0,sy=0;for(const o of all){sx+=o.i;sy+=o.j}const w=iso(sx/all.length+.5,sy/all.length+.5,1);cineCam(w[0],w[1]-24,all.length>3?1.1:1.4,600)}
    CINE.hits=hits.map((o,n)=>({o,t:.35+n*.25}));CINE.built=built.map((o,n)=>({o,t:.3+n*.2}));CINE.pms=pms.map((o,n)=>({o,t:.3+n*.2}));
    const parts=[];if(built.length)parts.push($t`${built.length} 台安裝完成`);if(pms.length)parts.push($t`${pms.length} 台完成保養`);if(hits.length)parts.push($t`${hits.length} 台故障`);
    parts.push($t`良品 ${fmt(rep.good,0)} 件`);
    cineCaption(hits.length?'i-alert':built.length?'i-factory':'i-wrench',$t`${rep.label} 結算`,parts.join('・'),hits.length?'bad':'good');
  }
  CINE.dur=dur;document.body.classList.add('cine');
}
function cineAbort(){CINE.on=false;CINE.done=null;CINE.people=[];$('#cine').hidden=true;document.body.classList.remove('cine')}
function cineEnd(){
  if(!CINE.on)return;
  CINE.on=false;$('#cine').hidden=true;document.body.classList.remove('cine');CINE.people=[];
  const d=CINE.done;CINE.done=null;if(d)d();
}
function cineUpdate(dt){
  if(!CINE.on)return;
  CINE.t+=dt;const t=CINE.t;
  if(CINE.cam){const c=CINE.cam,k=Math.min(1,(performance.now()-c.t0)/c.ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;cam.x=lerp(c.x0,c.x1,e);cam.y=lerp(c.y0,c.y1,e);cam.z=lerp(c.z0,c.z1,e);if(k>=1)CINE.cam=null}
  for(const p of CINE.people){if(t<p.delay)continue;const dx=p.tx-p.x,dy=p.ty-p.y,d=Math.hypot(dx,dy);p.walk=d>.05;if(p.walk){const s=Math.min(d,dt*1.6);p.x+=dx/d*s;p.y+=dy/d*s}}
  CINE.flash=Math.max(0,CINE.flash-dt*3.5);
  if(CINE.kind==='sensorFail'&&CINE.tgt&&!CINE.zap&&t>.9){CINE.zap=true;CINE.flash=.6;fxHit(CINE.tgt[0],CINE.tgt[1],1,14);sfx('thunder')}
  if(CINE.phase==='post'){
    for(const h of CINE.hits)if(!h.fired&&t>=h.t){h.fired=true;fxHit(h.o.i,h.o.j,1,22);sfx('bulldoze')}
    for(const b of CINE.built)if(!b.fired&&t>=b.t){b.fired=true;fxSparkle(b.o.i,b.o.j,1,22);sfx('complete')}
    for(const b of CINE.pms)if(!b.fired&&t>=b.t){b.fired=true;fxSparkle(b.o.i,b.o.j,1,18)}
  }
  if(t>=CINE.dur)cineEnd();
}
// 故障：紅色衝擊環＋火花＋黑煙
function fxHit(i,j,e,hgt){
  const p=iso(i+.5,j+.5,e);
  for(let k=0;k<22;k++){const a=VR()*6.283,s=25+VR()*50;FX.parts.push({x:p[0],y:p[1]-hgt*(.6+VR()*.4),vx:Math.cos(a)*s,vy:Math.sin(a)*s-10,life:0,max:.6+VR()*.5,r:1.3+VR()*1.4,col:VR()<.5?'255,120,60':'255,220,90',kind:'spark'})}
  for(let k=0;k<8;k++)FX.parts.push({x:p[0]+(VR()-.5)*6,y:p[1]-hgt,vx:(VR()-.5)*8,vy:-10-VR()*8,life:0,max:1.4+VR()*.6,r:2.5,grow:9,col:'60,60,60',kind:'dust'});
  FX.parts.push({x:p[0],y:p[1],life:0,max:.9,kind:'ring',red:true});
}
// ---------- 繪製（世界座標） ----------
function cineText(c,x,y,txt,size,col,bg){
  const s=1/cam.z;c.save();c.translate(x,y);c.scale(s,s);c.font=`900 ${size}px "Noto Sans TC",sans-serif`;const w=c.measureText(txt).width+18;
  if(bg){c.fillStyle=bg;c.beginPath();c.roundRect?c.roundRect(-w/2,-size*.95,w,size*1.7,10):c.rect(-w/2,-size*.95,w,size*1.7);c.fill();c.strokeStyle=OL;c.lineWidth=2;c.stroke()}
  c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,0);c.restore();
}
function drawTruck(c,x,y,kind){
  c.save();c.translate(x,y);OUTLINE=CART()?.6:0;shadowEl(c,2,2,22,8,.22);
  const cab={rush:['#d9483b','#e85b4e','#a8362c'],orderUp:['#2f9e5a','#3cb46a','#237a45']}[kind]||['#3d6fa8','#4f84c0','#2b4a6c'];
  box(c,0,.22,.46,.62,14,0,'#eef2f3','#f7f9fa','#d2d9dc');
  box(c,0,-.28,.42,.3,11,0,cab[0],cab[1],cab[2]);
  faceQuad(c,'R',0,-.28,.42,.3,.1,.9,6,10,'#9fd3e6');
  OUTLINE=0;c.restore();
}
function drawCine(c){
  if(!CINE.on&&!CINE.people.length)return;
  const t=CINE.t,k=CINE.dur?clamp(t/CINE.dur,0,1):1,kind=CINE.kind,ev=CINE.ev;
  for(const p of CINE.people){const tl=tile(Math.floor(p.x),Math.floor(p.y));if(!tl)continue;const g=iso(p.x,p.y,elev(tl));drawWorker(c,g[0],g[1],p.col,p.walk,p.ph,'#ffffff');
    if(p.clip&&!p.walk){c.save();c.translate(g[0]+6,g[1]-14);c.fillStyle='#fff';c.fillRect(-2.5,-3.5,5,6);c.strokeStyle=OL;c.lineWidth=.6;c.strokeRect(-2.5,-3.5,5,6);c.restore()}}
  if(!CINE.on)return;
  if(CINE.truck){const T=CINE.truck,e=1-Math.pow(1-Math.min(1,k*1.6),2),x=lerp(T.i0,T.i1,e),y=lerp(T.j0,T.j1,e),p=iso(x,y,.45);drawTruck(c,p[0],p[1],T.kind);
    const lbl={rush:$t`急單 +25%`,orderUp:$t`新訂單 +12%`,shortage:$t`到貨 70%`,matUp:$t`原料 +25%`,mixUp:$t`多樣少量・換線 +6`}[T.kind];if(k>.45)cineText(c,p[0],p[1]-44,lbl,17,'#fff',T.kind==='orderUp'?'rgba(47,158,90,.95)':'rgba(217,72,59,.95)')}
  if(kind==='bearing'){
    if(ev.visible&&CINE.tgt){const w=wpt(CINE.tgt[0],CINE.tgt[1]);for(let n=0;n<3;n++){const r=((t*1.4+n/3)%1);c.strokeStyle=`rgba(255,80,60,${1-r})`;c.lineWidth=2.4/cam.z;c.beginPath();c.ellipse(w[0],w[1]-10,18+r*26,9+r*13,0,0,6.283);c.stroke()}
      if(t>1)cineText(c,w[0],w[1]-62,$t`振動 ${fmt(6+t*1.5,1)} mm/s ↑`,16,'#fff','rgba(240,138,36,.96)')}
    else for(const q of CINE.qs){const w=wpt(q.o.i,q.o.j),b=Math.sin(time*4+q.ph)*3;cineText(c,w[0],w[1]-52+b,'?',20,'#fff','rgba(217,72,59,.92)')}
  }
  if(kind==='netdown'&&CINE.gw){const g=CINE.gw,w=wpt(g.i,g.j);
    if(Math.sin(time*8)>0)cineText(c,w[0],w[1]-58,$t`✕ 斷線`,16,'#fff','rgba(217,72,59,.95)');
    for(const o of MACHS){if(NET.asg.get(o)!==g)continue;const a=wpt(o.i,o.j),u=(t*.8+o.id*.17)%1,x=lerp(a[0],w[0],u*.5),y=lerp(a[1]-20,w[1]-24,u*.5);c.fillStyle=`rgba(255,80,60,${1-u})`;c.beginPath();c.arc(x,y+u*18,3,0,6.283);c.fill()}}
  if(kind==='sensorFail'&&CINE.tgt&&t>.9){const w=wpt(CINE.tgt[0],CINE.tgt[1]);cineText(c,w[0],w[1]-58,$t`⚡ 感測器失效`,15,'#fff','rgba(91,106,115,.95)')}
  if(kind==='defect'&&CINE.tgt){const w=wpt(CINE.tgt[0],CINE.tgt[1]);
    for(let n=0;n<5;n++){const u=((t*.6+n/5)%1),x=w[0]+20+n*4,y=w[1]-6+u*10;c.fillStyle='#c9d3d8';c.fillRect(x-3,y-3,6,4);if(n%2===0){c.strokeStyle='#d9483b';c.lineWidth=1.6;c.beginPath();c.moveTo(x-3,y-4);c.lineTo(x+3,y+2);c.moveTo(x+3,y-4);c.lineTo(x-3,y+2);c.stroke()}}
    if(t>.8)cineText(c,w[0],w[1]-60,ev.visible?$t`溫度異常 → 立即調整`:$t`不良品流出`,15,'#fff',ev.visible?'rgba(240,138,36,.96)':'rgba(217,72,59,.95)')}
  if((kind==='cloudDown'||kind==='phishing')&&CINE.tgt&&Math.sin(time*7)>-.3){const w=wpt(CINE.tgt[0],CINE.tgt[1]);cineText(c,w[0],w[1]-64,kind==='cloudDown'?$t`☁ 雲端中斷`:$t`✉ 可疑郵件`,16,'#fff','rgba(217,72,59,.95)')}
  if(kind==='driftSpike'&&CINE.tgt&&t>.6){const w=wpt(CINE.tgt[0],CINE.tgt[1]);cineText(c,w[0],w[1]-60,$t`讀數漂移 ↗`,15,'#fff','rgba(240,138,36,.96)')}
  if(kind==='ransomware'&&t>.8){
    for(const g of CINE.hitGw||[]){const w=wpt(g.i,g.j);if(Math.sin(time*8+g.id)>-.2)cineText(c,w[0],w[1]-50,$t`已加密`,14,'#fff','rgba(150,20,20,.96)')}
    for(const f of facsOf('fw')){const w=wpt(f.i,f.j);cineText(c,w[0],w[1]-56,$t`擋下`,14,'#fff','rgba(47,158,90,.95)')}}
  if(kind==='audit'&&CINE.tgt&&t>2){const w=wpt(CINE.tgt[0],CINE.tgt[1]+1),ok=ev.tone==='good';cineText(c,w[0],w[1]-56,ok?$t`✓ 數據可追溯`:$t`✕ 缺少紀錄`,16,'#fff',ok?'rgba(47,158,90,.95)':'rgba(217,72,59,.95)')}
}
// ---------- 繪製（螢幕座標）：閃光 ----------
function drawCineScreen(c){
  if(!CINE.on)return;
  if(CINE.flash>0){c.fillStyle=`rgba(235,242,255,${CINE.flash*.6})`;c.fillRect(0,0,W,H)}
  if(CINE.kind==='netdown'||(CINE.kind==='ransomware'&&(CINE.hitGw||[]).length)){const fade=Math.min(1,CINE.t*3)*Math.min(1,(CINE.dur-CINE.t)*3);c.fillStyle=`rgba(120,20,20,${.12*fade})`;c.fillRect(0,0,W,H)}
}
