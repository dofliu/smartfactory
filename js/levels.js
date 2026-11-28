// 智慧工廠 — 關卡定義與地圖生成
'use strict';
// ================= 目標 =================
const lastN=(k,n=3)=>{const a=S.hist.slice(-n).filter(h=>h[k]!=null);return a.length?a.reduce((s,h)=>s+h[k],0)/a.length:0};
const GOAL_DEF={
  oee3:{name:$t`近三月平均 OEE`,unit:'%',val:()=>lastN('oee')*100},
  out3:{name:$t`近三月平均良品產量`,unit:$t`件/月`,val:()=>lastN('good')},
  cov:{name:$t`數據覆蓋率`,unit:'%',val:()=>coverage()*100},
  loss3:{name:$t`近三月數據遺失率`,unit:'%',val:()=>S.hist.length?lastN('loss')*100:100,lower:true},
  cash:{name:$t`期末現金`,unit:'M',val:()=>S.cash},
};
function evalGoals(){return (LV.goals||[]).map(g=>{const d=GOAL_DEF[g.k],v=d.val();return {g,d,v,met:d.lower?v<=g.t:v>=g.t}})}
// 評等：全部達成且現金為正 S；全部達成 A；達成 3/4 以上 B；一半以上 C；其餘 D；破產 F
function gradeOf(){
  if(S.over==='bankrupt')return {grade:'F',stars:0};
  const r=evalGoals(),met=r.filter(x=>x.met).length,n=r.length||1;
  const grade=met===n?(S.cash>=0?'S':'A'):met>=n*.75?'B':met>=n*.5?'C':'D';
  return {grade,stars:{S:3,A:2,B:2,C:1,D:0}[grade]};
}

// ================= 關卡 =================
// route：產品經過的站別；machs／facs：可以蓋的設備；own：起始廠房區塊 [px,py] 或 'all'
// mod：難度旋鈕（fault 故障率倍數）；sampling：是否開放調整取樣率（第 2 關起）
const DEF_MACHS=['cnc','robot','aoi','pack'], DEF_FACS=['gw','srv','ware','road'];
const LEVELS=[
  {id:'tutorial',no:0,name:$t`新手導引`,tag:$t`一步一步教`,diff:0,tutorial:true,noEvents:true,
    desc:$t`幫一條「看不見」的產線裝上第一顆感測器、接上閘道器與機房，看數據開始流進看板。大約 3 分鐘。`,
    map:{gen:'factory',N:12,seed:4242},own:[[0,0],[1,0],[0,1],[1,1]],start:{cash:20,crews:1,demand:4000},turns:null,goals:[],
    route:['cut','asm','pack'],machs:['cnc','robot','pack'],facs:['gw','srv'],mod:{fault:0},setup:'tutorial',
    learn:[$t`機台本身不會告訴你它出了什麼問題`,$t`感測器 → 閘道器 → 機房，三段都接通才看得到數據`,$t`看到數據之後才能對症下藥：調校參數`]},
  {id:'sandbox',no:0,name:$t`測試關卡`,tag:$t`自由建造`,diff:0,sandbox:true,
    desc:$t`資金無限、所有廠房與設備全開、沒有回合限制。可以任意擺設產線、手動觸發事件，實驗感測器、網路與維護策略。`,
    map:{gen:'factory',N:24,seed:2027},own:'all',start:{cash:99999,crews:20,spares:50,demand:12000},turns:null,goals:[],
    route:['cut','asm','qc','pack'],machs:['cnc','mold','robot','aoi','pack'],facs:['gw','srv','ware','road'],sampling:true,
    learn:[$t`右上角「工具」可以觸發事件、一鍵完工或讓機台故障`,$t`打開「數據」圖層，看哪些機台有數據`,$t`不會破產，也不計成績`]},
  {id:'blackbox',no:1,name:$t`黑盒子工廠`,tag:$t`數據擷取`,diff:1,
    desc:$t`你接手一條沒有任何數據的產線：只知道每月出貨幾件，不知道為什麼停機、哪一站是瓶頸、哪台快壞了。裝上感測器、接好網路，用數據把產能拉上來。`,
    map:{gen:'factory',N:18,seed:1101},own:[[0,1],[1,1]],start:{cash:24,crews:2,spares:2,demand:5000},turns:12,setup:'blackbox',bayPrice:9,
    route:['cut','asm','pack'],machs:['cnc','robot','aoi','pack'],
    goals:[{k:'out3',t:4300},{k:'oee3',t:78},{k:'cov',t:80},{k:'cash',t:10}],
    learn:[$t`計數感測器找出效能損失（小停機、節拍變慢），振動感測器預警故障，溫度感測器找出不良`,$t`感測器要在閘道器 4.5 格內、閘道器要在機房 10 格內`,$t`產量由最慢的一站決定：先找出瓶頸再投資`]},
  {id:'network',no:2,name:$t`數據怎麼送`,tag:$t`傳輸與頻寬`,diff:2,
    desc:$t`新的射出成型產線，感測器都裝好了，但網路還沒規劃。閘道器頻寬有限，取樣率越高看得越早、資料量也越大。規劃網路、調好取樣率，讓數據不遺失。`,
    map:{gen:'factory',N:18,seed:2202},own:[[0,0],[1,0],[0,1],[1,1]],start:{cash:30,crews:2,spares:3,demand:6500,policy:0},turns:12,setup:'network',bayPrice:10,
    route:['form','asm','qc','pack'],machs:['mold','robot','aoi','pack'],sampling:true,
    goals:[{k:'out3',t:5600},{k:'oee3',t:72},{k:'cov',t:90},{k:'loss3',t:5}],
    learn:[$t`每台閘道器每月 12 GB：振動感測器資料量最大`,$t`取樣率越高，健康度還高時就能預警，但資料量也越大`,$t`閘道器超載或斷線時數據會遺失，預知保養也會跟著失靈`]},
];
const LEVEL_BY_ID=Object.fromEntries(LEVELS.map(l=>[l.id,l]));
let LV=LEVEL_BY_ID.blackbox;
const MOD_DEF={fault:1};
const MOD=k=>(LV.mod&&LV.mod[k]!=null)?LV.mod[k]:MOD_DEF[k];
const lvMachs=()=>LV.machs||DEF_MACHS;
const lvFacs=()=>LV.facs||DEF_FACS;
function setLevel(id){LV=LEVEL_BY_ID[id]||LEVEL_BY_ID.blackbox;N=LV.map.N;NP=N/PS}

