// 智慧工廠 — 事件與每月結算
'use strict';
// ================= events =================
const pickRun=()=>{const r=MACHS.filter(o=>o.state==='run');return r.length?r[Math.floor(GR()*r.length)]:null};
function eventPool(){
  const run=MACHS.filter(o=>o.state==='run'),gws=facsOf('gw').filter(g=>NET.up.get(g)),sensed=MACHS.filter(o=>sensList(o).length);
  return [
    {id:'rush',name:$t`急單`,w:1,ok:run.length>=3,mk:()=>({title:$t`客戶急單`,icon:'i-cart',tone:'neutral',desc:$t`大客戶臨時追加 25% 訂單，要求本月交貨。加班趕工可以多賺，但機台與人員都會比較累。`,
      choices:[{label:$t`加班趕工`,sub:$t`本月需求 +25%，機台磨耗 ×1.5，加班費 1.2M`,apply:ev=>{ev.demandMul=1.25;ev.wear=1.5;ev.cost=1.2;ev.note=$t`加班趕工`}},
               {label:$t`婉拒急單`,sub:$t`維持正常排程`,apply:ev=>{ev.note=$t`維持正常排程`}}]})},
    {id:'bearing',name:$t`軸承異常`,w:1.2,ok:run.length>=1,mk:()=>{const o=pickRun(),v=seen(o,'vib');return {title:v?$t`${tname(o)} 振動值飆升`:$t`產線傳來異音`,icon:'i-alert',tone:'bad',target:o.id,visible:v,
      desc:v?$t`${tname(o)} 的振動數據在本月中突然升高，研判主軸軸承開始損壞，健康度大幅下降。`:$t`現場人員聽到不正常的聲音，但沒有振動數據，不知道是哪一台、有多嚴重。`,
      note:v?$t`數據指出 ${tname(o)}，健康度 −30`:$t`某台機台健康度 −30（沒有數據，無法得知是哪台）`,now:()=>{o.health=Math.max(5,o.health-30)}}}},
    {id:'netdown',name:$t`網路中斷`,w:.9,ok:gws.length>=1,mk:()=>{const g=gws[Math.floor(GR()*gws.length)];return {title:$t`閘道器斷線`,icon:'i-gw',tone:'bad',gw:g.id,
      desc:$t`一台 IoT 閘道器的網路模組故障，這個月它範圍內機台的數據都送不上來。`,note:$t`本月該閘道器的數據全部遺失`}}},
    {id:'sensorFail',name:$t`感測器故障`,w:.7,ok:sensed.length>=1,mk:()=>{const o=sensed[Math.floor(GR()*sensed.length)],ks=sensList(o),k=ks[Math.floor(GR()*ks.length)];return {title:$t`感測器故障`,icon:'i-alert',tone:'warn',target:o.id,
      desc:$t`${tname(o)} 的${SENS[k].name}受潮短路，已經沒有數據。要重新安裝才會恢復。`,note:$t`${tname(o)} 失去${SENS[k].name}`,now:()=>{delete o.sens[k];reindex()}}}},
    {id:'shortage',name:$t`原料缺貨`,w:.7,mk:()=>({title:$t`原料供應吃緊`,icon:'i-ware',tone:'bad',desc:$t`供應商產能不足，本月原料只到貨約七成。`,note:$t`本月最多只能生產正常的 70%`,matCap:.7})},
    {id:'defect',name:$t`批次不良`,w:.8,ok:run.length>=1,mk:()=>{const o=pickRun(),v=seen(o,'temp');return {title:$t`製程不穩定`,icon:'i-flask',tone:'warn',target:o.id,visible:v,
      desc:v?$t`${tname(o)} 的溫度數據出現異常波動，系統即時發出警報，現場馬上調整，不良品減少一半。`:$t`有一台機台製程溫度失控，但沒有溫度數據，直到出貨前才發現一批不良品。`,
      note:v?$t`溫度警報及早發現，損失減半`:$t`本月不良率大幅上升`,qualHit:v?.06:.12}}},
    {id:'audit',name:$t`客戶稽核`,w:.8,ok:S.turn>=3,mk:()=>{const c=coverage(),ok=c>=.6;return {title:$t`客戶要求生產追溯`,icon:'i-doc',tone:ok?'good':'warn',
      desc:ok?$t`大客戶來稽核，要求提供每批產品的生產數據。你的數據覆蓋率 ${Math.round(c*100)}%，順利通過，客戶加碼下單。`:$t`大客戶來稽核，要求提供每批產品的生產數據。你的數據覆蓋率只有 ${Math.round(c*100)}%，交不出完整紀錄，客戶縮減訂單。`,
      note:ok?$t`每月訂單 +10%`:$t`每月訂單 −8%`,now:()=>{S.demand=Math.round(S.demand*(ok?1.1:.92))}}}},
    {id:'orderUp',name:$t`訂單成長`,w:.6,mk:()=>({title:$t`新客戶上門`,icon:'i-trend',tone:'good',desc:$t`新客戶看上你們的交期，簽下長期合約。`,note:$t`每月訂單 +12%`,now:()=>{S.demand=Math.round(S.demand*1.12)}})},
    {id:'matUp',name:$t`原料漲價`,w:.6,mk:()=>({title:$t`原料漲價`,icon:'i-trend',tone:'bad',desc:$t`國際原料報價走揚，接下來三個月原料成本上漲。`,note:$t`原料成本 +25%，持續 3 個月`,now:()=>{S.tmods.push({mat:.25,t:3})}})},
    {id:'quiet',name:$t`平穩`,w:1.3,mk:()=>({title:$t`平穩的一個月`,icon:'i-leaf',tone:'neutral',desc:$t`訂單穩定，現場運作正常。`,note:$t`無特殊事件`})},
  ];
}
// 測試關卡可指定事件；指定的事件條件不符時改為平穩
function forcedEvent(id){
  const p=eventPool().find(x=>x.id===id);
  if(!p||p.ok===false){toast($t`目前條件不符，無法觸發這個事件`,'bad');const q=eventPool().find(x=>x.id==='quiet'),e=q.mk();e.id='quiet';return e}
  const e=p.mk();e.id=p.id;return e;
}
function rollEvent(){
  const quiet=()=>{const e=eventPool().find(x=>x.id==='quiet').mk();e.id='quiet';return e};
  if(LV.noEvents)return quiet();
  if(S.sbx){
    if(S.sbx.force){const f=S.sbx.force;S.sbx.force='';return forcedEvent(f)}
    if(!S.sbx.events)return quiet();
  }
  if(S.turn===0)return quiet();
  const pool=eventPool().filter(p=>p.ok!==false);
  let tot=pool.reduce((s,p)=>s+p.w,0),r=GR()*tot;
  for(const p of pool){r-=p.w;if(r<=0){const e=p.mk();e.id=p.id;return e}}
  return quiet();
}

