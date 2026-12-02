// 智慧工廠 — 自動控制：受控體（水箱、烤箱、馬達、三槽串聯）、ON-OFF／P／PI／PID 控制器、趨勢圖、步階測試
'use strict';
const PID_DT=.05;
// ---------- 受控體 ----------
// 每個受控體：init(pv) 依穩態初始化、step(st,dt,u,dist,R) 推進、pv(st) 量測值、ueq(pv) 穩態操作量
const PLANTS={
  // 水箱液位：進水泵浦（操作量 → 流量，管路延遲 1.5 秒），出水靠重力 Qout=cv√h；干擾＝出水閥開大
  tank:{name:$t`水箱液位`,unit:'%',pvName:$t`液位`,mvName:$t`進水泵浦`,lo:0,hi:100,d:0,
    cv:1.41,kq:.2,delay:1.5,
    ueq(h){return clamp(this.cv*Math.sqrt(Math.max(0,h))/this.kq,0,100)},
    init(h){return {h,buf:Array(Math.round(this.delay/PID_DT)).fill(this.ueq(h)),pump:0}},
    step(s,dt,u,dist){s.buf.push(u);const ud=s.buf.shift();const cv=this.cv*(dist?1.45:1);
      s.h=clamp(s.h+(this.kq*ud-cv*Math.sqrt(Math.max(0,s.h)))*dt,0,100);s.pump+=ud*dt*.25;s.flow=ud},
    pv:s=>s.h},
  // 烤箱溫度：一階加無效時間（K=2.5 °C/%、τ=40 秒、無效時間 4 秒）；干擾＝打開爐門
  oven:{name:$t`烤箱溫度`,unit:'°C',pvName:$t`溫度`,mvName:$t`加熱器`,lo:0,hi:300,d:0,
    K:2.5,tau:40,amb:25,delay:4,
    ueq(T){return clamp((T-this.amb)/this.K,0,100)},
    init(T){return {T,buf:Array(Math.round(this.delay/PID_DT)).fill(this.ueq(T)),coil:this.ueq(T)}},
    step(s,dt,u,dist){s.buf.push(u);const ud=s.buf.shift();s.coil=lerp(s.coil,u,Math.min(1,dt*2));
      s.T+=((this.amb+this.K*ud-s.T)/this.tau-(dist?(s.T-this.amb)*.022:0))*dt},
    pv:s=>s.T},
  // 馬達轉速：電流迴路（τ=0.08 秒）＋機械慣量（τ=0.5 秒），K=30 rpm/%；轉速計有雜訊；干擾＝負載剎車
  motor:{name:$t`馬達轉速`,unit:'rpm',pvName:$t`轉速`,mvName:$t`驅動器`,lo:0,hi:3000,d:0,
    K:30,t1:.5,t2:.08,load:450,noise:14,
    ueq(w){return clamp(w/this.K,0,100)},
    init(w){const u=this.ueq(w);return {w,i:u,ang:0,n:0}},
    step(s,dt,u,dist,R){s.i+=(u-s.i)*dt/this.t2;s.w+=((this.K*s.i-(dist?this.load:0))-s.w)*dt/this.t1;if(s.w<0)s.w=0;s.ang+=s.w/60*6.283*dt*.05;
      s.n=(R()+R()+R()-1.5)*2*this.noise},
    pv:s=>s.w+s.n},
  // 三槽串聯：三個一階延遲（τ=6 秒），總增益 2；用來做 Ziegler–Nichols 臨界增益實驗
  tri:{name:$t`三槽串聯`,unit:'%',pvName:$t`第三槽液位`,mvName:$t`進水泵浦`,lo:0,hi:100,d:0,
    K:2,tau:6,
    ueq(y){return clamp(y/this.K,0,100)},
    init(y){return {x:[y,y,y]}},
    step(s,dt,u,dist){const inp=this.K*u-(dist?20:0);s.x[0]+=(inp-s.x[0])*dt/this.tau;s.x[1]+=(s.x[0]-s.x[1])*dt/this.tau;s.x[2]+=(s.x[1]-s.x[2])*dt/this.tau;for(let k=0;k<3;k++)s.x[k]=clamp(s.x[k],0,100)},
    pv:s=>s.x[2]},
};
// ---------- 控制器 ----------
const PID_MODES={man:$t`手動`,onoff:'ON-OFF',p:'P',pi:'PI',pid:'PID'};
const pidDefaults=()=>({mode:'man',mv:50,kp:1,ti:20,td:0,hyst:4,bias:50,aw:false});
function ctrlFresh(prm,u0){return {I:u0,mv:u0,relay:u0>50,df:0,prev:null,sw:0}}
// 一個控制週期：回傳操作量 MV（0～100 %）
function ctrlStep(C,prm,sv,pv,dt){
  const e=sv-pv;let u;
  if(prm.mode==='man')u=prm.mv;
  else if(prm.mode==='onoff'){const h=prm.hyst/2;let on=C.relay;if(e>h)on=true;else if(e<-h)on=false;if(on!==C.relay){C.relay=on;C.sw++}u=on?100:0}
  else if(prm.mode==='p')u=prm.bias+prm.kp*e;
  else{
    const P=prm.kp*e;let D=0;
    if(prm.mode==='pid'&&prm.td>0){const raw=C.prev==null?0:(pv-C.prev)/dt;const Tf=prm.td/10;C.df+=(raw-C.df)*dt/(Tf+dt);D=-prm.kp*prm.td*C.df}
    const inc=prm.kp*e*dt/Math.max(.1,prm.ti);C.I+=inc;
    u=P+C.I+D;
    if(prm.aw&&((u>100&&e>0)||(u<0&&e<0))){C.I-=inc;u=P+C.I+D}
  }
  C.prev=pv;C.mv=clamp(u,0,100);return C.mv;
}
// ---------- 模擬器（即時與步階測試共用） ----------
function simNew(L,prm,seed){
  const pl=PLANTS[L.plant],sc=L.scen,u0=pl.ueq(sc.pv0);
  return {t:0,pl,L,prm,st:pl.init(sc.pv0),C:ctrlFresh(prm,prm.mode==='man'?prm.mv:u0),sv:sc.sv0,dist:false,R:mulberry32(seed||7),hist:[],acc:0,pvLast:sc.pv0};
}
function simStep(M,dt){
  const pv=M.pl.pv(M.st);M.pvLast=pv;
  const u=ctrlStep(M.C,M.prm,M.sv,pv,dt);
  M.pl.step(M.st,dt,u,M.dist,M.R);M.t+=dt;M.acc+=dt;
  if(M.acc>=.25-1e-9){M.acc=0;M.hist.push({t:M.t,sv:M.sv,pv,mv:u,d:M.dist?1:0,sw:M.C.sw});if(M.hist.length>4000)M.hist.shift()}
}
// 依關卡情境跑一次完整的步階測試，回傳軌跡與指標
function runScenario(L,prm){
  const sc=L.scen,M=simNew(L,prm,11);
  if(prm.mode==='man'){} // 手動模式從穩態開始，操作量就是手動值
  while(M.t<sc.dur-1e-9){
    for(const s of sc.steps||[])if(Math.abs(M.t-s.t)<PID_DT/2)M.sv=s.sv;
    for(const d of sc.dist||[])if(Math.abs(M.t-d.t)<PID_DT/2)M.dist=d.on;
    simStep(M,PID_DT);
  }
  return {hist:M.hist,m:metrics(L,M.hist)};
}
// 指標：超越量、安定時間、穩態誤差、干擾後誤差、開關次數、操作量雜訊、振盪週期
function metrics(L,H){
  const sc=L.scen,st=(sc.steps||[])[0],band=sc.band,m={};
  const meanAbs=(a,b)=>{const xs=H.filter(h=>h.t>a&&h.t<=b);return xs.length?xs.reduce((s,h)=>s+Math.abs(h.sv-h.pv),0)/xs.length:0};
  if(st){
    const y0=sc.pv0,amp=st.sv-y0,end=sc.dist&&sc.dist.length?sc.dist[0].t:sc.dur;
    const seg=H.filter(h=>h.t>st.t&&h.t<=end);
    const peak=amp>=0?Math.max(...seg.map(h=>h.pv)):Math.min(...seg.map(h=>h.pv));
    m.os=Math.max(0,(peak-st.sv)/amp*100);
    let last=st.t;for(const h of seg)if(Math.abs(h.pv-st.sv)>band)last=h.t;
    m.ts=last>=end-.5?Infinity:last-st.t;
    m.sse=meanAbs(end-Math.min(8,(end-st.t)*.25),end);
  }
  if(sc.dist&&sc.dist.length){const d=sc.dist[0].t,segd=H.filter(h=>h.t>d);m.dmax=Math.max(...segd.map(h=>Math.abs(h.sv-h.pv)));m.dsse=meanAbs(sc.dur-Math.min(8,(sc.dur-d)*.25),sc.dur)}
  if(sc.win){const w=H.filter(h=>h.t>sc.win[0]&&h.t<=sc.win[1]);m.band=Math.max(...w.map(h=>Math.abs(h.pv-h.sv)));m.sw=(w.length?w[w.length-1].sw-w[0].sw:0)}
  const tail=H.filter(h=>h.t>sc.dur-Math.min(3,sc.dur*.12));if(tail.length>2){const mu=tail.reduce((s,h)=>s+h.mv,0)/tail.length;m.mvn=Math.sqrt(tail.reduce((s,h)=>s+(h.mv-mu)**2,0)/tail.length)}
  m.iae=H.reduce((s,h)=>s+Math.abs(h.sv-h.pv)*.25,0);
  m.tu=oscPeriod(H.filter(h=>h.t>sc.dur*.4));
  return m;
}
// 估計持續振盪的週期（上穿平均值的間隔）；振幅太小或衰減時回傳 null
function oscPeriod(H){
  if(H.length<20)return null;
  const mu=H.reduce((s,h)=>s+h.pv,0)/H.length,amp=Math.max(...H.map(h=>Math.abs(h.pv-mu)));
  if(amp<1.5)return null;
  const ups=[];for(let k=1;k<H.length;k++)if(H[k-1].pv<mu&&H[k].pv>=mu)ups.push(H[k].t);
  if(ups.length<3)return null;
  const T=[];for(let k=1;k<ups.length;k++)T.push(ups[k]-ups[k-1]);
  const half=H.length>>1,a1=Math.max(...H.slice(0,half).map(h=>Math.abs(h.pv-mu))),a2=Math.max(...H.slice(half).map(h=>Math.abs(h.pv-mu)));
  return {T:T.reduce((s,x)=>s+x,0)/T.length,grow:a2/Math.max(.01,a1)};
}
const SPEC_DEF={
  os:{name:$t`超越量`,unit:'%',fmt:v=>fmt(v,1)},
  ts:{name:$t`安定時間`,unit:$t`秒`,fmt:v=>isFinite(v)?fmt(v,1):'∞'},
  sse:{name:$t`穩態誤差`,unit:'u',fmt:v=>fmt(v,1)},
  dmax:{name:$t`干擾時最大誤差`,unit:'u',fmt:v=>fmt(v,1)},
  dsse:{name:$t`干擾後穩態誤差`,unit:'u',fmt:v=>fmt(v,1)},
  band:{name:$t`溫度偏差`,unit:'u',fmt:v=>fmt(v,1)},
  sw:{name:$t`繼電器動作次數`,unit:$t`次`,fmt:v=>fmt(v,0)},
  mvn:{name:$t`操作量抖動`,unit:'%',fmt:v=>fmt(v,1)},
};
function specRows(L,m){return L.specs.map(s=>{const v=m[s.k]??Infinity;return {s,v,ok:v<=s.max}})}
function judge(L,m){const rows=specRows(L,m),main=rows.filter(r=>!r.s.bonus),bonus=rows.filter(r=>r.s.bonus);
  const pass=main.every(r=>r.ok);return {rows,pass,stars:pass?(bonus.every(r=>r.ok)?3:2):0}}

