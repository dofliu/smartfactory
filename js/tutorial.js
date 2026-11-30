// 智慧工廠 — 新手導引：幫黑盒子產線接上第一顆感測器、閘道器與機房，看到數據並用數據改善
'use strict';
const TUT_KEY='smartfactory:tutDone';
const TUT={on:false,i:0,gwTile:null,srvTile:null,turn0:0,cam:null,adv:0};
const tutDone=()=>{try{return localStorage.getItem(TUT_KEY)==='1'}catch(e){return false}};
function tutMarkDone(){try{localStorage.setItem(TUT_KEY,'1')}catch(e){}PROGRESS.tutorial={stars:3,grade:'S',at:Date.now()};saveProgress()}
const okSoft=r=>!r||/資金|技術員|cash|technician/i.test(r);
const tutCNC=()=>MACHS.find(o=>o.kind==='cnc');
// 建議的閘道器位置：範圍內機台最多、離機台群中心最近
function tutPickGw(){
  let best=null,bs=-1e9;
  for(const t of S.tiles){if(!parcelAt(t.i,t.j).owned||t.t!=='floor'||t.road||t.o||!okSoft(check('gw',t.i,t.j).r))continue;
    const n=MACHS.filter(o=>Math.hypot(o.i-t.i,o.j-t.j)<=FAC.gw.range).length,cx=MACHS.reduce((a,o)=>a+o.i,0)/MACHS.length,cy=MACHS.reduce((a,o)=>a+o.j,0)/MACHS.length;
    const s=n*10-Math.hypot(t.i-cx,t.j-cy);if(s>bs){bs=s;best=t}}
  return best?[best.i,best.j]:null;
}
// 建議的機房位置：離閘道器 3～6 格的空地
function tutPickSrv(){
  const g=facsOf('gw')[0];let best=null,bs=-1e9;
  for(const t of S.tiles){if(!parcelAt(t.i,t.j).owned||t.t!=='floor'||t.road||t.o||!okSoft(check('srv',t.i,t.j).r))continue;
    const d=g?Math.hypot(t.i-g.i,t.j-g.j):5;if(d>FAC.srv.range)continue;const s=-Math.abs(d-4)-(t.j>g.j?0:.5);if(s>bs){bs=s;best=t}}
  return best?[best.i,best.j]:null;
}
const confirmOpen=()=>!$('#confirm').hidden&&preview;
const TUT_STEPS=[
  {t:$t`歡迎來到智慧工廠`,x:$t`這是一條小產線：CNC 加工 → 機械手臂組裝 → 包裝。但它是個黑盒子：你只知道每個月出貨幾件，不知道哪台機台出了問題。接下來幫它接上數據。`,btn:$t`開始`},
  {t:$t`工廠營運面板`,x:$t`右上角是工廠的營運數據：OEE、良品產量、稼動率、效能、良率。現在什麼都還看不到。`,el:'#kpi',btn:$t`知道了`,enter:()=>{if(kpiCollapsed)$('#kpiHead').click()}},
  {t:$t`裝上感測器`,x:$t`點下方的「數據」。感測器、閘道器與機房都在這裡。`,el:'.cat[data-cat="data"]',ok:()=>cat==='data',enter:()=>{if(W<700&&!kpiCollapsed)$('#kpiHead').click()}},
  {t:$t`選擇計數感測器`,x:$t`點「計數感測器」。它會記錄每一件產品和每一次停機，看得出機台的效能損失。`,el:'.item[data-k="cnt"]',ok:()=>tool==='cnt'},
  {t:$t`裝在 CNC 上`,x:$t`點閃爍的 CNC 加工中心，下方出現確認列後按「安裝」。`,tile:()=>{const o=tutCNC();return o?[o.i,o.j]:null},el2:'#cOk',ok:()=>{const o=tutCNC();return !!(o&&o.sens.cnt)}},
  {t:$t`選擇 IoT 閘道器`,x:$t`感測器的數據要先送到閘道器。點「IoT 閘道器」。`,el:'.item[data-k="gw"]',ok:()=>tool==='gw'},
  {t:$t`放在機台旁邊`,x:$t`點閃爍的格子：它離機台都在 4.5 格內。確認列會顯示範圍內有幾台機台，再按「建造」。`,tile:()=>TUT.gwTile,el2:'#cOk',ok:()=>facsOf('gw').length>0,enter:()=>{TUT.gwTile=tutPickGw()}},
  {t:$t`選擇機房`,x:$t`閘道器要接到機房（邊緣伺服器），數據才存得下來、看得到。點「機房・邊緣伺服器」。`,el:'.item[data-k="srv"]',ok:()=>tool==='srv',enter:()=>{TUT.srvTile=tutPickSrv()}},
  {t:$t`蓋好機房`,x:$t`點閃爍的格子，按「建造」。完成後，你會看到數據封包從機台飛向閘道器、再飛進機房。`,tile:()=>TUT.srvTile,el2:'#cOk',ok:()=>facsOf('srv').length>0},
  {t:$t`誰有數據？`,x:$t`點左邊的「數據」圖層。綠色的機台數據有送到機房，灰色的還是黑盒子。`,el:'.lay[data-ov="data"]',ok:()=>overlay==='data',enter:()=>setCat('inspect')},
  {t:$t`推進一個月`,x:$t`按「結束本月」。這個月 CNC 的每一件產品、每一次停機都會被記錄下來。`,el:'#next',ok:()=>S.turn>TUT.turn0,enter:()=>{TUT.turn0=S.turn}},
  {t:$t`月報`,x:$t`這是月報：良品產量、OEE、數據覆蓋率與財務都在這裡。看完按下方按鈕繼續。`,el:'#rGo',ok:()=>!modalOpen},
  {t:$t`看看 CNC 的數據`,x:$t`點一下 CNC。有了計數數據，就看得到它的稼動率、效能與 OEE；其他還沒裝感測器的地方仍然是「?」。`,tile:()=>{const o=tutCNC();return o?[o.i,o.j]:null},ok:()=>!!(selected&&selected.o&&selected.o===tutCNC()),enter:()=>{setOverlay(null);setCat('inspect')}},
  {t:$t`用數據改善`,x:$t`數據顯示這台 CNC 效能偏低：小停機太多、節拍變慢。按「調校參數」，下個月技術員就會依數據調整。`,el:'#iTune',ok:()=>{const o=tutCNC();return !!(o&&o.tune)}},
  {t:$t`完成！`,x:$t`你已經走完「感測器 → 閘道器 → 機房 → 看數據 → 改善」的完整流程。第 1 關「黑盒子工廠」有更多機台、振動與溫度感測器，還有會故障的機台，去試試吧！`,final:true},
];
function tutStart(){TUT.on=true;TUT.i=0;TUT.gwTile=tutPickGw();TUT.srvTile=null;closeModal();tutShow()}
function tutStop(){TUT.on=false;for(const id of['#coach','#spot','#tapHint'])$(id).hidden=true}
function tutShow(){
  const st=TUT_STEPS[TUT.i],n=TUT_STEPS.length;
  if(st.enter)st.enter();
  const el=$('#coach');
  el.innerHTML=`<div class="coach-in"><div class="coach-ic">${ic(st.final?'i-star':'i-factory')}</div><div class="coach-tx"><div class="coach-step">${$t`新手導引 ${TUT.i+1} / ${n}`}</div><b>${st.t}</b><p>${st.x}</p></div></div>
    <div class="coach-dots">${TUT_STEPS.map((_,k)=>`<i class="${k<TUT.i?'done':k===TUT.i?'now':''}"></i>`).join('')}</div>
    <div class="coach-ft">${st.final?`<button class="btn sm" id="tutFree">${$t`留在這裡練習`}</button><button class="btn sm" id="tutLv">${$t`關卡選單`}</button><button class="btn sm pri" id="tutL1">${$t`前往第 1 關`}</button>`
      :`<button class="btn sm" id="tutSkip">${$t`跳過導引`}</button>${st.btn?`<button class="btn sm pri" id="tutNext">${st.btn}</button>`:`<span class="coach-wait">${$t`完成上面的動作後自動繼續`}</span>`}`}</div>`;
  el.hidden=false;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
  const nx=$('#tutNext');if(nx)nx.onclick=tutNext;
  const sk=$('#tutSkip');if(sk)sk.onclick=()=>{tutMarkDone();tutStop();toast($t`已跳過導引，隨時可以從選單重新播放`)};
  if(st.final){tutMarkDone();sfx('win');
    $('#tutFree').onclick=tutStop;$('#tutLv').onclick=()=>{tutStop();showLevels()};$('#tutL1').onclick=()=>{tutStop();startLevel('blackbox',false)}}
  const tg=st.tile&&st.tile();
  if(tg){ // 把目標格移到提示框與下方面板之間的空白處
    tutPlaceCoach(true);
    const w=iso(tg[0]+.5,tg[1]+.5,elev(tile(tg[0],tg[1]))),z1=Math.max(cam.z,1.05);
    const top=el.getBoundingClientRect().bottom,bot=$('#bottom').getBoundingClientRect().top,yMid=(top+bot)/2;
    TUT.cam={x0:cam.x,y0:cam.y,z0:cam.z,x1:w[0],y1:w[1]-(yMid-H/2)/z1,z1,t0:performance.now()}}
}
function tutPlaceCoach(top){const co=$('#coach');if(top){co.style.bottom='auto';co.style.top=Math.max(12,$('#top').getBoundingClientRect().bottom+10)+'px'}else{co.style.top='auto';co.style.bottom=Math.max(12,H-$('#bottom').getBoundingClientRect().top+10)+'px'}}
function tutNext(){TUT.adv=0;TUT.i=Math.min(TUT.i+1,TUT_STEPS.length-1);tutShow()}
function tutRect(st){
  const pad=6;
  const sel=st.el2&&confirmOpen()?st.el2:(st.tile?null:st.el);
  if(sel){const e=$(sel);if(!e||!e.getClientRects().length)return null;let r=e.getBoundingClientRect();if(!r.width)return null;
    if(r.bottom>H-4||r.top<4||r.right>W-2||r.left<2){e.scrollIntoView({block:r.bottom>H-4||r.top<4?'center':'nearest',inline:'center'});r=e.getBoundingClientRect()} /* 目標在捲動區外（包含建造列左右捲動）時捲進畫面 */
    return {x:r.left-pad,y:r.top-pad,w:r.width+pad*2,h:r.height+pad*2,r:14}}
  const tg=st.tile&&st.tile();if(!tg)return null;
  const t=tile(tg[0],tg[1]),p=iso(tg[0]+.5,tg[1]+.5,elev(t)),sx=(p[0]-cam.x)*cam.z+W/2,sy=(p[1]-cam.y)*cam.z+H/2,w=TW*cam.z*.95,h=TH*cam.z*.95;
  return {x:sx-w/2-pad,y:sy-h/2-pad,w:w+pad*2,h:h+pad*2,r:999,tile:true};
}
function tutUpdate(){
  if(!TUT.on)return;
  const st=TUT_STEPS[TUT.i];
  if(TUT.cam){const k=Math.min(1,(performance.now()-TUT.cam.t0)/700),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;cam.x=lerp(TUT.cam.x0,TUT.cam.x1,e);cam.y=lerp(TUT.cam.y0,TUT.cam.y1,e);cam.z=lerp(TUT.cam.z0,TUT.cam.z1,e);if(k>=1)TUT.cam=null}
  const sp=$('#spot'),hint=$('#tapHint'),co=$('#coach');
  if(CINE.on){co.hidden=sp.hidden=hint.hidden=true;return}co.hidden=false;
  const r=st.final?null:tutRect(st);
  if(r){Object.assign(sp.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',borderRadius:r.r+'px'});sp.hidden=false;
    hint.hidden=false;hint.style.left=(r.x+r.w/2)+'px';hint.style.top=(r.y+(r.tile?r.h*.2:r.h*.55))+'px';}
  else{sp.hidden=true;hint.hidden=true}
  // 提示框擺在目標的另一側，避免擋住；地圖格子的步驟固定放上方
  tutPlaceCoach(!r||!!st.tile||r.y+r.h/2>=H*.5);
  if(st.ok&&st.ok()){if(!TUT.adv)TUT.adv=performance.now();else if(performance.now()-TUT.adv>380){sfx('coin');tutNext()}}
  else TUT.adv=0;
}
