// 智慧工廠 — 遊戲狀態、產線與數據模型、規則與玩家動作
'use strict';
// ================= state =================
let S=null;
let byId=new Map(), MACHS=[], FACS=[], NET=null, validMap=null;
let tool='inspect', cat='inspect', overlay=null, autoOverlay=false, preview=null, hover=null, selected=null;
let weatherFx='clear', modalOpen=false, kpiCollapsed=false;
const isWater=()=>false;
const elev=t=>t.h;
const tile=(i,j)=>(i>=0&&j>=0&&i<N&&j<N)?S.tiles[i+j*N]:null;
const parcelAt=(i,j)=>S.parcels[Math.floor(j/PS)*NP+Math.floor(i/PS)];
const parcelName=p=>'ABCDEFGH'[p.px]+(p.py+1);
const objOf=t=>t&&t.o?byId.get(t.o):null;
const facsOf=k=>FACS.filter(f=>f.kind===k);
const SBX=()=>!!(S&&S.sbx);
const route=()=>LV.route||['cut','asm','pack'];
const spareCap=()=>SBX()?1e5:6+10*facsOf('ware').length;
const credit=()=>SBX()?1e9:Math.round(20+MACHS.filter(o=>o.state!=='build').length*1.5);
const crewBusy=()=>MACHS.filter(o=>o.state==='build').length;
const tname=o=>o.type==='mach'?`${MACH[o.kind].short}-${String(o.id).padStart(2,'0')}`:FAC[o.kind].name;
const season=()=>SEASONS[Math.floor((S.turn%12)/3)];
const seasonIdx=()=>Math.floor((S.turn%12)/3);
const flowNow=()=>season().dir;
const dateLabel=t=>`${START_YEAR+Math.floor(t/12)}.${String(t%12+1).padStart(2,'0')}`;
const fmt=(n,d=1)=>Number(n).toLocaleString('zh-TW',{minimumFractionDigits:d,maximumFractionDigits:d});
const turnsLeft=()=>LV.turns?LV.turns-S.turn:null;
const matPrice=()=>MATERIAL*(1+S.tmods.reduce((s,m)=>s+(m.mat||0),0));

function chebNear(i,j,r,fn){for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(!di&&!dj)continue;const t=tile(i+di,j+dj);if(t&&fn(t))return true}return false}
const nearRoad=(i,j,r)=>chebNear(i,j,r,t=>t.road);
const isFloor=t=>t&&t.t==='floor';

function parcelPrice(p){return Math.round((LV.bayPrice||8)*(p.px+p.py>2?1.2:1))}

// 依關卡建立新局
function newState(levelId,opt={}){
  setLevel(levelId);
  const L=LV,st0=L.start||{};
  const st={ver:3,level:L.id,N,seed:opt.seed??L.map.seed,turn:0,
    cash:st0.cash??30,spares:st0.spares??2,crews:st0.crews??2,demand:st0.demand??5000,policy:st0.policy??0,
    tmods:[],tiles:[],parcels:[],objs:[],nid:1,hist:[],log:[],flags:{},over:false,
    cloud:!!st0.cloud,calPlan:false,clean:false,mix:st0.mix??6,backup:false,ai:{samples:0,fails:0,trained:false,q:0,sens:1},sec:{down:[],trained:false},
    sbx:L.sandbox?Object.assign({events:true,force:'',instant:false,free:false},opt.sbx||{}):null};
  S=st;
  MAPGEN[L.map.gen](st,Object.assign({},L.map,{own:L.own}));
  byId=new Map();MACHS=[];FACS=[];
  if(L.setup&&SETUPS[L.setup])SETUPS[L.setup]();
  return st;
}