// ================= turn =================
function endTurn(){
  if(modalOpen||CINE.on)return;
  if(S.over){showFinal();return}
  cancelPreview();sfx('whoosh');
  const ev=rollEvent();
  const go=()=>{if(ev.choices)showEvent(ev);else{if(ev.now)ev.now();runTurn(ev)}};
  // 先在地圖上演出事件，再跳出選擇或結算
  if(ev.id&&ev.id!=='quiet'){ev._cined=true;playCine('pre',{ev},go)}else go();
}
function runTurn(ev){
  const rep=processTurn(ev);
  if(rep.hitIds.length||rep.builtIds.length||rep.pmIds.length)playCine('post',{ev,rep},()=>showReport(rep));
  else showReport(rep);
}
function processTurn(ev){
  const R=GR,se=season();
  const rep={label:dateLabel(S.turn),se,ev:{title:ev.title,desc:ev.desc,icon:ev.icon,tone:ev.tone,picked:ev.picked,note:ev.note||''},inc:[],built:[],builtIds:[],hitIds:[],pmIds:[],
    cost:{mat:0,om:0,crew:0,fac:0,repair:0,pm:0,improve:0,event:0,ret:0,interest:0}};
  let free=S.crews;
  // 安裝中的機台
  for(const o of MACHS)if(o.state==='build'){free--;o.prog++;if(o.prog>=MACH[o.kind].build){o.state='run';o.fresh=true;o.health=100;rep.built.push(tname(o));rep.builtIds.push(o.id)}}
  free=Math.max(0,free);
  const net=netAssign(new Set(ev.gw?[ev.gw]:[]));
  const vis=(o,k)=>!!(o.sens&&o.sens[k]&&linkOf(o,net));
  // 維修：故障的機台需要技術員，部分故障還要備品
  const fixed=new Set();
  for(const o of MACHS.filter(o=>o.state==='fault')){
    o.waitCrew=false;o.waitSpare=false;
    if(free<=0){o.waitCrew=true;rep.inc.push({tone:'warn',txt:$t`${tname(o)} 等待技術員，持續停機`});continue}
    const f=FAULTS[o.fault]||FAULTS[0];
    if(f.spare&&S.spares<f.spare){o.waitSpare=true;rep.inc.push({tone:'warn',txt:$t`${tname(o)} 缺少備品，無法維修`});continue}
    S.spares-=f.spare||0;rep.cost.repair+=f.cost;free--;fixed.add(o);
  }
  // 保養：手動排定、定期保養（每季）、預知保養（有振動數據且出現預警）
  const pmSet=new Set();
  for(const o of MACHS){if(o.state!=='run')continue;
    const warn=vis(o,'vib')&&o.health<SAMPLE[o.samp??1].warn;
    if(o.pm||(S.policy===1&&S.turn%3===2)||(S.policy===2&&warn))pmSet.add(o)}
  // 調校與優化需要數據
  for(const o of MACHS){if(o.tune&&!vis(o,'cnt'))o.tune=false;if(o.opt&&!vis(o,'temp'))o.opt=false}
  for(const o of MACHS){if((o.tune||o.opt)&&free>0){free--;if(o.tune){o.perfLoss=.025+R()*.015;rep.cost.improve+=.5;o.tune=false;rep.inc.push({tone:'good',txt:$t`${tname(o)} 依計數數據調校參數，小停機大幅減少`})}
    if(o.opt){o.qualLoss=.008+R()*.006;rep.cost.improve+=.8;o.opt=false;rep.inc.push({tone:'good',txt:$t`${tname(o)} 依溫度數據優化製程，不良率下降`})}}}
  // 每台機台本月的稼動 A、效能 P、品質 Q
  const wear=ev.wear||1;
  for(const o of MACHS){
    const m=MACH[o.kind];o.out=0;
    if(o.state==='build'){o.A=o.P=o.Q=null;continue}
    let A=o.fresh?.6:1;
    if(fixed.has(o)){o.state='run';o.fault=-1;o.health=Math.max(o.health,82);A=.7;rep.inc.push({tone:'good',txt:$t`${tname(o)} 修復完成，恢復生產`})}
    else if(o.state==='fault')A=0;
    if(pmSet.has(o)){o.health=100;A-=.05;o.pm=false;rep.cost.pm+=.4;rep.pmIds.push(o.id);rep.inc.push({tone:'good',txt:$t`${tname(o)} 完成保養`})}
    if(o.state==='run'&&!fixed.has(o)){
      if(ev.target===o.id&&ev.id==='defect')o._qhit=ev.qualHit;
      if(R()<faultProb(o)){o.fault=pickFault();o.state='fault';A=Math.max(0,A-(.3+R()*.4));o.health=Math.max(5,o.health-10);rep.hitIds.push(o.id);rep.inc.push({tone:'bad',txt:`${tname(o)} ${FAULTS[o.fault].n}`})}
    }
    o.A=clamp(A,0,1);
    o.P=(1-o.perfLoss)*(nearRoad(o.i,o.j,1)?1:.85);
    o.Q=1-Math.min(.5,o.qualLoss+(o._qhit||0));o._qhit=0;
    if(o.state!=='fault'||o.A>0){o.health=clamp(o.health-(2.6+R()*1.8)*wear,5,100);o.perfLoss=Math.min(.32,o.perfLoss+.004);o.qualLoss=Math.min(.12,o.qualLoss+.0015)}
    o.age++;o.fresh=false;
  }
  // 產線：每一站的有效產能，整條線由最慢的一站決定
  const st={};for(const s of route())st[s]={cap:0,nom:0,qw:0,aw:0,pw:0};
  for(const o of MACHS){if(o.A==null)continue;const s=st[MACH[o.kind].stage];if(!s)continue;const r=MACH[o.kind].rate,c=r*o.A*o.P;s.cap+=c;s.nom+=r;s.qw+=c*o.Q;s.aw+=r*o.A;s.pw+=r*o.A*o.P}
  let bn=route()[0],cap=1e12;for(const s of route()){if(st[s].cap<cap){cap=st[s].cap;bn=s}}
  const demand=Math.round(S.demand*(ev.demandMul||1));
  const planned=Math.max(0,Math.min(cap,demand*1.04,cap*(ev.matCap||1)));
  let Q=1;for(const s of route())Q*=st[s].cap>0?st[s].qw/st[s].cap:1;
  const hasAOI=MACHS.some(o=>MACH[o.kind].aoi&&o.state!=='build');
  const good=planned*Q,bad=planned-good,escaped=hasAOI?0:bad*.5;
  const sold=Math.min(good,demand);
  for(const o of MACHS){if(o.A==null)continue;const s=st[MACH[o.kind].stage];if(!s||s.cap<=0)continue;o.out=Math.round(planned*(MACH[o.kind].rate*o.A*o.P)/s.cap)}
  const b=st[bn],A=b.nom?b.aw/b.nom:0,P=b.aw?b.pw/b.aw:0;
  Object.assign(rep,{st,bn,demand,planned,good,bad,sold,escaped,hasAOI,A,P,Q,oee:A*P*Q,cap});
  rep.rev=sold*PRICE;
  rep.cost.mat=planned*matPrice();
  rep.cost.ret=escaped*PRICE*1.5;
  rep.cost.om=MACHS.filter(o=>o.state!=='build').reduce((s,o)=>s+MACH[o.kind].om,0)*POLICY[S.policy].cost;
  rep.cost.crew=S.crews*CREW_PAY;
  rep.cost.fac=FACS.reduce((s,f)=>s+FAC[f.kind].up,0);
  rep.cost.event=ev.cost||0;
  rep.cost.interest=S.cash<0?-S.cash*.02:0;
  const costT=Object.values(rep.cost).reduce((a,b)=>a+b,0);
  rep.net=rep.rev-costT;
  S.cash+=rep.net;
  // 數據：資料量、閘道器遺失、每日紀錄（給 CSV 匯出）
  let gen=0,lost=0;
  for(const o of MACHS){if(!sensList(o).length)continue;const g=net.asg.get(o),d=dataOf(o);gen+=d;if(!g||!net.up.get(g))lost+=d;else lost+=d*(net.loss.get(g)||0)}
  rep.data=gen;rep.loss=gen?lost/gen:null;rep.cov=coverage();
  logMonth(net,rep);
  S.tmods.forEach(m=>m.t--);S.tmods=S.tmods.filter(m=>m.t>0);
  S.turn++;
  S.hist.push({l:rep.label,out:Math.round(planned),good:Math.round(good),oee:rep.oee,A,P,Q,cov:rep.cov,data:gen,loss:rep.loss,cash:S.cash,net:rep.net,dem:demand,bn});
  if(S.sbx){S.cash=Math.max(S.cash,99999)}
  else if(S.cash<-credit())S.over='bankrupt';else if(LV.turns&&S.turn>=LV.turns)S.over='done';
  if(S.over)recordResult();
  reindex();buildCache();rebuildDrawables();save();updateHUD();
  if(rep.net)floatTextScreen(`${rep.net>=0?'+':'−'}${fmt(Math.abs(rep.net),1)}M`,rep.net>=0?'#8ff0b4':'#ff9d92');
  return rep;
}
// 每天一筆：看得到的感測器才有數據；閘道器超載時隨機遺失
const LOG_KEEP=12;
function logMonth(net,rep){
  const R=GR,rows=[];
  for(const o of MACHS){
    if(o.A==null||!sensList(o).length)continue;
    const g=net.asg.get(o),up=g&&net.up.get(g),loss=up?(net.loss.get(g)||0):1;
    const downDays=Math.round((1-o.A)*DAYS),h0=o.health;
    for(let d=1;d<=DAYS;d++){
      if(R()<loss)continue; // 這天的數據沒送到
      const down=d>DAYS-downDays,hd=h0+(DAYS-d)*.1;
      const row={m:S.turn-1,d,id:tname(o),kind:o.kind,state:down?'down':'run'};
      if(o.sens.cnt)row.cnt=down?0:Math.round(o.out/(DAYS-downDays||1)*(.85+R()*.3));
      if(o.sens.vib)row.vib=+(1.4+Math.pow(Math.max(0,100-hd),1.35)*.035+(R()-.5)*.35).toFixed(2);
      if(o.sens.temp)row.temp=+(42+o.qualLoss*120+(down?-8:0)+(R()-.5)*2.4).toFixed(1);
      rows.push(row);
    }
  }
  S.log=S.log.filter(r=>r.m>=S.turn-LOG_KEEP).concat(rows);
}