// ---------- 即時模擬 ----------
let PIDS=null; // {M, speed, run}
function pidEnter(){
  S.pid=Object.assign(pidDefaults(),{mode:LV.modes[0]},LV.prm0||{},S.pid||{});
  if(!LV.modes.includes(S.pid.mode))S.pid.mode=LV.modes[0];
  PIDS={M:liveSim(),speed:LV.speed||1,run:true,test:null};
  pidPanel();
}
// 即時模擬從起始穩態開始，設定值直接用測試的目標值
function liveSim(){const M=simNew(LV,S.pid,3);const st=(LV.scen.steps||[])[0];if(st)M.sv=st.sv;return M}
function pidReset(){PIDS.M=liveSim();PIDS.test=null;PIDS.run=true;pidPanel()}
function pidUpdate(dt){
  if(!LV||LV.mode!=='pid'||!PIDS)return;
  const M=PIDS.M;M.prm=S.pid;
  if(PIDS.run&&!modalOpen){let n=Math.round(Math.min(.1,dt)*PIDS.speed/PID_DT);n=Math.max(1,n);for(let k=0;k<n;k++)simStep(M,PID_DT)}
  pidLive();
}
// ---------- 面板 ----------
const PRM_DEF={
  mv:{name:$t`手動操作量 MV`,min:0,max:100,step:1,unit:'%'},
  hyst:{name:$t`遲滯寬度`,min:0,max:40,step:1,unit:'u'},
  bias:{name:$t`偏壓（手動重置）`,min:0,max:100,step:1,unit:'%'},
  kp:{name:$t`比例增益 Kp`,min:0,max:20,step:.1,unit:''},
  ti:{name:$t`積分時間 Ti`,min:.5,max:200,step:.5,unit:$t`秒`},
  td:{name:$t`微分時間 Td`,min:0,max:20,step:.05,unit:$t`秒`},
};
// 關卡可以改參數範圍（例如馬達的增益很小）：LV.rng={kp:[最小,最大,間距]}
function prmDef(k){const d=PRM_DEF[k],r=(LV.rng||{})[k];return r?Object.assign({},d,{min:r[0],max:r[1],step:r[2]}):d}
const MODE_PRM={man:['mv'],onoff:['hyst'],p:['kp','bias'],pi:['kp','ti'],pid:['kp','ti','td']};
function unitOf(u,L){return u==='u'?PLANTS[(L||LV).plant].unit:u}
function pidPanel(){
  const el=$('#pidp');if(!el)return;
  if(LV.mode!=='pid'){el.hidden=true;return}
  el.hidden=false;const p=S.pid,pl=PLANTS[LV.plant];
  const sl=k=>{const d=prmDef(k),v=p[k];return `<label class="pid-sl"><span>${d.name}</span><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}" data-k="${k}"><input type="number" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}" data-n="${k}"><small>${unitOf(d.unit)}</small></label>`};
  el.innerHTML=`<div class="plc-head"><div><b>${LV.name}</b><span>${pl.name}・${$t`設定值 SV`} ${fmt(PIDS.M.sv,0)} ${pl.unit}</span></div>
      <button class="btn sm" id="pidIO">${$t`說明`}</button></div>
    <div class="pid-live"><div><span>SV</span><b id="pvSV">—</b></div><div class="pv"><span>PV</span><b id="pvPV">—</b></div><div class="mv"><span>MV</span><b id="pvMV">—</b></div><div><span>${$t`時間`}</span><b id="pvT">—</b></div></div>
    <canvas id="trend" class="trend"></canvas>
    <div class="pid-ctl">
      <div class="seg" role="group" aria-label="${$t`控制模式`}">${LV.modes.map(k=>`<button data-mode="${k}" aria-pressed="${p.mode===k}">${PID_MODES[k]}</button>`).join('')}</div>
      ${MODE_PRM[p.mode].map(sl).join('')}
      ${(p.mode==='pi'||p.mode==='pid')&&LV.aw?`<label class="pid-ck"><input type="checkbox" id="pidAw" ${p.aw?'checked':''}> ${$t`積分防飽和（MV 到 0 或 100 % 時暫停積分）`}</label>`:''}
      <div class="pid-row"><label class="pid-sv">${$t`設定值 SV`}<input type="number" id="pidSv" value="${fmt(PIDS.M.sv,0).replace(/,/g,'')}" min="${pl.lo}" max="${pl.hi}"><small>${pl.unit}</small></label>
        <button class="btn sm ${PIDS.M.dist?'warn':''}" id="pidDist">${PIDS.M.dist?$t`移除干擾`:LV.distName}</button></div>
      <div class="pid-row"><div class="seg sm">${[1,4,10].map(k=>`<button data-sp="${k}" aria-pressed="${PIDS.speed===k}">×${k}</button>`).join('')}</div>
        <button class="btn sm" id="pidPause">${PIDS.run?$t`暫停`:$t`繼續`}</button><button class="btn sm" id="pidRst">${$t`重設`}</button><button class="btn sm pri" id="pidTest">${$t`步階測試`}</button></div>
    </div>
    <div class="plc-res" id="pidRes"></div>`;
  for(const b of el.querySelectorAll('[data-mode]'))b.onclick=()=>{const was=p.mode;p.mode=b.dataset.mode;const C=PIDS.M.C;C.I=C.mv;C.relay=C.mv>50;if(p.mode==='man')p.mv=Math.round(C.mv);if(was!==p.mode)sfx('toggle');save();pidPanel()};
  const setK=(k,v)=>{const d=prmDef(k);p[k]=clamp(+v||0,d.min,d.max);for(const x of el.querySelectorAll(`[data-k="${k}"],[data-n="${k}"]`))if(document.activeElement!==x)x.value=p[k];save()};
  for(const r of el.querySelectorAll('[data-k]'))r.oninput=()=>setK(r.dataset.k,r.value);
  for(const r of el.querySelectorAll('[data-n]'))r.onchange=()=>setK(r.dataset.n,r.value);
  const aw=$('#pidAw');if(aw)aw.onchange=()=>{p.aw=aw.checked;save()};
  $('#pidSv').onchange=e=>{PIDS.M.sv=clamp(+e.target.value||0,pl.lo,pl.hi);sfx('tick');pidPanel()};
  $('#pidDist').onclick=()=>{PIDS.M.dist=!PIDS.M.dist;sfx(PIDS.M.dist?'alarm':'toggle');pidPanel()};
  for(const b of el.querySelectorAll('[data-sp]'))b.onclick=()=>{PIDS.speed=+b.dataset.sp;pidPanel()};
  $('#pidPause').onclick=()=>{PIDS.run=!PIDS.run;pidPanel()};
  $('#pidRst').onclick=pidReset;
  $('#pidTest').onclick=pidTestUI;
  $('#pidIO').onclick=()=>showBrief(false);
  if(PIDS.test)pidResHTML();
  pidLive(true);
}
function pidLive(force){
  const el=$('#pidp');if(!el||el.hidden)return;const M=PIDS.M,pl=PLANTS[LV.plant],d=pl.unit==='rpm'?0:1;
  const set=(id,v)=>{const x=$(id);if(x)x.textContent=v};
  set('#pvSV',fmt(M.sv,d));set('#pvPV',fmt(M.pvLast,d));set('#pvMV',fmt(M.C.mv,0)+'%');set('#pvT',fmt(M.t,0)+'s');
  drawTrend($('#trend'),PIDS.test?PIDS.test.hist:M.hist,PIDS.test?LV.scen.dur:LV.win||60,!!PIDS.test);
}
function drawTrend(cv,H,win,full){
  if(!cv)return;const r=cv.getBoundingClientRect();if(!r.width)return;const dpr=Math.min(2,window.devicePixelRatio||1);
  if(cv.width!==Math.round(r.width*dpr)){cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr)}
  const c=cv.getContext('2d'),w=r.width,h=r.height,pl=PLANTS[LV.plant];c.setTransform(dpr,0,0,dpr,0,0);
  c.fillStyle='#0f1d24';c.fillRect(0,0,w,h);
  const lo=LV.ylim?LV.ylim[0]:pl.lo,hi=LV.ylim?LV.ylim[1]:pl.hi,L=30,R=26,T=8,B=16;
  const t1=full?win:Math.max(win,H.length?H[H.length-1].t:0),t0=t1-win;
  const X=t=>L+(t-t0)/win*(w-L-R),Y=v=>T+(1-(v-lo)/(hi-lo))*(h-T-B),YM=v=>T+(1-v/100)*(h-T-B);
  c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=1;c.font='10px "Barlow Condensed",sans-serif';c.fillStyle='rgba(255,255,255,.55)';
  for(let k=0;k<=4;k++){const v=lo+(hi-lo)*k/4,y=Y(v);c.beginPath();c.moveTo(L,y);c.lineTo(w-R,y);c.stroke();c.textAlign='right';c.fillText(fmt(v,0).replace(/,/g,''),L-4,y+3);c.textAlign='left';c.fillStyle='rgba(255,176,59,.6)';c.fillText(k*25+'%',w-R+3,y+3);c.fillStyle='rgba(255,255,255,.55)'}
  const step=win>150?60:win>60?20:win>20?5:1;c.textAlign='center';for(let t=Math.ceil(t0/step)*step;t<=t1;t+=step)if(t>=0)c.fillText(t+'s',X(t),h-4);
  const vis=H.filter(p=>p.t>=t0);
  // 干擾區間
  c.fillStyle='rgba(217,72,59,.16)';for(let k=0;k<vis.length;k++)if(vis[k].d){const x=X(vis[k].t);c.fillRect(x-1,T,(w-L-R)/win*.25+1.5,h-T-B)}
  const line=(f,col,lw,dash)=>{c.strokeStyle=col;c.lineWidth=lw;c.setLineDash(dash||[]);c.beginPath();vis.forEach((p,k)=>{const x=X(p.t),y=f(p);k?c.lineTo(x,y):c.moveTo(x,y)});c.stroke();c.setLineDash([])};
  if(LV.scen.band&&full){const st=(LV.scen.steps||[])[0];if(st){c.fillStyle='rgba(60,207,110,.12)';c.fillRect(X(st.t),Y(st.sv+LV.scen.band),w-R-X(st.t),Y(st.sv-LV.scen.band)-Y(st.sv+LV.scen.band))}}
  line(p=>YM(p.mv),'rgba(255,176,59,.85)',1.2);
  line(p=>Y(p.sv),'#9fb3bd',1.2,[5,4]);
  line(p=>Y(p.pv),'#4fd1ff',2);
  c.textAlign='left';c.font='600 11px "Barlow Condensed","Noto Sans TC",sans-serif';
  [['SV','#9fb3bd'],['PV','#4fd1ff'],['MV','#ffb03b']].forEach(([n,col],k)=>{c.fillStyle=col;c.fillText(n,L+6+k*30,T+11)});
}
function pidTestUI(){
  const L=LV,p=S.pid,res=runScenario(L,p),j=judge(L,res.m);
  PIDS.test={hist:res.hist,m:res.m,j,sat:p.mode==='p'&&res.hist.some(h=>h.t>L.scen.dur*.4&&(h.mv<=0||h.mv>=100))};PIDS.run=false;
  pidPanel();
  sfx(j.pass?'win':'error');
  if(j.pass){const prev=S.result;if(!prev||j.stars>prev.stars)S.result={stars:j.stars,grade:j.stars===3?'S':'A',prm:Object.assign({},p)};recordResult();save();
    const id=LV.id;setTimeout(()=>LV.id===id&&!modalOpen&&showModeResult(j.stars,j.stars===3?$t`所有規格都達到了，連加分規格也過關！`:$t`主要規格都達到了！再調整看看，達成加分規格就能拿到三顆星。`),700)}
}
function pidResHTML(){
  const T=PIDS.test,u=PLANTS[LV.plant].unit;
  $('#pidRes').innerHTML=`<div class="tests"><div class="pid-th"><b>${$t`步階測試結果`}</b><button class="btn sm" id="pidBack">${$t`回到即時畫面`}</button></div>${T.j.rows.map(r=>`<div class="${r.ok?'ok':'ng'}"><b>${r.ok?'✓':'✗'} ${SPEC_DEF[r.s.k].name}${r.s.bonus?$t`（加分）`:''}</b><span>${SPEC_DEF[r.s.k].fmt(r.v)} ${unitOf(SPEC_DEF[r.s.k].unit)}・${$t`規格 ≤ ${r.s.max} ${unitOf(SPEC_DEF[r.s.k].unit)}`}</span></div>`).join('')}
    ${LV.showTu&&T.m.tu?`<div class="info"><b>${$t`振盪週期 Tu ≈ ${fmt(T.m.tu.T,1)} 秒`}</b><span>${T.sat||T.m.tu.grow>1.15?$t`振幅越來越大（或 MV 已經頂到 0／100 %）：Kp 超過臨界增益了`:T.m.tu.grow<.85?$t`振幅在衰減：Kp 還沒到臨界增益`:$t`振幅大致持平：這就是臨界增益 Ku！`}</span></div>`:''}</div>`;
  $('#pidBack').onclick=()=>{PIDS.test=null;PIDS.run=true;pidPanel()};
}