// 舊存檔補上新欄位（第 3 關以後才有的設定）
function migrate(st){
  if(!st)return;
  st.cloud??=false;st.calPlan??=false;st.clean??=false;st.mix??=6;st.backup??=false;
  st.ai??={samples:0,fails:0,trained:false,q:0,sens:1};st.sec??={down:[],trained:false};
  for(const o of st.objs)if(o.type==='mach'){o.cal??={};o.setup??=.012;o.smed??=false;o.calib??=false}
}
// 這一關有沒有開放某個機制：cloud 邊緣與雲端、dq 數據品質、setup 換線、ai 預知模型、sec 資安
const feat=k=>!!(LV.feat&&(LV.feat===true||LV.feat[k]));
// ================= derived =================
function reindex(){
  migrate(S);
  byId=new Map(S.objs.map(o=>[o.id,o]));
  MACHS=S.objs.filter(o=>o.type==='mach');FACS=S.objs.filter(o=>o.type==='fac');
  for(const t of S.tiles)t.o=0;
  for(const o of S.objs)tile(o.i,o.j).o=o.id;
  NET=netAssign();
  validMap=null;
}
// 數據網路：感測器 → 範圍內最近的閘道器 → 10 格內的機房
const gwsAll=()=>FACS.filter(f=>f.kind==='gw'||f.kind==='egw');
function netAssign(down){
  const srvs=facsOf('srv'),gws=gwsAll(),asg=new Map(),load=new Map(),loss=new Map(),up=new Map();
  const off=new Set([...(down||[]),...((S.sec&&S.sec.down)||[]).map(d=>d.id)]);
  for(const g of gws)up.set(g,!off.has(g.id)&&srvs.some(s=>Math.hypot(s.i-g.i,s.j-g.j)<=FAC.srv.range));
  for(const o of MACHS){
    if(!sensList(o).length){asg.set(o,null);continue}
    let best=null,bd=1e9;for(const g of gws){const d=Math.hypot(o.i-g.i,o.j-g.j);if(d<=FAC.gw.range&&d<bd){bd=d;best=g}}
    asg.set(o,best);if(best)load.set(best,(load.get(best)||0)+dataOf(o,best));
  }
  let delivered=0;
  for(const g of gws){const L=load.get(g)||0,cap=FAC[g.kind].cap;loss.set(g,L>cap?1-cap/L:0);if(up.get(g))delivered+=Math.min(L,cap)}
  // 第 3 關起：機房每月只存得下 SRV_STORE GB，多的要上雲端（付費）或遺失
  const store=feat('cloud')?srvs.length*SRV_STORE:1e9,over=Math.max(0,delivered-store);
  const cloudGB=S.cloud?over:0,storeLoss=!S.cloud&&delivered?over/delivered:0;
  return {asg,load,loss,up,delivered,store,cloudGB,storeLoss};
}
const sensList=o=>Object.keys(SENS).filter(k=>o.sens&&o.sens[k]);
// 資料量：經過邊緣閘道器時，振動與溫度先在現場擷取特徵
const dataOf=(o,g)=>sensList(o).reduce((s,k)=>s+SENS[k].data*(g&&g.kind==='egw'?EDGE_COMP[k]:1),0)*SAMPLE[o.samp??1].mul;
// 機台的數據遺失比例（閘道器超載、斷線、機房存不下）
function lossOf(o,net=NET){const g=net&&net.asg.get(o);if(!g||!net.up.get(g))return 1;return 1-(1-(net.loss.get(g)||0))*(1-(net.storeLoss||0))}
// 第 4 關起：數據品質（0～1）＝ 1 − 缺值 − 感測器漂移 − 時間不同步 − 異常值
function dqParts(o){
  if(!sensList(o).length||!linkOf(o))return null;
  const miss=lossOf(o)*.6,drift=Math.min(.4,Math.max(0,...sensList(o).map(k=>Math.max(0,((o.cal&&o.cal[k])||0)-4)*.035))),
    time=facsOf('ntp').length?0:.12,outl=S.clean?0:.08;
  return {miss,drift,time,outl,dq:clamp(1-miss-drift-time-outl,0,1)};
}
const dqOf=o=>{if(!feat('dq'))return 1;const p=dqParts(o);return p?p.dq:null};
const mesOn=()=>facsOf('mes').some(m=>facsOf('srv').some(s=>Math.hypot(s.i-m.i,s.j-m.j)<=FAC.srv.range));
const fwProt=f=>facsOf('fw').some(w=>Math.hypot(w.i-f.i,w.j-f.j)<=FAC.fw.range);
const fwCoverage=()=>{const n=FACS.filter(f=>f.kind==='gw'||f.kind==='egw'||f.kind==='srv');return n.length?n.filter(fwProt).length/n.length:0};
const aiOn=()=>feat('ai')&&S.ai&&S.ai.trained;
// 機台的數據是否真的送到機房（有感測器、在閘道器範圍內、閘道器接得到機房）
function linkOf(o,net=NET){const g=net&&net.asg.get(o);if(!g)return null;return net.up.get(g)?g:null}
const seen=(o,k)=>!!(o&&o.sens&&o.sens[k]&&linkOf(o));
const anySeen=o=>Object.keys(SENS).some(k=>seen(o,k));
const coverage=()=>{const M=MACHS.filter(o=>o.state!=='build');return M.length?M.filter(anySeen).length/M.length:0};
// 規則式預警：健康度低於門檻；數據品質差時要更晚才看得出來
const warnOf=o=>SAMPLE[o.samp??1].warn-(1-(dqOf(o)??1))*40;
const alertOf=o=>seen(o,'vib')&&o.state==='run'&&(aiOn()?faultProb(o)*(S.ai.q||.6)>AI_SENS[S.ai.sens??1].thr:o.health<warnOf(o));
function faultProb(o){const h=o.health;return Math.min(.65,(.02+Math.pow(Math.max(0,70-h),1.5)*.0012)*MOD('fault'))}
function pickFault(){const tot=FAULTS.reduce((s,f)=>s+f.w,0);let r=GR()*tot;for(let k=0;k<FAULTS.length;k++){r-=FAULTS[k].w;if(r<=0)return k}return 0}
// 每一站的有效產能與整條線的瓶頸（用上個月的狀態估算，給畫面與預覽使用）
// known=true（預設）：沒有計數數據的機台只能用銘牌產能估算（標成 ≈）；false：真實值（給模擬用）
function lineCapacity(known=true){
  const st={};for(const s of route())st[s]={cap:0,nom:0,n:0,guess:false};
  for(const o of MACHS){if(o.state==='build')continue;const m=MACH[o.kind],s=st[m.stage];if(!s)continue;
    const vis=!known||seen(o,'cnt'),A=(o.state==='fault'?0:1)-(vis&&feat('setup')?S.mix*o.setup:0),road=nearRoad(o.i,o.j,1)?1:.85,P=(vis?(1-o.perfLoss)*road:road)*(mesOn()?1.04:1);
    s.cap+=m.rate*A*P;s.nom+=m.rate;s.n++;if(!vis)s.guess=true}
  let bn=null,bc=1e12;for(const s of route()){if(st[s].cap<bc){bc=st[s].cap;bn=s}}
  return {st,bn,cap:bc};
}

