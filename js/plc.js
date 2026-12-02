// 智慧工廠 — 順序控制：PLC 階梯圖（FX 系列位址：X 輸入、Y 輸出、M 輔助繼電器、T 計時器 100 ms、C 計數器）
'use strict';
const LD_COLS=6, SCAN=.05;
let PLC={X:{},Y:{},M:{},T:{},C:{},Tacc:{},Cacc:{},pw:{},prev:{},ui:{},run:false,acc:0,mon:null};
const plcFresh=()=>({X:{},Y:{},M:{},T:{},C:{},Tacc:{},Cacc:{},pw:{},prev:{},ui:{},run:false,acc:0,mon:null});
const ldRow=()=>({c:Array(LD_COLS).fill(null),o:null,l:Array(LD_COLS).fill(false)});
const newProg=()=>({rows:[ldRow(),ldRow(),ldRow()]});
const devOf=a=>a?a[0]:'';
function bitOf(P,a){if(!a)return false;const d=devOf(a);return !!(P[d]&&P[d][a])}
// 一個掃描週期：由上而下逐「迴路群組」計算（以垂直連線相連的列算同一個群組）
function plcScan(P,prog,dt){
  const rows=prog.rows,mon=[];
  const snap={};for(const d of'XYMTC')for(const k in P[d])snap[k]=P[d][k];
  const was=a=>!!P.prev[a];
  let r=0;
  while(r<rows.length){
    let e=r;while(e<rows.length-1&&rows[e].l.some(Boolean))e++;
    let pw=[];for(let k=r;k<=e;k++)pw.push(true);
    const cellPw=[];for(let k=r;k<=e;k++)cellPw.push([]);
    for(let c=0;c<LD_COLS;c++){
      const out=pw.map((p,i)=>{const row=rows[r+i],el=row.c[c];let ok;
        if(!el){const last=lastEl(row);ok=!!row.o&&c>last}else if(el.k==='h')ok=true;
        else if(el.k==='no')ok=bitOf(P,el.a);else if(el.k==='nc')ok=!bitOf(P,el.a);else if(el.k==='p')ok=bitOf(P,el.a)&&!was(el.a);else ok=false;
        return p&&ok});
      let ch=true;while(ch){ch=false;for(let i=0;i<e-r;i++)if(rows[r+i].l[c]&&out[i]!==out[i+1]&&(out[i]||out[i+1])){out[i]=out[i+1]=true;ch=true}}
      out.forEach((v,i)=>cellPw[i][c]=v);pw=out;
    }
    for(let i=r;i<=e;i++){plcExec(P,rows[i].o,pw[i-r],i,dt);mon[i]={cells:cellPw[i-r],coil:pw[i-r]}}
    r=e+1;
  }
  P.prev=snap;P.mon=mon;
}
function lastEl(row){let k=-1;row.c.forEach((x,i)=>{if(x)k=i});return k}
function plcExec(P,o,on,ri,dt){
  if(!o||!o.a)return;const d=devOf(o.a);
  if(o.k==='out'){P[d][o.a]=on}
  else if(o.k==='set'){if(on)P[d][o.a]=true}
  else if(o.k==='rst'){if(on){P[d][o.a]=false;if(d==='T')P.Tacc[o.a]=0;if(d==='C')P.Cacc[o.a]=0}}
  else if(o.k==='tmr'){if(on){P.Tacc[o.a]=(P.Tacc[o.a]||0)+dt*10;P.T[o.a]=P.Tacc[o.a]>=o.pv-1e-6}else{P.Tacc[o.a]=0;P.T[o.a]=false}}
  else if(o.k==='cnt'){const key='c'+ri;if(on&&!P.pw[key]){P.Cacc[o.a]=(P.Cacc[o.a]||0)+1}P.pw[key]=on;P.C[o.a]=(P.Cacc[o.a]||0)>=o.pv}
}
// 一個模擬步：輸入（按鈕＋感測器）→ 掃描 → 設備動作
function plcStep(P,prog,dt){
  for(const k in P.ui)P.X[k]=P.ui[k];
  if(!RIG.init){RIG.init=true;rigTick(0,P.X,P.Y)} // 第一次掃描前先讀感測器（極限開關的初始狀態）
  if(P.run)plcScan(P,prog,dt);else{for(const k in P.Y)P.Y[k]=false}
  rigTick(dt,P.X,P.Y);
}
function plcUpdate(dt){
  if(!LV||LV.mode!=='plc'||!RIG)return;
  PLC.acc+=Math.min(.1,dt);
  while(PLC.acc>=SCAN){PLC.acc-=SCAN;plcStep(PLC,S.prog,SCAN)}
  if(RIG.fault&&PLC.run){PLC.run=false;sfx('error');toast(RIG.fault,'bad');plcPanel()}
  plcMonitor();
}
// ---------- 自動測試 ----------
function plcRunTests(prog){
  const out=[],keep=RIG;
  for(const T of LV.tests||[]){
    const P=plcFresh();P.run=true;rigReset();let ok=true,msg='',t=0;
    const step=sec=>{const n=Math.round(sec/SCAN);for(let k=0;k<n;k++){plcStep(P,prog,SCAN);t+=SCAN;if(RIG.fault){ok=false;msg=RIG.fault;return false}if(T.watch){const w=T.watch(P);if(w){ok=false;msg=w;return false}}}return true};
    const bit=a=>!!(P.X[a]||P.Y[a]||P.M[a]||P.T[a]||P.C[a]);
    for(const s of T.steps){
      if(!ok)break;
      if(s.set!==undefined){P.ui[s.set]=!!s.v;continue}
      if(s.queue){RIG.queue=s.queue.slice();RIG.fixed=true;continue}
      if(s.press){P.ui[s.press]=true;if(!step(s.hold||.3))break;P.ui[s.press]=false;continue}
      if(s.wait){if(!step(s.wait))break;continue}
      if(s.expect){if(bit(s.expect)!==!!s.v){ok=false;msg=s.msg}continue}
      if(s.hold){const n=Math.round(s.t/SCAN);for(let k=0;k<n&&ok;k++){if(!step(SCAN))break;if(bit(s.hold)!==!!s.v){ok=false;msg=s.msg}}continue}
      if(s.until){let found=false;const n=Math.round(s.max/SCAN);for(let k=0;k<n;k++){if(!step(SCAN))break;if(bit(s.until)===!!s.v){found=true;break}}if(ok&&!found){ok=false;msg=s.msg}continue}
      if(s.untilStat){let found=false;const n=Math.round(s.max/SCAN);for(let k=0;k<n;k++){if(!step(SCAN))break;if(statOf(s.untilStat)>=s.v){found=true;break}}if(ok&&!found){ok=false;msg=s.msg}continue}
      if(s.stat){if(statOf(s.stat)!==s.v){ok=false;msg=`${s.msg}（${statOf(s.stat)}）`}continue}
    }
    out.push({name:T.name,ok,msg});
  }
  RIG=keep;return out;
}
const statOf=k=>k.startsWith('edge:')?(RIG.stats.edges[k.slice(5)]||0):k==='resolved'?RIG.stats.end+RIG.stats.push:RIG.stats[k];
const rungCount=prog=>{let n=0;for(let r=0;r<prog.rows.length;r++){const row=prog.rows[r];if(row.o||row.c.some(Boolean))n++}return n};