// ================= 地圖生成 =================
const DIR4=[[1,0],[-1,0],[0,1],[0,-1]];
function newTile(i,j,t,h,v){return {i,j,t,h,v,road:false,o:0,tree:0}}
function makeParcels(S,own){
  S.parcels=[];for(let py=0;py<NP;py++)for(let px=0;px<NP;px++)S.parcels.push({px,py,owned:own==='all'||(Array.isArray(own)&&own.some(([a,b])=>a===px&&b===py))});
}
const MAPGEN={
  // 工廠：外圍一圈是廠區（綠地、樹、停車場），裡面是抬高的廠房地坪；每個區塊中間有一條橫向物流走道
  factory(S,P){
    const R=mulberry32(S.seed),T=[];
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const ring=i===0||j===0||i===N-1||j===N-1;
      let t='floor',h=1;
      if(ring){t=(j===N-1&&i>1&&i<N-3)?'lot':'grass';h=.45}
      T.push(newTile(i,j,t,h,R()));
    }
    S.tiles=T;
    for(const t of T){if(t.t!=='floor')continue;if((t.j%PS===3)||(t.i===2&&t.j<N-1))t.road=true}
    for(const t of T){if(t.t==='grass'&&t.i>0&&t.j>0&&R()<.5)t.tree=1+Math.floor(R()*2)} // 後側（被牆擋住）不種樹
    makeParcels(S,P.own);
  },
};

// ================= 關卡開局設定 =================
function placeMach(k,i,j,extra){const t=tile(i,j);if(!t||t.o||t.road)return null;const o=makeMach(k,t,Object.assign({state:'run',prog:1},extra));t.o=o.id;return o}
function placeFac(k,i,j){const t=tile(i,j);if(!t||t.o||t.road)return null;const o={id:S.nid++,type:'fac',kind:k,i,j};S.objs.push(o);t.o=o.id;return o}
const SETUPS={
  // 新手導引：一條三站的小產線，沒有任何感測器
  tutorial(){
    placeMach('cnc',4,2,{health:90,perfLoss:.2,qualLoss:.02});placeMach('cnc',5,2,{health:92,perfLoss:.08,qualLoss:.02});
    placeMach('robot',7,4,{health:95,perfLoss:.1,qualLoss:.01});placeMach('pack',9,2,{health:95,perfLoss:.06,qualLoss:.005});
  },
  // 第 1 關：兩台 CNC、一台手臂、一台包裝機；有一台 CNC 快壞了、手臂有嚴重的小停機（看不見）
  blackbox(){
    const y=PS+2;
    placeMach('cnc',3,y,{health:46,age:40,perfLoss:.09,qualLoss:.03});
    placeMach('cnc',4,y,{health:78,age:30,perfLoss:.07,qualLoss:.06});
    placeMach('robot',6,y+2,{health:82,age:26,perfLoss:.26,qualLoss:.012});
    placeMach('pack',8,y,{health:88,age:20,perfLoss:.06,qualLoss:.004});
  },
  // 第 2 關：射出成型線，每台都已經裝了感測器，但沒有閘道器與機房
  network(){
    const all={cnt:1,vib:1,temp:1};
    const spots=[['mold',3,2,{health:70,perfLoss:.12,qualLoss:.05}],['mold',4,2,{health:58,perfLoss:.08,qualLoss:.04}],['mold',3,4,{health:84,perfLoss:.1,qualLoss:.07}],
      ['robot',6,4,{health:80,perfLoss:.18,qualLoss:.01}],['robot',7,4,{health:66,perfLoss:.1,qualLoss:.012}],
      ['aoi',9,8,{health:90,perfLoss:.05,qualLoss:.005}],['pack',10,8,{health:85,perfLoss:.06,qualLoss:.004}],['mold',4,8,{health:75,perfLoss:.09,qualLoss:.05}]];
    for(const[k,i,j,x]of spots)placeMach(k,i,j,Object.assign({age:12,sens:Object.assign({},all)},x));
  },
};