// ================= rules =================
const isSensor=k=>!!SENS[k];
function check(tl,i,j){
  const t=tile(i,j);if(!t)return {ok:false,r:$t`超出地圖範圍`};
  const p=parcelAt(i,j),sb=SBX();
  if(tl==='buy'){
    if(p.owned)return {ok:false,r:$t`這個區塊已經是你的廠房了`,p};
    const c=parcelPrice(p),ok=S.cash-c>=-credit();
    return {ok,r:ok?'':$t`資金與信用額度不足`,cost:{cash:c},p};
  }
  if(isSensor(tl)){
    const o=objOf(t);
    if(!o||o.type!=='mach')return {ok:false,r:$t`感測器要裝在機台上，請點一台機台`};
    if(o.sens[tl])return {ok:false,r:$t`這台已經裝了${SENS[tl].name}`};
    const c=SENS[tl].cash;
    if(!sb&&S.cash-c<-credit())return {ok:false,r:$t`資金與信用額度不足`,cost:{cash:c}};
    return {ok:true,r:'',cost:{cash:c},o};
  }
  if(!p.owned)return {ok:false,r:$t`區塊 ${parcelName(p)} 還不是你的廠房，請先到「廠房」承租`};
  if(!isFloor(t))return {ok:false,r:$t`要建在廠房地坪上`};
  if(t.o)return {ok:false,r:$t`這一格已經有設備`};
  const m=MACH[tl],fd=FAC[tl],src=m||fd;
  if(!src)return {ok:false,r:$t`未知的設備`};
  const cost={cash:src.cash};
  let r='';
  if(m){
    if(!lvMachs().includes(tl)&&!sb)r=$t`這一關不能使用這種機台`;
    else if(t.road)r=$t`不能擺在走道上`;
    else if(!sb&&crewBusy()>=S.crews)r=$t`技術員都在安裝其他機台，請到市場招募`;
  }else if(tl==='road'){if(t.road)r=$t`這裡已經是走道`}
  else if(t.road)r=$t`不能擺在走道上`;
  if(!r&&!sb&&S.cash-cost.cash<-credit())r=$t`資金與信用額度不足`;
  return {ok:!r,r,cost};
}
function bullInfo(t){
  const p=parcelAt(t.i,t.j);
  if(!p.owned)return {ok:false,r:$t`只能拆除自己廠房裡的設備`};
  const o=objOf(t);
  if(o){
    if(o.type==='mach'){const m=MACH[o.kind],b=o.state==='build';return {ok:true,o,cash:Math.round(m.cash*(b?.8:.3)*10)/10}}
    return {ok:true,o,cash:Math.round(FAC[o.kind].cash*.3*10)/10};
  }
  if(t.road)return {ok:true,road:true};
  return {ok:false,r:$t`這裡沒有可以拆除的東西`};
}

