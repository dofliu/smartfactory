// 智慧工廠 — 事件與每月結算
'use strict';
// ================= events =================
const pickRun=()=>{const r=MACHS.filter(o=>o.state==='run');return r.length?r[Math.floor(GR()*r.length)]:null};
function eventPool(){
  const run=MACHS.filter(o=>o.state==='run'),gws=gwsAll().filter(g=>NET.up.get(g)),sensed=MACHS.filter(o=>sensList(o).length);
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
    {id:'audit',name:$t`客戶稽核`,w:.8,ok:S.turn>=3,mk:()=>{const c=coverage(),ok=c>=.6||mesOn();return {title:$t`客戶要求生產追溯`,icon:'i-doc',tone:ok?'good':'warn',
      desc:ok?$t`大客戶來稽核，要求提供每批產品的生產數據。你的數據覆蓋率 ${Math.round(c*100)}%，順利通過，客戶加碼下單。`:$t`大客戶來稽核，要求提供每批產品的生產數據。你的數據覆蓋率只有 ${Math.round(c*100)}%，交不出完整紀錄，客戶縮減訂單。`,
      note:ok?$t`每月訂單 +10%`:$t`每月訂單 −8%`,now:()=>{S.demand=Math.round(S.demand*(ok?1.1:.92))}}}},
    {id:'orderUp',name:$t`訂單成長`,w:.6,mk:()=>({title:$t`新客戶上門`,icon:'i-trend',tone:'good',desc:$t`新客戶看上你們的交期，簽下長期合約。`,note:$t`每月訂單 +12%`,now:()=>{S.demand=Math.round(S.demand*1.12)}})},
    {id:'matUp',name:$t`原料漲價`,w:.6,mk:()=>({title:$t`原料漲價`,icon:'i-trend',tone:'bad',desc:$t`國際原料報價走揚，接下來三個月原料成本上漲。`,note:$t`原料成本 +25%，持續 3 個月`,now:()=>{S.tmods.push({mat:.25,t:3})}})},
    {id:'cloudDown',name:$t`雲端中斷`,w:feat('cloud')?1:0,ok:feat('cloud')&&S.cloud,mk:()=>({title:$t`雲端服務中斷`,icon:'i-data',tone:'bad',desc:$t`雲端供應商機房故障，這個月機房存不下、要上傳雲端的數據都送不出去。邊緣運算先在現場壓縮數據，受影響比較小。`,note:$t`本月溢出到雲端的數據遺失`,cloudDown:true})},
    {id:'driftSpike',name:$t`感測器老化`,w:feat('dq')?1.1:0,ok:feat('dq')&&sensed.length>0,mk:()=>{const o=sensed[Math.floor(GR()*sensed.length)];return {title:$t`感測器老化`,icon:'i-sensor',tone:'warn',target:o.id,
      desc:$t`${tname(o)} 附近的高溫與油霧讓感測器加速老化，讀數開始漂移。定期校正才能讓數據保持可信。`,note:$t`${tname(o)} 感測器漂移加劇`,now:()=>{if(!o.cal)o.cal={};for(const k of sensList(o))o.cal[k]=(o.cal[k]||0)+10}}}},
    {id:'mixUp',name:$t`多樣少量訂單`,w:feat('setup')?1.3:0,ok:feat('setup'),mk:()=>({title:$t`多樣少量訂單`,icon:'i-cart',tone:'warn',desc:$t`客戶這個月要很多種規格、每種數量不多，產線要頻繁換線。換線時間短的機台損失比較小。`,note:$t`本月換線次數 +6`,mixAdd:6})},
    {id:'phishing',name:$t`釣魚郵件`,w:feat('sec')?1:0,ok:feat('sec')&&!S.sec.trained,mk:()=>({title:$t`可疑的釣魚郵件`,icon:'i-shield',tone:'warn',desc:$t`辦公室有人點開了偽裝成供應商的郵件附件，IT 攔了下來。下一次可能就沒這麼幸運。`,
      choices:[{label:$t`全員資安訓練`,sub:$t`支出 1M，之後勒索軟體入侵的機率大幅降低`,apply:ev=>{ev.cost=1;S.sec.trained=true;ev.note=$t`完成資安訓練`}},{label:$t`暫時不處理`,sub:$t`省下訓練費用`,apply:ev=>{ev.note=$t`沒有處理`}}]})},
    {id:'ransomware',name:$t`勒索軟體`,w:feat('sec')?(S.sec.trained?.5:1.8):0,ok:feat('sec')&&S.turn>=2,mk:()=>{
      const gws=gwsAll(),open=gws.filter(g=>!fwProt(g)),srvOpen=facsOf('srv').filter(s=>!fwProt(s));
      const hit=open.length+srvOpen.length;
      return {title:$t`勒索軟體入侵`,icon:'i-shield',tone:hit?'bad':'good',ransom:true,hitGw:open.map(g=>g.id),hitSrv:srvOpen.length>0,
        desc:hit?$t`勒索軟體從辦公網路擴散到工廠網路：${open.length} 台閘道器${srvOpen.length?$t`與機房`:''}沒有防火牆保護，被加密而停擺兩個月。${srvOpen.length?(S.backup?$t`還好有備份，機房很快就還原了。`:$t`機房沒有備份，這個月的數據全部遺失，還要花錢重建。`):''}`:$t`勒索軟體從辦公網路擴散過來，但工廠網路有防火牆分段保護，攻擊被擋在外面。`,
        note:hit?$t`${open.length} 台閘道器停擺兩個月`:$t`防火牆擋下攻擊`,
        now:()=>{for(const g of open)S.sec.down.push({id:g.id,t:2});if(srvOpen.length){S.flags.srvHit=true}},cost:srvOpen.length?(S.backup?.5:4):0}}},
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
    cost:{mat:0,om:0,crew:0,fac:0,repair:0,pm:0,improve:0,event:0,ret:0,cloud:0,ops:0,interest:0},cm:null,loss6:null};
  let free=S.crews;
  // 安裝中的機台
  for(const o of MACHS)if(o.state==='build'){free--;o.prog++;if(o.prog>=MACH[o.kind].build){o.state='run';o.fresh=true;o.health=100;rep.built.push(tname(o));rep.builtIds.push(o.id)}}
  free=Math.max(0,free);
  // 第 4 關起：感測器隨時間漂移；手動校正或定期校正計畫
  if(feat('dq')){
    const planDue=S.calPlan&&S.turn%6===5;
    for(const o of MACHS){if(!o.cal)o.cal={};for(const k of sensList(o))o.cal[k]=(o.cal[k]||0)+1;
      if(o.calib||planDue){for(const k of sensList(o))o.cal[k]=0;if(o.calib){rep.cost.ops+=.1;rep.inc.push({tone:'good',txt:$t`${tname(o)} 感測器校正完成`})}o.calib=false}}
    if(planDue)rep.inc.push({tone:'good',txt:$t`定期校正計畫：所有感測器完成校正`});
  }
  const net=netAssign(new Set(ev.gw?[ev.gw]:[]));
  if(ev.cloudDown&&net.cloudGB>0){net.storeLoss=net.delivered?net.cloudGB/net.delivered:0;net.cloudGB=0}
  if(S.flags.srvHit){net.storeLoss=1;if(!S.backup)S.log=S.log.filter(r=>r.m<S.turn-2);S.flags.srvHit=false}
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
  // 先決定這個月哪些機台「本來會壞」，保養的決定才能算出命中、誤報與漏報
  for(const o of MACHS)o._fail=o.state==='run'&&R()<faultProb(o);
  // 保養：手動排定、定期保養（每季）、預知保養（振動數據預警；第 6 關起可以用 AI 模型）
  const pmSet=new Set(),cm={tp:0,fp:0,fn:0,tn:0};
  for(const o of MACHS){if(o.state!=='run')continue;
    let alert=false;
    if(vis(o,'vib')){
      const dq=dqOf(o)??1;
      if(aiOn()){const q=S.ai.q||.6,score=q*faultProb(o)+(1-q)*R()*.45;alert=score>AI_SENS[S.ai.sens??1].thr}
      else alert=o.health<SAMPLE[o.samp??1].warn-(1-dq)*40||(feat('dq')&&R()<(1-dq)*.5);
      if(S.policy===2){if(alert&&o._fail)cm.tp++;else if(alert)cm.fp++;else if(o._fail)cm.fn++;else cm.tn++}
    }
    if(o.pm||(S.policy===1&&S.turn%3===2)||(S.policy===2&&alert))pmSet.add(o)}
  if(S.policy===2&&cm.tp+cm.fp+cm.fn+cm.tn)rep.cm=cm;
  // 調校與優化需要數據
  for(const o of MACHS){if(o.tune&&!vis(o,'cnt'))o.tune=false;if(o.opt&&!vis(o,'temp'))o.opt=false;if(o.smed&&!vis(o,'cnt'))o.smed=false}
  // 第 5 關：快速換模（SMED）需要計數數據看出換線時間
  for(const o of MACHS){if(o.smed&&free>0){free--;o.setup=.004;o.smed=false;rep.cost.improve+=1;rep.inc.push({tone:'good',txt:$t`${tname(o)} 導入快速換模，換線時間大幅縮短`})}}
  for(const o of MACHS){if((o.tune||o.opt)&&free>0){free--;if(o.tune){o.perfLoss=.025+R()*.015;rep.cost.improve+=.5;o.tune=false;rep.inc.push({tone:'good',txt:$t`${tname(o)} 依計數數據調校參數，小停機大幅減少`})}
    if(o.opt){o.qualLoss=.008+R()*.006;rep.cost.improve+=.8;o.opt=false;rep.inc.push({tone:'good',txt:$t`${tname(o)} 依溫度數據優化製程，不良率下降`})}}}
  // 每台機台本月的稼動 A、效能 P、品質 Q
  const wear=ev.wear||1,mix=feat('setup')?S.mix+(ev.mixAdd||0):0,mesP=mesOn()?1.04:1;
  rep.mix=mix;
  const L6={brk:0,setup:0,minor:0,speed:0,defect:0,start:0,unk:0,nom:0};
  for(const o of MACHS){
    const m=MACH[o.kind];o.out=0;
    if(o.state==='build'){o.A=o.P=o.Q=null;continue}
    let A=o.fresh?.6:1;
    if(fixed.has(o)){o.state='run';o.fault=-1;o.health=Math.max(o.health,82);A=.7;rep.inc.push({tone:'good',txt:$t`${tname(o)} 修復完成，恢復生產`})}
    else if(o.state==='fault')A=0;
    if(pmSet.has(o)){o.health=100;A-=.05;o.pm=false;rep.cost.pm+=.4;rep.pmIds.push(o.id);rep.inc.push({tone:'good',txt:$t`${tname(o)} 完成保養`})}
    const A0=A;let brk=0;
    if(o.state==='run'&&!fixed.has(o)){
      if(ev.target===o.id&&ev.id==='defect')o._qhit=ev.qualHit;
      if(o._fail&&!pmSet.has(o)){o.fault=pickFault();o.state='fault';brk=.3+R()*.4;A=Math.max(0,A-brk);o.health=Math.max(5,o.health-10);rep.hitIds.push(o.id);rep.inc.push({tone:'bad',txt:`${tname(o)} ${FAULTS[o.fault].n}`})}
    }
    const setupL=mix*(o.setup||0);A-=setupL;
    o.A=clamp(A,0,1);
    const road=nearRoad(o.i,o.j,1)?1:.85;
    o.P=(1-o.perfLoss)*road*mesP;
    o.Q=1-Math.min(.5,o.qualLoss+(o._qhit||0));o._qhit=0;
    // 六大損失（件）：只有裝了計數感測器的機台量得到，其餘歸為「未量測」
    {const r=m.rate,on=o.A*r,parts={brk:r*(fixed.has(o)?.3:o.state==='fault'&&!brk?1:brk),setup:r*Math.min(setupL,A0),start:o.fresh?r*.4:0,minor:on*o.perfLoss*.7,speed:on*(o.perfLoss*.3+(1-road)),defect:on*o.P*(1-o.Q)};
      const tot=Object.values(parts).reduce((a,b)=>a+b,0);L6.nom+=r;if(vis(o,'cnt'))for(const k in parts)L6[k]+=parts[k];else L6.unk+=tot}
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
  if(feat('setup'))rep.loss6=L6;
  const b=st[bn],A=b.nom?b.aw/b.nom:0,P=b.aw?b.pw/b.aw:0;
  Object.assign(rep,{st,bn,demand,planned,good,bad,sold,escaped,hasAOI,A,P,Q,oee:A*P*Q,cap});
  rep.rev=sold*PRICE;
  rep.cost.mat=planned*matPrice();
  rep.cost.ret=escaped*PRICE*1.5;
  rep.cost.om=MACHS.filter(o=>o.state!=='build').reduce((s,o)=>s+MACH[o.kind].om,0)*POLICY[S.policy].cost;
  rep.cost.crew=S.crews*CREW_PAY;
  rep.cost.fac=FACS.reduce((s,f)=>s+FAC[f.kind].up,0);
  rep.cost.cloud=net.cloudGB*CLOUD_GB;
  rep.cost.ops+=(S.calPlan&&feat('dq')?.2:0)+(S.clean&&feat('dq')?.3:0)+(S.backup&&feat('sec')?.15:0);
  rep.cost.event=ev.cost||0;
  rep.cost.interest=S.cash<0?-S.cash*.02:0;
  const costT=Object.values(rep.cost).reduce((a,b)=>a+b,0);
  rep.net=rep.rev-costT;
  S.cash+=rep.net;
  // 數據：資料量、閘道器遺失、每日紀錄（給 CSV 匯出）
  let gen=0,lost=0;
  for(const o of MACHS){if(!sensList(o).length)continue;const g=net.asg.get(o),d=dataOf(o,g);gen+=d;lost+=d*lossOf(o,net)}
  rep.data=gen;rep.loss=gen?lost/gen:null;rep.cov=coverage();rep.cloudGB=net.cloudGB;rep.store=net.store;rep.delivered=net.delivered;
  // 數據成本：雲端費用＋數據設備的月費＋校正、清理、備份
  rep.dcost=rep.cost.cloud+rep.cost.ops+FACS.filter(f=>['gw','egw','srv','ntp','fw','mes'].includes(f.kind)).reduce((s,f)=>s+FAC[f.kind].up,0);
  if(feat('dq')){const ds=MACHS.map(o=>{const p=dqParts(o);return p&&{o,...p}}).filter(Boolean);rep.dqList=ds;rep.dq=ds.length?ds.reduce((a,x)=>a+x.dq,0)/ds.length:null}
  // 第 6 關：模型的訓練資料（振動數據的機台月數與實際故障次數）
  if(feat('ai')){for(const o of MACHS)if(vis(o,'vib')&&o.A!=null){S.ai.samples+=dqOf(o)??1;if(rep.hitIds.includes(o.id))S.ai.fails++}}
  // 資安：勒索軟體造成的斷線逐月恢復
  if(S.sec&&S.sec.down.length){S.sec.down.forEach(d=>d.t--);S.sec.down=S.sec.down.filter(d=>d.t>0)}
  logMonth(net,rep);
  S.tmods.forEach(m=>m.t--);S.tmods=S.tmods.filter(m=>m.t>0);
  S.turn++;
  S.hist.push({l:rep.label,out:Math.round(planned),good:Math.round(good),oee:rep.oee,A,P,Q,cov:rep.cov,data:gen,loss:rep.loss,cash:S.cash,net:rep.net,dem:demand,bn,dq:rep.dq??null,dcost:rep.dcost,cm:rep.cm,fwc:feat('sec')?fwCoverage():null});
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
    const loss=lossOf(o,net),dirty=feat('dq')&&!S.clean,drift=k=>feat('dq')?Math.max(0,((o.cal&&o.cal[k])||0)-4):0;
    const downDays=Math.round((1-o.A)*DAYS),h0=o.health;
    for(let d=1;d<=DAYS;d++){
      if(R()<loss)continue; // 這天的數據沒送到
      const down=d>DAYS-downDays,hd=h0+(DAYS-d)*.1;
      const row={m:S.turn-1,d,id:tname(o),kind:o.kind,state:down?'down':'run'};
      if(o.sens.cnt)row.cnt=down?0:Math.round(o.out/(DAYS-downDays||1)*(.85+R()*.3));
      if(o.sens.vib)row.vib=+(1.4+Math.pow(Math.max(0,100-hd),1.35)*.035+drift('vib')*.08+(R()-.5)*.35).toFixed(2);
      if(o.sens.temp)row.temp=+(42+o.qualLoss*120+(down?-8:0)+drift('temp')*.35+(R()-.5)*2.4).toFixed(1);
      if(dirty&&R()<.015){if(row.vib!=null)row.vib=99.99;else if(row.temp!=null)row.temp=-40} // 沒有清理管線時偶爾出現的異常值
      rows.push(row);
    }
  }
  S.log=S.log.filter(r=>r.m>=S.turn-LOG_KEEP).concat(rows);
}