// ---------- 編輯器與操作面板 ----------
const IOK={X:$t`輸入`,Y:$t`輸出`,M:$t`輔助繼電器`,T:$t`計時器（100 ms）`,C:$t`計數器`};
function ioName(a){const io=(LV.io||{})[a];return io||''}
function addrList(kinds){
  const io=LV.io||{},out=[];
  for(const d of kinds){if(d==='X'||d==='Y'){for(const a of Object.keys(io))if(a[0]===d)out.push(a)}else for(let k=0;k<(d==='M'?8:4);k++)out.push(d+k)}
  return out;
}
const EL_SYM={no:'┤ ├',nc:'┤/├',p:'┤↑├',h:'───'};
function elHTML(el,on,coil){
  if(!el)return '';
  if(coil){const lbl={out:'( )',set:'(S)',rst:'(R)',tmr:'TMR',cnt:'CNT'}[el.k];return `<b>${lbl}</b><span>${el.a||'?'}${el.pv?` K${el.pv}`:''}</span><i>${ioName(el.a)}</i>`}
  if(el.k==='h')return '<b class="wire"></b>';
  return `<b>${EL_SYM[el.k]}</b><span>${el.a||'?'}</span><i>${ioName(el.a)}</i>`;
}
let PLC_PICK=null;
function plcPanel(){
  const el=$('#plc');if(!el)return;
  if(LV.mode!=='plc'){el.hidden=true;return}
  el.hidden=false;
  const pn=LV.rig.panel||{},prog=S.prog,rc=rungCount(prog);
  const inputs=[...(pn.pb||[]).map(x=>({...x,t:'pb'})),...(pn.sw||[]).map(x=>({...x,t:'sw'}))];
  el.innerHTML=`<div class="plc-head"><div><b>${LV.name}</b><span>${$t`階梯圖 ${rc} 列・參考 ${LV.par} 列`}</span></div>
      <button class="btn sm ${PLC.run?'run':''}" id="plcRun">${PLC.run?$t`■ 停止`:$t`▶ 執行`}</button><button class="btn sm pri" id="plcTest">${$t`自動測試`}</button><button class="btn sm" id="plcIO">${$t`說明`}</button></div>
    <div class="plc-in">${inputs.map(it=>`<button class="plc-btn ${it.t}" data-in="${it.a}" data-t="${it.t}" aria-pressed="${!!PLC.ui[it.a]}"><b>${it.a}</b><span>${it.label}</span></button>`).join('')}
      ${(pn.lamps||[]).map(l=>`<span class="plc-lamp" data-lamp="${l.a}" style="--c:${l.col}"><i></i>${l.a} ${l.label}</span>`).join('')}</div>
    <div class="ld" id="ld">${prog.rows.map((row,r)=>`<div class="ld-row" data-r="${r}"><span class="ld-no">${r}</span><div class="ld-rail"></div>
        ${row.c.map((x,c)=>`<button class="ld-cell ${x?'f':''}" data-r="${r}" data-c="${c}">${elHTML(x)}</button>`).join('')}
        <button class="ld-coil ${row.o?'f':''}" data-r="${r}" data-c="o">${elHTML(row.o,false,true)}</button><div class="ld-rail r"></div>
        <span class="ld-act"><button data-add="${r}" title="${$t`在下方插入一列`}">＋</button><button data-del="${r}" title="${$t`刪除這一列`}">－</button></span></div>
      <div class="ld-links">${row.l.map((v,b)=>`<button class="ld-lk ${v?'on':''}" data-r="${r}" data-b="${b}" title="${$t`並聯連線`}"></button>`).join('')}</div>`).join('')}
      <button class="btn sm" id="ldAdd">${$t`＋ 新增一列`}</button></div>
    <div class="plc-res" id="plcRes"></div>
    <div class="plc-pick" id="plcPick" hidden></div>`;
  for(const b of el.querySelectorAll('[data-in]')){const a=b.dataset.in;
    if(b.dataset.t==='pb'){const on=v=>{PLC.ui[a]=v;b.setAttribute('aria-pressed',String(v))};b.onpointerdown=e=>{e.preventDefault();on(true)};b.onpointerup=b.onpointerleave=b.onpointercancel=()=>on(false)}
    else b.onclick=()=>{PLC.ui[a]=!PLC.ui[a];b.setAttribute('aria-pressed',String(PLC.ui[a]))}}
  $('#plcRun').onclick=()=>{PLC.run=!PLC.run;if(PLC.run){const ui=PLC.ui;Object.assign(PLC,plcFresh(),{ui,run:true});RIG.fault=null}sfx('toggle');plcPanel()};
  $('#plcTest').onclick=plcTestUI;
  $('#plcIO').onclick=()=>showBrief(false);
  for(const b of el.querySelectorAll('.ld-cell,.ld-coil'))b.onclick=()=>plcPick(+b.dataset.r,b.dataset.c);
  for(const b of el.querySelectorAll('.ld-lk'))b.onclick=()=>{const row=prog.rows[+b.dataset.r];if(+b.dataset.r>=prog.rows.length-1){toast($t`最後一列下面沒有可以連接的列`,'bad');return}row.l[+b.dataset.b]=!row.l[+b.dataset.b];sfx('tick');save();plcPanel()};
  for(const b of el.querySelectorAll('[data-add]'))b.onclick=()=>{prog.rows.splice(+b.dataset.add+1,0,ldRow());save();plcPanel()};
  for(const b of el.querySelectorAll('[data-del]'))b.onclick=()=>{if(prog.rows.length<=1)return;prog.rows.splice(+b.dataset.del,1);if(prog.rows.length)prog.rows[prog.rows.length-1].l.fill(false);save();plcPanel()};
  $('#ldAdd').onclick=()=>{prog.rows.push(ldRow());save();plcPanel()};
  plcMonitor();
}
// 線上監視：通電的格子、輸出線圈、輸入按鈕、指示燈
function plcMonitor(){
  const el=$('#plc');if(!el||el.hidden)return;
  const mon=PLC.run?PLC.mon:null;
  for(const b of el.querySelectorAll('.ld-cell')){const r=+b.dataset.r,c=+b.dataset.c,m=mon&&mon[r];b.classList.toggle('pw',!!(m&&m.cells[c]));
    const x=S.prog.rows[r]&&S.prog.rows[r].c[c];b.classList.toggle('st',!!(PLC.run&&x&&x.a&&bitOf(PLC,x.a)))}
  for(const b of el.querySelectorAll('.ld-coil')){const r=+b.dataset.r,m=mon&&mon[r];b.classList.toggle('pw',!!(m&&m.coil))}
  for(const l of el.querySelectorAll('[data-lamp]'))l.classList.toggle('on',!!PLC.Y[l.dataset.lamp]);
}
function plcPick(r,c){
  const box=$('#plcPick'),coil=c==='o',row=S.prog.rows[r],cur=coil?row.o:row.c[+c];
  PLC_PICK={r,c,k:cur?cur.k:(coil?'out':'no'),a:cur?cur.a:'',pv:cur&&cur.pv?cur.pv:(coil?30:0)};
  const draw=()=>{const P=PLC_PICK,kinds=coil?['out','set','rst','tmr','cnt']:['no','nc','p','h'];
    const names={no:$t`常開 ┤ ├`,nc:$t`常閉 ┤/├`,p:$t`上升沿 ┤↑├`,h:$t`導線 ───`,out:$t`輸出 ( )`,set:$t`設定 (S)`,rst:$t`復歸 (R)`,tmr:$t`計時器 TMR`,cnt:$t`計數器 CNT`};
    const dev=P.k==='tmr'?['T']:P.k==='cnt'?['C']:coil?(P.k==='rst'?['Y','M','T','C']:['Y','M']):['X','Y','M','T','C'];
    box.innerHTML=`<div class="pk-head"><b>${coil?$t`第 ${r} 列・輸出指令`:$t`第 ${r} 列・第 ${+c+1} 格`}</b><button class="xbtn" id="pkX">${ic('i-x')}</button></div>
      <div class="pk-k">${kinds.map(k=>`<button data-k="${k}" aria-pressed="${P.k===k}">${names[k]}</button>`).join('')}</div>
      ${P.k==='h'?'':`<div class="pk-a">${dev.map(d=>`<div class="pk-g"><span>${IOK[d]}</span>${addrList([d]).map(a=>`<button data-a="${a}" aria-pressed="${P.a===a}"><b>${a}</b>${ioName(a)?`<i>${ioName(a)}</i>`:''}</button>`).join('')}</div>`).join('')}</div>`}
      ${P.k==='tmr'||P.k==='cnt'?`<label class="pk-pv">${P.k==='tmr'?$t`設定值 K（×0.1 秒）`:$t`設定值 K（次）`}<input type="number" id="pkPv" min="1" max="9999" value="${P.pv}">${P.k==='tmr'?`<small>＝ ${fmt(P.pv/10,1)} ${$t`秒`}</small>`:''}</label>`:''}
      <div class="mfoot"><button class="btn sm danger" id="pkDel">${$t`清除`}</button><button class="btn sm pri" id="pkOk">${$t`確定`}</button></div>`;
    for(const b of box.querySelectorAll('[data-k]'))b.onclick=()=>{P.k=b.dataset.k;if(P.k==='tmr'&&!/^T/.test(P.a))P.a='';if(P.k==='cnt'&&!/^C/.test(P.a))P.a='';if(P.k==='tmr'&&!P.pv)P.pv=30;if(P.k==='cnt'&&(!P.pv||P.pv>99))P.pv=5;draw()};
    for(const b of box.querySelectorAll('[data-a]'))b.onclick=()=>{P.a=b.dataset.a;draw()};
    const pv=$('#pkPv');if(pv)pv.oninput=()=>{P.pv=Math.max(1,Math.min(9999,+pv.value||1))};
    $('#pkX').onclick=()=>{box.hidden=true};
    $('#pkDel').onclick=()=>{if(coil)row.o=null;else row.c[+c]=null;box.hidden=true;save();plcPanel()};
    $('#pkOk').onclick=()=>{if(P.k!=='h'&&!P.a){toast($t`請選一個位址`,'bad');return}
      const v=P.k==='h'?{k:'h'}:{k:P.k,a:P.a};if(P.k==='tmr'||P.k==='cnt')v.pv=P.pv;
      if(coil)row.o=v;else row.c[+c]=v;box.hidden=true;sfx('tick');save();plcPanel()};
  };
  draw();box.hidden=false;
}
function plcTestUI(){
  const res=plcRunTests(S.prog),pass=res.every(x=>x.ok),rc=rungCount(S.prog);
  const stars=pass?(rc<=LV.par?3:2):0;
  $('#plcRes').innerHTML=`<div class="tests">${res.map(x=>`<div class="${x.ok?'ok':'ng'}"><b>${x.ok?'✓':'✗'} ${x.name}</b>${x.ok?'':`<span>${x.msg}</span>`}</div>`).join('')}</div>`;
  sfx(pass?'win':'error');
  if(pass){const prev=S.result;if(!prev||stars>prev.stars)S.result={stars,grade:stars===3?'S':'A'};recordResult();save();
    const id=LV.id;setTimeout(()=>LV.id===id&&!modalOpen&&showModeResult(stars,pass?(rc<=LV.par?$t`全部測試通過，而且只用了 ${rc} 列（參考 ${LV.par} 列）！`:$t`全部測試通過！用了 ${rc} 列，參考解答只要 ${LV.par} 列，試試看能不能更精簡。`):''),400)}
}
