// 智慧工廠 — 常數、機台、感測器、設施、隨機數
'use strict';
// ================= constants =================
// 地圖邊長 N 依關卡而定（必須是廠房區塊邊長 PS 的倍數），由 setLevel() 設定
let N=18, NP=3;
const TW=64, TH=32, HZ=12, PS=6, BASE=-2.2;
const CREW_PAY=.18, CREW_HIRE=.3, START_YEAR=2027, DAYS=30;
const $=s=>document.querySelector(s);
const VR=Math.random.bind(Math); // visual-only randomness
const GR=()=>(window.__grand||Math.random)(); // game-logic randomness (seedable for replays)
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const iso=(x,y,h=0)=>[(x-y)*TW/2,(x+y)*TH/2-h*HZ];
const sv=(a,b)=>[(a-b)*TW/2,(a+b)*TH/2];
const P3=(a,b,z)=>{const s=sv(a,b);return [s[0],s[1]-z]};
const norm=v=>{const l=Math.hypot(v[0],v[1]);return [v[0]/l,v[1]/l]};
const NE=norm([0.32,1]), SW=[-NE[0],-NE[1]];
// 季節只用來決定背景音樂與畫面氣氛；每回合是一個月
const SEASONS=[
  {q:'Q1',name:$t`冬`,label:$t`年初接單旺季`,dir:NE,wind:1},
  {q:'Q2',name:$t`春`,label:$t`梅雨・潮濕`,dir:NE,wind:.9},
  {q:'Q3',name:$t`夏`,label:$t`高溫・用電尖峰`,dir:SW,wind:.8},
  {q:'Q4',name:$t`秋`,label:$t`年底趕貨`,dir:NE,wind:1},
];
// 製程站別：每一關的產品依序經過 route 上的站別
const STAGES={
  cut:{name:$t`機械加工`,short:$t`加工`},
  form:{name:$t`射出成型`,short:$t`成型`},
  asm:{name:$t`組裝`,short:$t`組裝`},
  qc:{name:$t`品質檢測`,short:$t`檢測`},
  pack:{name:$t`包裝`,short:$t`包裝`},
};
// 機台：rate 每月標準產能（件）、cash 購置（百萬元）、om 每月保養費、build 安裝月數
const MACH={
  cnc:{name:$t`CNC 加工中心`,short:'CNC',stage:'cut',rate:2400,cash:12,om:.25,build:1,col:'#e9eef0'},
  mold:{name:$t`射出成型機`,short:$t`射出`,stage:'form',rate:3000,cash:14,om:.3,build:1,col:'#dfe7ea'},
  robot:{name:$t`機械手臂組裝站`,short:$t`手臂`,stage:'asm',rate:3200,cash:9,om:.2,build:1,col:'#f2b632'},
  aoi:{name:$t`AOI 視覺檢測`,short:'AOI',stage:'qc',rate:5200,cash:7,om:.12,build:1,col:'#e9eef0',aoi:true},
  pack:{name:$t`自動包裝機`,short:$t`包裝`,stage:'pack',rate:6000,cash:6,om:.12,build:1,col:'#d9e4e8'},
};
// 感測器：裝在機台上，經閘道器送到機房後才「看得到」
// data：每月資料量（GB，標準取樣率）；reveal：看得到哪一種隱藏狀態
const SENS={
  cnt:{name:$t`計數感測器`,short:$t`計數`,cash:.15,data:.6,col:'#3d8fd1',reveal:$t`產量、小停機與節拍：看得到效能損失，可以「調校參數」`},
  vib:{name:$t`振動感測器`,short:$t`振動`,cash:.35,data:3,col:'#f08a24',reveal:$t`軸承與主軸的健康度：故障前會出現預警，可以預知保養`},
  temp:{name:$t`溫度感測器`,short:$t`溫度`,cash:.2,data:.8,col:'#d9483b',reveal:$t`製程溫度穩定度：看得到不良率，可以「製程優化」`},
};
// 取樣率（第 2 關起可調）：資料量倍數與振動預警提早的程度
const SAMPLE=[
  {name:$t`低`,mul:.4,warn:40,desc:$t`每分鐘一筆・資料量 ×0.4・健康度低於 40% 才看得出異常`},
  {name:$t`標準`,mul:1,warn:55,desc:$t`每秒一筆・資料量 ×1・健康度低於 55% 出現預警`},
  {name:$t`高`,mul:2.5,warn:70,desc:$t`每秒數百筆波形・資料量 ×2.5・健康度低於 70% 就能預警`},
];
const FAC={
  gw:{name:$t`IoT 閘道器`,icon:'i-gw',cash:1.2,up:.05,range:4.5,cap:12,desc:$t`收集 4.5 格內機台的感測數據，每月頻寬 12 GB；超過的數據會遺失。要在機房 10 格內才連得上網路。`},
  srv:{name:$t`機房・邊緣伺服器`,icon:'i-srv',cash:6,up:.3,range:10,desc:$t`工廠的數據中心：儲存數據、跑看板。10 格內的閘道器可以接上。`},
  egw:{name:$t`邊緣閘道器`,icon:'i-chip',cash:3.5,up:.1,range:4.5,cap:12,edge:true,desc:$t`和 IoT 閘道器一樣收集 4.5 格內的數據，但先在現場做特徵擷取：振動波形只上傳特徵值（資料量 ×0.2）、溫度 ×0.5，計數不變。要在機房 10 格內。`},
  ntp:{name:$t`時間同步伺服器`,icon:'i-clock',cash:2,up:.05,desc:$t`讓所有感測器與閘道器的時鐘一致（NTP／PTP）。沒有它，不同機台的數據時間對不起來，數據品質下降。`},
  fw:{name:$t`工控防火牆`,icon:'i-shield',cash:4,up:.15,range:7,desc:$t`網路分段：7 格內的閘道器、邊緣閘道器與機房受到保護，勒索軟體無法從辦公網路擴散進來。`},
  mes:{name:$t`製造執行系統 MES`,icon:'i-mes',cash:8,up:.4,desc:$t`把訂單、排程與機台數據串起來：排程最佳化讓所有機台效能 +4%，客戶稽核時隨時交得出生產履歷。要在機房 10 格內。`},
  ware:{name:$t`備品倉`,icon:'i-ware',cash:2,up:.1,desc:$t`備品庫容 +10 件。`},
  road:{name:$t`物流走道`,icon:'i-road',cash:.1,up:0,desc:$t`堆高機與物料車通行。機台 1 格內沒有走道時，物料要人工搬運，效能 −15%。`},
};
// 第 3 關起：每座機房每月可儲存的資料量、雲端儲存費（百萬元/GB）、邊緣閘道器的壓縮比
const SRV_STORE=20, CLOUD_GB=.05, EDGE_COMP={cnt:1,vib:.2,temp:.5};
// 第 6 關：預知保養模型的警報靈敏度（門檻越低越敏感：誤報多、漏報少）
const AI_SENS=[{name:$t`保守`,thr:.3,desc:$t`只在很確定時警報：誤報少，但容易漏掉故障`},{name:$t`平衡`,thr:.17,desc:$t`誤報與漏報取得平衡`},{name:$t`敏感`,thr:.09,desc:$t`有一點跡象就警報：很少漏掉，但常常白做保養`}];
// 維護策略
const POLICY=[
  {name:$t`事後維修`,cost:.6,desc:$t`壞了才修：保養費最低，但故障停機最多`},
  {name:$t`定期保養`,cost:1,desc:$t`每季所有機台停機保養一次：故障少，但會保養到還很健康的機台`},
  {name:$t`預知保養`,cost:.9,desc:$t`有振動數據的機台在出現預警時才保養；沒有數據的機台仍是壞了才修`},
];
// 故障類型：cost 維修費、spare 需要的備品
const FAULTS=[
  {n:$t`主軸軸承損壞`,cost:2.4,w:2,spare:1},
  {n:$t`伺服馬達過熱`,cost:1.6,w:2},
  {n:$t`氣壓夾具洩漏`,cost:.6,w:3},
  {n:$t`控制器當機`,cost:.4,w:3},
  {n:$t`刀具崩刃`,cost:.8,w:2,spare:1},
];
const TNAME={floor:$t`廠房地坪`,yard:$t`廠區空地`,grass:$t`綠地`,lot:$t`停車場`};
// 財務：每件售價、每件原料成本（百萬元）
const PRICE=.0025, MATERIAL=.0009;

// ================= rng / noise =================
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function makeNoise(R){
  const g=new Float32Array(4096);for(let k=0;k<4096;k++)g[k]=R();
  const v=(a,b)=>g[(a&63)+(b&63)*64], sm=t=>t*t*(3-2*t);
  const f=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),u=sm(x-xi),w=sm(y-yi);return lerp(lerp(v(xi,yi),v(xi+1,yi),u),lerp(v(xi,yi+1),v(xi+1,yi+1),u),w)};
  return (x,y)=>f(x,y)*.62+f(x*2.1+17.3,y*2.1+9.1)*.28+f(x*4.3+5.7,y*4.3+31.2)*.10;
}