// ---------- 2.5D 受控體繪製 ----------
function drawPlant(c){
  if(LV.mode!=='pid'||!PIDS)return;
  const M=PIDS.M,s=M.st,o=RIG_ORIGIN(),base=iso(o[0],o[1],1);
  c.save();c.translate(base[0],base[1]);OUTLINE=CART()?.6:0;
  box(c,3.5,1.5,7,3,6,0,'#c9d3d8','#dfe6e8','#b4bec2');
  const u=M.C.mv,kind=LV.plant;
  const water=(x,y,w,d,H,f,z)=>{box(c,x,y,w,d,H*f,z,'rgba(79,170,230,.9)','rgba(60,140,205,.85)','rgba(45,115,180,.85)')};
  const glass=(x,y,w,d,H,z)=>{c.save();c.globalAlpha=.32;box(c,x,y,w,d,H,z,'#dff3ff','#bfe3f5','#a8d3ea');c.restore();
    const p=[P3(x-w/2,y+d/2,z+H),P3(x+w/2,y+d/2,z+H),P3(x+w/2,y-d/2,z+H)];c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=1;c.beginPath();c.moveTo(...p[0]);c.lineTo(...p[1]);c.lineTo(...p[2]);c.stroke()};
  const pump=(x,y,on,ang)=>{box(c,x,y,.55,.45,12,6,'#3d6fa8','#5585c4','#2f5a8c');const p=P3(x+.3,y,12);c.fillStyle=on>2?'#7fe3a8':'#8a99a0';c.beginPath();c.arc(p[0],p[1],3,0,6.283);c.fill();
    c.strokeStyle='#fff';c.lineWidth=1;c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(p[0]+Math.cos(ang)*3,p[1]+Math.sin(ang)*3);c.stroke()};
  const pipe=(pts,col)=>{c.strokeStyle=col||'#8e9aa0';c.lineWidth=3;c.lineCap='round';c.beginPath();pts.forEach((q,k)=>{const p=P3(q[0],q[1],q[2]);k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])});c.stroke()};
  if(kind==='tank'){
    const H=70,f=s.h/100;
    pump(1.2,2.2,s.flow||u,s.pump);pipe([[1.2,2.2,16],[1.2,1.4,16],[2.6,1.4,16],[2.6,1.4,H+16]]);pipe([[2.6,1.4,H+16],[3.1,1.4,H+16]]);
    if((s.flow||0)>1){const p=P3(3.15,1.4,H+14),q=P3(3.15,1.4,6+H*f);c.strokeStyle='rgba(120,200,255,.8)';c.lineWidth=1+s.flow/40;c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke()}
    water(3.6,1.4,1.6,1.6,H,f,6);glass(3.6,1.4,1.6,1.6,H,6);
    pipe([[4.4,1.6,10],[5.6,1.6,10]],M.dist?'#d9483b':'#8e9aa0');const vp=P3(5,1.6,14);c.fillStyle=M.dist?'#d9483b':'#59646a';c.fillRect(vp[0]-4,vp[1]-4,8,6);
    const lt=P3(3.6,.55,H+14);rigLabel(c,lt[0],lt[1],`LT ${fmt(s.h,1)} %`,'rgba(47,138,190,.92)');
  }else if(kind==='tri'){
    const H=46;pump(.6,2.2,u,M.t*u*.05);pipe([[.6,2.2,16],[.6,1.4,16],[1.4,1.4,H+12]]);
    s.x.forEach((v,k)=>{const x=1.9+k*1.45,f=v/100;water(x,1.4,1.1,1.1,H,f,6+k*0);glass(x,1.4,1.1,1.1,H,6);if(k<2)pipe([[x+.55,1.4,10],[x+1,1.4,10]]);
      const p=P3(x,.75,H+12);rigLabel(c,p[0],p[1],(k===2?'LT ':'')+fmt(v,0)+'%',k===2?'rgba(47,138,190,.92)':null)});
  }else if(kind==='oven'){
    const T=s.T,g=clamp((T-25)/250,0,1),coil=clamp(s.coil/100,0,1);
    box(c,3.4,1.5,2.4,1.7,46,6,'#59646a','#6d787e','#4a5358');
    const glow=`rgba(${Math.round(255)},${Math.round(120+80*(1-g))},${Math.round(60*(1-g))},${.25+g*.6})`;
    const fx=3.4,fy=1.5+.86;const q=[P3(fx-.9,fy,44),P3(fx+.9,fy,44),P3(fx+.9,fy,14),P3(fx-.9,fy,14)];
    if(M.dist){poly(c,[P3(fx-.9,fy,44),P3(fx-.9,fy+1.2,44),P3(fx-.9,fy+1.2,14),P3(fx-.9,fy,14)],'#3a4248')}
    poly(c,q,'#1b2328');c.save();c.globalAlpha=1;poly(c,q,glow);c.restore();
    for(let k=0;k<3;k++){const a=P3(fx-.7,fy,20+k*7),b=P3(fx+.7,fy,20+k*7);c.strokeStyle=`rgba(255,${90+60*(1-coil)},40,${.25+coil*.75})`;c.lineWidth=2;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
    if(!M.dist)poly(c,q,'rgba(200,230,255,.12)');
    if(M.dist&&Math.sin(time*6)>0){const p=P3(fx,fy+.6,56);rigLabel(c,p[0],p[1],$t`爐門打開`,'rgba(217,72,59,.92)')}
    const tt=P3(3.4,1.5,62);rigLabel(c,tt[0],tt[1],`TT ${fmt(T,1)} °C`,'rgba(217,96,59,.92)');
    box(c,1.2,2.2,.6,.4,20,6,'#e4eaed','#f4f7f8','#c9d3d8');const sp=P3(1.2,2.42,20);lampGlow(c,sp[0],sp[1],'#ff6a3a',u>50,3);rigLabel(c,sp[0],sp[1]-12,'SSR '+fmt(u,0)+'%');
  }else if(kind==='motor'){
    const w=s.w,ang=s.ang;
    box(c,2.4,1.5,1.4,.9,10,6,'#3d6fa8','#5585c4','#2f5a8c');box(c,2.4,1.5,1.2,1,18,16,'#4f84c0','#5d94d4','#3d6fa8');
    pipe([[3.1,1.5,25],[4.2,1.5,25]],'#c9d3d8');
    const h=P3(4.5,1.5,25);c.fillStyle='#8e9aa0';c.beginPath();c.ellipse(h[0],h[1],13,16,0,0,6.283);c.fill();c.strokeStyle=OL;c.lineWidth=.8;c.stroke();
    c.strokeStyle='#2b3a44';c.lineWidth=2.2;for(let k=0;k<4;k++){const t=ang+k*1.571;c.beginPath();c.moveTo(h[0],h[1]);c.lineTo(h[0]+Math.cos(t)*11,h[1]+Math.sin(t)*14);c.stroke()}
    if(w>200){c.save();c.globalAlpha=Math.min(.5,w/4000);c.fillStyle='#c9d3d8';c.beginPath();c.ellipse(h[0],h[1],12,15,0,0,6.283);c.fill();c.restore()}
    if(M.dist){box(c,4.9,1.5,.4,.6,24,14,'#d9483b','#e85b4e','#a8362c');if(Math.sin(time*9)>0){for(let k=0;k<3;k++){const sp=P3(4.6,1.2,26+k*4);c.fillStyle='#ffd27a';c.fillRect(sp[0]+VR()*6,sp[1]+VR()*6,2,2)}}}
    const t=P3(2.4,1.5,48);rigLabel(c,t[0],t[1],`${fmt(M.pvLast,0)} rpm`,'rgba(47,138,190,.92)');
  }
  // 控制器
  box(c,6.3,2.55,.9,.3,30,6,'#2b3a44','#33454f','#24323a');
  const d1=P3(6.3,2.71,30),pl=PLANTS[kind],dd=pl.unit==='rpm'?0:1;
  rigLabel(c,d1[0],d1[1]-2,`PV ${fmt(M.pvLast,dd)}`,'rgba(20,40,30,.95)');rigLabel(c,d1[0],d1[1]+14,`SV ${fmt(M.sv,dd)}`,'rgba(60,40,10,.95)');
  const tl=P3(6.3,2.55,54);rigLabel(c,tl[0],tl[1],`${PID_MODES[S.pid.mode]}・MV ${fmt(u,0)}%`,'rgba(255,176,59,.95)');
  OUTLINE=0;c.restore();
}