// ================= actions =================
function makeMach(k,t,extra){
  const instant=SBX()&&S.sbx.instant,R=GR;
  const o=Object.assign({id:S.nid++,_born:time,type:'mach',kind:k,i:t.i,j:t.j,state:instant?'run':'build',prog:instant?MACH[k].build:0,
    health:100,age:0,perfLoss:.05+R()*.07,qualLoss:.015+R()*.03,sens:{},cal:{},setup:.008+R()*.01,smed:false,calib:false,samp:1,fault:-1,pm:false,tune:false,opt:false,out:0,A:null,P:null,Q:null},extra||{});
  S.objs.push(o);return o;
}
function build(tl,t,quiet){
  const c=check(tl,t.i,t.j);
  if(!c.ok){if(!quiet)toast(c.r,'bad');return false}
  if(!SBX())S.cash-=c.cost.cash;
  if(isSensor(tl)){c.o.sens[tl]=1;(c.o.cal||(c.o.cal={}))[tl]=0;NET=netAssign();if(!quiet)toast(seen(c.o,tl)?$t`${tname(c.o)} 裝好${SENS[tl].name}`:$t`${tname(c.o)} 裝好${SENS[tl].name}，但還沒連上網路（需要閘道器與機房）`,'good')}
  else if(MACH[tl]){makeMach(tl,t);if(!quiet)toast(SBX()&&S.sbx.instant?$t`${MACH[tl].name} 安裝完成`:$t`${MACH[tl].name} 開始安裝，下個月可以生產`,'good')}
  else if(tl==='road'){t.road=true;if(!quiet)buildCache()}
  else{S.objs.push({id:S.nid++,type:'fac',kind:tl,i:t.i,j:t.j,_born:time});if(!quiet)toast($t`${FAC[tl].name}完成`,'good')}
  if(quiet)return true;
  sfx(tl==='road'?'road':isSensor(tl)?'toggle':'build');if(!isSensor(tl))fxDust(t.i,t.j,elev(t),false);else fxSparkle(t.i,t.j,elev(t),18);
  if(!SBX())floatText(t.i+.5,t.j+.5,elev(t),`−${fmt(c.cost.cash,c.cost.cash<1?2:0)}M`,'#ffd36b');
  reindex();rebuildDrawables();updateHUD();save();
  return true;
}
function doBulldoze(t){
  const b=bullInfo(t);if(!b.ok){toast(b.r,'bad');return}
  if(b.o){
    if(!SBX())S.cash+=b.cash;
    S.objs=S.objs.filter(o=>o!==b.o);if(selected&&selected.o===b.o)closeInspector();
    if(!SBX())floatText(t.i+.5,t.j+.5,elev(t),`+${fmt(b.cash,1)}M`,'#8ff0b4');toast($t`已拆除 ${tname(b.o)}${SBX()?'':$t`，回收 ${b.cash}M`}`);
  }else if(b.road){t.road=false;buildCache()}
  sfx('bulldoze');fxDust(t.i,t.j,elev(t),true);
  reindex();rebuildDrawables();updateHUD();save();
}
function buyParcel(p){
  const c=parcelPrice(p);if(S.cash-c<-credit()){toast($t`資金與信用額度不足`,'bad');return}
  S.cash-=c;p.owned=true;toast($t`承租廠房 ${parcelName(p)}`,'good');
  const cx=p.px*PS+PS/2,cy=p.py*PS+PS/2;floatText(cx,cy,2,`−${c}M`,'#ffd36b');sfx('coin');fxSparkle(cx-.5,cy-.5,1,0);
  reindex();buildCache();updateHUD();save();
}
