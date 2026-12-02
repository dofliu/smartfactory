// 平衡測試用的機器人（在頁面裡執行）
// good：數據驅動——裝感測器、架網路、依數據調校與優化、預知保養、擴充瓶頸站
// naive：看不見的工廠——只會買機台，不裝感測器
(function(){
const BOT={};
const floor=()=>S.tiles.filter(t=>t.t==='floor'&&!t.road&&!t.o&&parcelAt(t.i,t.j).owned);
const near=(x,y,f)=>floor().filter(f||(()=>true)).sort((a,b)=>Math.hypot(a.i-x,a.j-y)-Math.hypot(b.i-x,b.j-y))[0];
const KIND={cut:'cnc',form:'mold',asm:'robot',qc:'aoi',pack:'pack'};
function addMachine(stage){
  const k=KIND[stage];if(!lvMachs().includes(k))return false;
  const ms=MACHS.filter(o=>MACH[o.kind].stage===stage);const cx=ms.length?ms[0].i:N/2,cy=ms.length?ms[0].j:N/2;
  const t=near(cx,cy,t=>nearRoad(t.i,t.j,1));return t?build(k,t,true):false;
}
function network(){
  if(!facsOf('srv').length){const ms=MACHS;const cx=ms.reduce((a,o)=>a+o.i,0)/ms.length,cy=ms.reduce((a,o)=>a+o.j,0)/ms.length;const t=near(cx,cy+1);if(t)build('srv',t,true);reindex()}
  for(let g=0;g<6;g++){ // 補閘道器：還沒被涵蓋、或閘道器超載的機台
    reindex();const lost=MACHS.filter(o=>sensList(o).length&&(!linkOf(o)||(NET.loss.get(NET.asg.get(o))||0)>0));
    if(!lost.length)break;const o=lost[0],srv=facsOf('srv')[0];
    const t=near(o.i,o.j+1,t=>Math.hypot(t.i-o.i,t.j-o.j)<=3&&(!srv||Math.hypot(t.i-srv.i,t.j-srv.j)<=FAC.srv.range));if(!t||!build(feat('cloud')&&lvFacs().includes('egw')?'egw':'gw',t,true))break;
  }
  reindex();
}
BOT.turn=function(style){
  const L=lineCapacity();
  if(style==='good'){
    S.policy=2;
    // 各關的重點做法
    if(feat('cloud')){
      if(facsOf('gw').length&&S.cash>12){for(const g of facsOf('gw'))doBulldozeQuiet(g)}
      reindex();if(NET.delivered>NET.store){if(S.cash>14&&facsOf('srv').length<2){const s0=facsOf('srv')[0];const t=near(s0.i+3,s0.j);if(t)build('srv',t,true)}else S.cloud=true}else S.cloud=NET.delivered>NET.store;
    }
    if(feat('dq')){if(!facsOf('ntp').length&&S.cash>5){const t=near(N/2,N/2);if(t)build('ntp',t,true)}S.clean=true;S.calPlan=true;if(S.turn===0)for(const o of MACHS)o.calib=true}
    // 第 5 關：先擴充瓶頸站，再只改善瓶頸站的機台（換線、小停機）
    if(feat('setup')){const Lb=lineCapacity();
      if(Lb.bn&&Lb.cap<S.demand*.98&&S.cash>MACH[KIND[Lb.bn]].cash+3&&crewBusy()<S.crews)addMachine(Lb.bn);
      for(const o of MACHS){if(MACH[o.kind].stage!==lineCapacity().bn)continue;if(seen(o,'cnt')&&o.setup>.008&&!o.smed&&S.cash>3)o.smed=true}}
    if(feat('ai')){const A=S.ai;if(A.samples>=30&&A.fails>=3&&(!A.trained||(A.samples>A.lastTrain*2))&&S.cash>6){market('train');A.lastTrain=A.samples}A.sens=1}
    if(feat('sec')){S.backup=true;
      for(let k=0;k<4&&fwCoverage()<1&&S.cash>8;k++){const f=FACS.find(f=>['gw','egw','srv'].includes(f.kind)&&!fwProt(f));if(!f)break;const t=near(f.i,f.j+1);if(!t||!build('fw',t,true))break;reindex()}
      if(!facsOf('mes').length&&S.cash>16){const s0=facsOf('srv')[0];const t=s0&&near(s0.i,s0.j+2);if(t)build('mes',t,true)}}
    for(const o of MACHS)for(const k of(feat('setup')?['cnt']:['cnt','vib']))if(!o.sens[k]&&S.cash>SENS[k].cash+2)build(k,tile(o.i,o.j),true);
    if(S.cash>7.5)network();
    if(LV.sampling)for(const o of MACHS){const g=NET.asg.get(o);if(g&&(NET.load.get(g)||0)>FAC.gw.cap)o.samp=0}
    reindex();
    const bnS=feat('setup')?lineCapacity().bn:null;
    for(const o of MACHS){if(o.state!=='run')continue;if(bnS&&MACH[o.kind].stage!==bnS)continue;if(seen(o,'cnt')&&o.perfLoss>.08&&!o.tune)o.tune=true;if(seen(o,'temp')&&o.qualLoss>.03&&!o.opt)o.opt=true}
    const L2=lineCapacity();
    if(!feat('setup')&&L2.bn&&L2.cap<S.demand*.98&&S.cash>MACH[KIND[L2.bn]].cash+2&&crewBusy()<S.crews)addMachine(L2.bn);
    const jobs=MACHS.filter(o=>o.tune||o.opt||o.state==='fault').length+crewBusy();if(jobs>S.crews&&S.crews<5&&S.cash>4)market('hire');
    if(S.spares<2&&S.cash>4)market('sp1');
    if(!feat('setup'))for(const o of MACHS)if(!o.sens.temp&&S.cash>8)build('temp',tile(o.i,o.j),true);
    if(!feat('setup')&&!MACHS.some(o=>MACH[o.kind].aoi)&&lvMachs().includes('aoi')&&S.cash>16&&crewBusy()<S.crews)addMachine('qc');
  }else{
    if(L.bn&&L.cap<S.demand&&S.cash>MACH[KIND[L.bn]].cash+2&&crewBusy()<S.crews)addMachine(L.bn);
    if(S.spares<1&&S.cash>3)market('sp1');
  }
  reindex();
};
function doBulldozeQuiet(o){S.objs=S.objs.filter(x=>x!==o);S.cash+=FAC[o.kind].cash*.3}
BOT.run=function(levelId,style,seed){
  let a=seed;window.__grand=function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  window.toast=()=>{};window.__noCine=true;
  enterState(newState(levelId));closeModal();
  const log=[];
  for(let turn=0;turn<(LV.turns||12)&&!S.over;turn++){
    BOT.turn(style);
    endTurn();
    const ch=[...document.querySelectorAll('.choice')];
    if(ch.length){let k=style==='good'&&ch.length>1?1:0;if(style==='good'){const i=ch.findIndex(c=>/訓練/.test(c.textContent));if(i>=0)k=i}ch[k].click()}
    const go=document.querySelector('#rGo');if(go)go.click();
    closeModal();
    const h=S.hist[S.hist.length-1];log.push([h.l,h.good,+(h.oee*100).toFixed(1),Math.round(h.cov*100),h.loss==null?null:+(h.loss*100).toFixed(1),+S.cash.toFixed(1),h.bn]);
  }
  const r=evalGoals().map(x=>({k:x.g.k,v:+x.v.toFixed(1),t:x.g.t,met:x.met}));
  return {level:levelId,style,seed,over:S.over,grade:gradeOf().grade,goals:r,cash:Math.round(S.cash),log};
};
window.BOT=BOT;
})();
