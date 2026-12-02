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
  dcost3:{name:$t`近三月平均數據成本`,unit:$t`M/月`,val:()=>S.hist.length?lastN('dcost'):99,lower:true},
  dq3:{name:$t`近三月平均數據品質`,unit:'%',val:()=>lastN('dq')*100},
  av3:{name:$t`近三月平均稼動率`,unit:'%',val:()=>lastN('A')*100},
  fwc:{name:$t`網路分段保護率`,unit:'%',val:()=>fwCoverage()*100},
};
function evalGoals(){return (LV.goals||[]).map(g=>{const d=GOAL_DEF[g.k],v=d.val();return {g,d,v,met:d.lower?v<=g.t:v>=g.t}})}
// 評等：全部達成且現金為正 S；全部達成 A；達成 3/4 以上 B；一半以上 C；其餘 D；破產 F
function gradeOf(){
  if(LV.mode)return S.result?{grade:S.result.grade,stars:S.result.stars}:{grade:'—',stars:0};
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
    route:['cut','asm','qc','pack'],machs:['cnc','mold','robot','aoi','pack'],facs:['gw','egw','srv','ntp','fw','mes','ware','road'],sampling:true,feat:true,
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
  {id:'edge',no:3,name:$t`邊緣還是雲端`,tag:$t`儲存與運算`,diff:2,
    desc:$t`振動感測器開到高取樣率，故障可以很早就看出來——但每台機台每月要送出 11 GB 的波形。機房每月只存得下 20 GB，閘道器也塞爆了。用邊緣運算在現場擷取特徵、決定哪些數據要上雲端，把數據成本壓下來。`,
    map:{gen:'factory',N:18,seed:3303},own:[[0,0],[1,0],[0,1],[1,1]],start:{cash:32,crews:2,spares:3,demand:7000,policy:2},turns:12,setup:'edge',bayPrice:10,
    route:['cut','asm','qc','pack'],machs:['cnc','robot','aoi','pack'],facs:['gw','egw','srv','ware','road'],sampling:true,feat:{cloud:true},
    goals:[{k:'loss3',t:5},{k:'cov',t:90},{k:'dcost3',t:2.2},{k:'oee3',t:78}],
    learn:[$t`每座機房每月只存得下 20 GB；多的數據要付費上雲端（每 GB 0.05M），不然就遺失`,$t`邊緣閘道器先在現場擷取特徵：振動資料量只剩兩成，又不必犧牲取樣率`,$t`調低取樣率最省錢，但振動預警會變晚，預知保養來不及`]},
  {id:'quality',no:4,name:$t`髒數據`,tag:$t`數據品質`,diff:3,
    desc:$t`這座工廠的感測器裝了一年多、從來沒校正過，時鐘也沒有同步，數據裡還常有異常值。預知保養一直誤報，大家開始不相信數據。把數據品質救回來，讓數據重新可信。`,
    map:{gen:'factory',N:18,seed:4404},own:[[0,0],[1,0],[0,1],[1,1]],start:{cash:26,crews:2,spares:3,demand:6800,policy:2},turns:12,setup:'quality',bayPrice:10,
    route:['cut','asm','qc','pack'],machs:['cnc','robot','aoi','pack'],facs:['gw','srv','ntp','ware','road'],sampling:true,feat:{dq:true},
    goals:[{k:'dq3',t:88},{k:'oee3',t:78},{k:'out3',t:6200},{k:'cash',t:10}],
    learn:[$t`數據品質＝完整（不缺值）＋準確（校正過）＋一致（時間同步）＋乾淨（沒有異常值）`,$t`感測器裝好 4 個月後開始漂移，要定期校正；時間同步伺服器讓各機台的時間對得起來`,$t`數據品質差時，預知保養會誤報（白做保養）也會漏報（來不及修）`]},
  {id:'bottleneck',no:5,name:$t`找出瓶頸`,tag:$t`OEE 與六大損失`,diff:3,
    desc:$t`五個站的長產線，訂單種類多、每個月要換線好幾次。產量卡在哪一站、損失花在哪裡？用計數數據把 OEE 拆成六大損失，從最大的那一塊開始改善。`,
    map:{gen:'factory',N:18,seed:5505},own:[[0,0],[1,0],[0,1],[1,1]],start:{cash:42,crews:3,spares:3,demand:7200,mix:7},turns:12,setup:'bottleneck',bayPrice:10,
    route:['cut','form','asm','qc','pack'],machs:['cnc','mold','robot','aoi','pack'],sampling:true,feat:{setup:true},
    goals:[{k:'out3',t:5600},{k:'oee3',t:68},{k:'cov',t:90},{k:'cash',t:10}],
    learn:[$t`六大損失：故障停機、換線調整、小停機、速度降低、製程不良、開機損失；五個站的良率會連乘，每站 97% 整條線只剩 86%`,$t`月報的柏拉圖（由大到小排列）告訴你先改善哪一項；沒有計數數據的機台只會算在「未量測」`,$t`換線損失大的機台可以導入快速換模（SMED）；瓶頸會移動，改善完要再找一次`]},
  {id:'ai',no:6,name:$t`預知保養 AI`,tag:$t`數據分析與模型`,diff:4,
    desc:$t`一批老機台，故障越來越頻繁。用振動數據訓練一個預測故障的模型——但模型需要足夠的歷史數據，而且要看過真正的故障才學得會。訓練好之後，還要決定警報要多敏感。`,
    map:{gen:'factory',N:18,seed:6606},own:[[0,0],[1,0],[0,1],[1,1]],start:{cash:32,crews:3,spares:4,demand:7200,policy:0},turns:12,setup:'ai',bayPrice:10,mod:{fault:1.5},
    route:['cut','asm','qc','pack'],machs:['cnc','robot','aoi','pack'],sampling:true,feat:{ai:true},
    goals:[{k:'av3',t:93},{k:'oee3',t:76},{k:'out3',t:6600},{k:'cash',t:10}],
    learn:[$t`訓練模型至少要 30 個「機台月」的振動數據，而且要經歷過 3 次以上真正的故障`,$t`混淆矩陣：命中（預警後保養）、誤報（白做保養）、漏報（沒預警就壞了）`,$t`警報越敏感漏報越少、誤報越多；數據越多，模型越準`]},
  {id:'secure',no:7,name:$t`智慧工廠`,tag:$t`系統整合與資安`,diff:5,
    desc:$t`工廠越聰明，被攻擊的代價也越高。把 MES 與機台數據整合起來提升效能，同時用防火牆做網路分段、做好備份——勒索軟體隨時可能從辦公網路擴散進來。`,
    map:{gen:'factory',N:24,seed:7707},own:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],start:{cash:40,crews:3,spares:4,demand:9000,policy:2},turns:12,setup:'secure',bayPrice:12,
    route:['cut','asm','qc','pack'],machs:['cnc','robot','aoi','pack'],facs:['gw','egw','srv','ntp','fw','mes','ware','road'],sampling:true,feat:{sec:true},
    goals:[{k:'out3',t:8400},{k:'oee3',t:78},{k:'fwc',t:100},{k:'cash',t:15}],
    learn:[$t`MES 把訂單、排程與機台數據串起來：所有機台效能 +4%，稽核隨時過關`,$t`工控防火牆做網路分段：7 格內的閘道器與機房受到保護`,$t`備份讓機房被加密時能很快還原；資安訓練降低被入侵的機率`]},
];
for(const l of LEVELS)l.course??='cloud';
const LEVEL_BY_ID=Object.fromEntries(LEVELS.map(l=>[l.id,l]));
// 其他課程的關卡（順序控制、自動控制）由各自的檔案加進來
function addLevels(arr){for(const l of arr){LEVELS.push(l);LEVEL_BY_ID[l.id]=l}}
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
  // 實驗室：一塊小地坪放實習設備，外圍一圈綠地，沒有走道
  lab(S,P){
    const R=mulberry32(S.seed),T=[];
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const ring=i===0||j===0||i===N-1||j===N-1;T.push(newTile(i,j,ring?'grass':'floor',ring?.45:1,R()))}
    S.tiles=T;for(const t of T)if(t.t==='grass'&&t.i>0&&t.j>0&&R()<.5)t.tree=1+Math.floor(R()*2);
    makeParcels(S,'all');
  },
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
// 依格子放一排機台（自動避開走道）
function placeRow(list,j0,i0,sens,extra){
  let i=i0;const out=[];
  for(const[k,x]of list){let t;while((t=tile(i,j0))&&(t.road||t.o||t.t!=='floor'))i++;const o=placeMach(k,i,j0,Object.assign({age:20,sens:Object.assign({},sens||{})},extra||{},x||{}));if(o)out.push(o);i++}
  return out;
}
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
  // 第 3 關：十台機台都裝了感測器、振動開高取樣率；一座機房、兩台一般閘道器（嚴重超載）
  edge(){
    const all={cnt:1,vib:1,temp:1},R=mulberry32(S.seed);
    const a=placeRow([['cnc'],['cnc'],['cnc'],['robot'],['robot']],2,3,all,{samp:2});
    const b=placeRow([['robot'],['aoi'],['aoi'],['pack'],['pack']],8,3,all,{samp:2});
    for(const o of[...a,...b])Object.assign(o,{health:70+R()*25,perfLoss:.06+R()*.06,qualLoss:.015+R()*.02});
    placeFac('srv',6,5);placeFac('gw',5,4);placeFac('gw',6,7);
  },
  // 第 4 關：感測器裝了一年多沒校正、沒有時間同步
  quality(){
    const all={cnt:1,vib:1,temp:1},R=mulberry32(S.seed);
    const a=placeRow([['cnc'],['cnc'],['cnc'],['robot'],['robot']],2,3,all);
    const b=placeRow([['robot'],['aoi'],['pack'],['pack']],8,3,all);
    for(const o of[...a,...b]){Object.assign(o,{health:62+R()*30,perfLoss:.05+R()*.08,qualLoss:.015+R()*.03});o.cal={cnt:14+Math.floor(R()*10),vib:14+Math.floor(R()*10),temp:14+Math.floor(R()*10)}}
    placeFac('srv',6,5);placeFac('gw',4,4);placeFac('gw',8,4);placeFac('gw',5,7);placeFac('gw',8,7);
  },
  // 第 5 關：五站產線，一半的機台有計數感測器，換線時間差異大
  bottleneck(){
    const R=mulberry32(S.seed);
    const a=placeRow([['cnc'],['cnc'],['cnc'],['mold'],['mold']],2,3,{});
    const b=placeRow([['mold'],['robot'],['robot'],['aoi'],['pack']],8,3,{});
    [...a,...b].forEach((o,k)=>{Object.assign(o,{health:72+R()*25,perfLoss:.05+R()*.12,qualLoss:.006+R()*.014,setup:.006+R()*.02});if(k%2===0)o.sens={cnt:1}});
    placeFac('srv',6,5);placeFac('gw',4,4);placeFac('gw',8,4);
  },
  // 第 6 關：老機台、振動感測器與網路都有，但還沒有模型
  ai(){
    const R=mulberry32(S.seed);
    const a=placeRow([['cnc'],['cnc'],['cnc'],['robot'],['robot']],2,3,{cnt:1,vib:1});
    const b=placeRow([['robot'],['aoi'],['pack'],['pack']],8,3,{cnt:1,vib:1});
    for(const o of[...a,...b])Object.assign(o,{age:60,health:45+R()*40,perfLoss:.04+R()*.05,qualLoss:.012+R()*.02});
    placeFac('srv',6,5);placeFac('gw',4,4);placeFac('gw',8,4);placeFac('gw',5,7);placeFac('gw',8,7);
  },
  // 第 7 關：比較大的工廠，網路完整但沒有任何防護
  secure(){
    const all={cnt:1,vib:1,temp:1},R=mulberry32(S.seed);
    const a=placeRow([['cnc'],['cnc'],['cnc'],['cnc'],['robot'],['robot'],['robot']],2,3,all);
    const b=placeRow([['aoi'],['aoi'],['pack'],['pack']],8,3,all);
    for(const o of[...a,...b])Object.assign(o,{health:70+R()*28,perfLoss:.05+R()*.06,qualLoss:.012+R()*.02});
    placeFac('srv',7,5);placeFac('egw',4,4);placeFac('egw',8,4);placeFac('egw',12,4);placeFac('egw',6,7);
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
