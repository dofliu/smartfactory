// 智慧工廠 — 課程切換：雲端生產數據導論／順序控制與實習／自動控制與實習
'use strict';
const COURSES=[
  {id:'cloud',name:$t`雲端生產數據導論`,short:$t`雲端工廠`,icon:'i-data',col:'#3cc8e6',
    desc:$t`經營一座「看不見」的工廠：裝感測器、架閘道器與機房，用數據找出瓶頸、預知保養、守住資安。每回合一個月。`,
    topics:[$t`數據擷取`,$t`傳輸與頻寬`,$t`邊緣與雲端`,$t`數據品質`,$t`OEE`,$t`預知保養 AI`,$t`資安`]},
  {id:'plc',name:$t`順序控制與實習`,short:$t`PLC 實習`,icon:'i-ladder',col:'#3ccf6e',
    desc:$t`在實習台上用 PLC 階梯圖控制按鈕、指示燈、馬達、紅綠燈、輸送帶與氣壓缸。寫好程式按「執行」看設備動作，再用自動測試檢查。`,
    topics:[$t`AND／OR／NOT`,$t`自保持`,$t`互鎖`,$t`計時器`,$t`計數器`,$t`步進順序`,$t`分類輸送帶`]},
  {id:'pid',name:$t`自動控制與實習`,short:$t`PID 實習`,icon:'i-wave',col:'#ffb03b',
    desc:$t`調整控制器讓水箱液位、烤箱溫度、馬達轉速跟上設定值。看即時趨勢圖，再做步階測試，檢查超越量、安定時間與穩態誤差。`,
    topics:[$t`開迴路與閉迴路`,$t`ON-OFF`,$t`P 控制`,$t`PI 與積分飽和`,$t`PID 與雜訊`,$t`Ziegler–Nichols`]},
];
const COURSE_BY_ID=Object.fromEntries(COURSES.map(c=>[c.id,c]));
const COURSE_KEY='smartfactory:course';
let COURSE=null;
function loadCourse(){try{COURSE=localStorage.getItem(COURSE_KEY)}catch(e){}if(!COURSE_BY_ID[COURSE])COURSE=null}
function setCourse(id){COURSE=id;try{localStorage.setItem(COURSE_KEY,id)}catch(e){}}
const courseOf=L=>COURSE_BY_ID[L.course]||COURSES[0];
const courseLevels=id=>LEVELS.filter(l=>l.course===id);
function courseStars(id){const ls=courseLevels(id).filter(l=>!l.sandbox&&!l.tutorial);return {got:ls.reduce((s,l)=>s+((PROGRESS[l.id]||{}).stars||0),0),max:ls.length*3,done:ls.filter(l=>(PROGRESS[l.id]||{}).stars>0).length,n:ls.length}}

// ---------- 課程選單 ----------
function showCourses(){
  closeModal();tutStop();
  const el=$('#levels');
  el.innerHTML=`<div class="lv-wrap">
    <header class="lv-head"><div class="logo">${ic('i-factory')}</div><div><h1>${$t`智慧工廠`}</h1><p>${$t`選擇課程`}</p></div>
      ${I18N_READY?`<button class="btn" id="lvLang" data-silent="1">${LANG==='en'?$raw`中文`:'English'}</button>`:''}${ADMIN.visible?`<button class="btn" id="lvAdm">${$t`${ic('i-wrench')}管理介面`}</button>`:''}${S&&!S._backdrop?`<button class="btn" id="lvBack">${$t`${ic('i-arrow')}回到 ${LV.name}`}</button>`:''}</header>
    <div class="cs-grid">${COURSES.map(C=>{const st=courseStars(C.id);return `<article class="cs" style="--cc:${C.col}" data-c="${C.id}">
      <div class="cs-art"><img src="${courseArt(C.id)}" alt=""></div>
      <div class="lv-body"><div class="lv-top"><span class="cs-ic">${ic(C.icon)}</span><span class="lv-no">${C.short}</span>${COURSE===C.id?`<span class="pill info" style="margin-left:auto">${$t`目前課程`}</span>`:''}</div>
        <h3>${C.name}</h3><p>${C.desc}</p>
        <div class="lv-goals">${C.topics.map(t=>`<span>${t}</span>`).join('')}</div>
        <div class="cs-prog"><div class="hbar"><i style="width:${st.max?st.got/st.max*100:0}%"></i></div><span>${$t`${st.done}/${st.n} 關・${st.got} 顆星`}</span></div>
        <div class="lv-act"><button class="btn pri" data-pick="${C.id}">${$t`進入課程`}</button></div></div></article>`}).join('')}</div>
    <p class="lv-foot">${$t`三門課共用同一個進度紀錄；可以隨時從選單切換課程。`}</p></div>`;
  el.hidden=false;modalOpen=true;el.scrollTop=0;
  if($('#lvLang'))$('#lvLang').onclick=()=>setLang(LANG==='en'?'zh':'en');
  for(const b of el.querySelectorAll('[data-pick]'))b.onclick=()=>pickCourse(b.dataset.pick);
  const a=$('#lvAdm');if(a)a.onclick=()=>showAdmin();
  const bk=$('#lvBack');if(bk)bk.onclick=hideLevels;
}
function pickCourse(id){
  setCourse(id);sfx('click');
  // 第一次進雲端工廠：先走新手導引
  if(id==='cloud'&&!tutDone()&&!courseLevels('cloud').some(l=>PROGRESS[l.id])){startLevel('tutorial',true);return}
  showLevels();
}

// ---------- 課程與關卡縮圖 ----------
const ARTS={};
function thumbCanvas(){const cv=document.createElement('canvas');cv.width=360;cv.height=190;const c=cv.getContext('2d');const g=c.createLinearGradient(0,0,0,190);g.addColorStop(0,'#17313c');g.addColorStop(1,'#0c1a21');c.fillStyle=g;c.fillRect(0,0,360,190);return [cv,c]}
function courseArt(id){
  if(ARTS[id])return ARTS[id];
  if(id==='cloud'){ARTS[id]=levelThumb(LEVEL_BY_ID.blackbox);return ARTS[id]}
  // PLC 用一張裝飾用的階梯圖（不是任何一關的答案）
  const L=id==='plc'?{mode:'plc',sol:[{c:['X0','!X1','!C0'],o:'Y0',l:[0]},{c:['Y0']},{c:['^X2','M0'],o:'C0 K3'},{c:['T0','!M1'],o:'S M1'},{c:['M1'],o:'T0 K20'}]}:courseLevels(id).find(l=>l.no===4);
  ARTS[id]=modeThumb(L,true);return ARTS[id];
}
// PLC：畫出參考解答的階梯圖；PID：畫出參考參數的步階響應
function modeThumb(L,sol){
  const [cv,c]=thumbCanvas();
  c.font='600 12px "Barlow Condensed","Noto Sans TC",sans-serif';c.textBaseline='middle';
  if(L.mode==='plc'&&!sol){
    // 關卡卡片：只畫 I/O 配置（不洩漏答案）
    const io=Object.entries(L.io),ins=io.filter(([a])=>a[0]==='X'),outs=io.filter(([a])=>a[0]==='Y'),n=Math.max(ins.length,outs.length),rh=Math.min(30,150/n),y0=98-rh*(n-1)/2;
    c.strokeStyle='#5fd08a';c.lineWidth=2.4;c.beginPath();c.moveTo(178,y0-rh/2-6);c.lineTo(178,y0+rh*(n-1)+rh/2+6);c.moveTo(182,y0-rh/2-6);c.lineTo(182,y0+rh*(n-1)+rh/2+6);c.stroke();
    c.font='600 13px "Barlow Condensed","Noto Sans TC",sans-serif';
    const chip=(x,y,a,name,col,right)=>{c.fillStyle='rgba(255,255,255,.06)';c.fillRect(x,y-11,150,22);c.fillStyle=col;c.textAlign=right?'right':'left';c.fillText(a,right?x+144:x+6,y);c.fillStyle='#c8d6da';c.fillText(name.length>9?name.slice(0,9)+'…':name,right?x+118:x+32,y)};
    ins.forEach(([a,nm],k)=>chip(14,y0+k*rh,a,nm,'#7fe3a8',false));
    outs.forEach(([a,nm],k)=>chip(196,y0+k*rh,a,nm,'#ffb03b',true));
    c.fillStyle='#8fa7ae';c.textAlign='center';c.font='600 11px "Noto Sans TC",sans-serif';c.fillText($t`輸入`,89,14);c.fillText($t`輸出`,271,14);
    return cv.toDataURL();
  }
  if(L.mode==='plc'){
    const rows=parseSol(L.sol).rows.slice(0,6),n=rows.length,rh=Math.min(30,160/n),y0=95-rh*n/2+rh/2,x0=26,x1=334,cw=40;
    c.strokeStyle='#5fd08a';c.lineWidth=2.4;c.beginPath();c.moveTo(x0,y0-rh/2-4);c.lineTo(x0,y0+rh*(n-1)+rh/2+4);c.moveTo(x1,y0-rh/2-4);c.lineTo(x1,y0+rh*(n-1)+rh/2+4);c.stroke();
    rows.forEach((row,r)=>{const y=y0+r*rh,last=lastEl(row);c.strokeStyle='rgba(160,212,224,.55)';c.lineWidth=1.4;c.beginPath();c.moveTo(x0,y);c.lineTo(x1,y);c.stroke();
      row.c.forEach((el,k)=>{if(!el||el.k==='h')return;const x=x0+18+k*cw+cw/2;c.fillStyle='#17313c';c.fillRect(x-9,y-8,18,16);c.strokeStyle='#edf4f2';c.lineWidth=1.6;c.beginPath();c.moveTo(x-5,y-7);c.lineTo(x-5,y+7);c.moveTo(x+5,y-7);c.lineTo(x+5,y+7);if(el.k==='nc'){c.moveTo(x-6,y+6);c.lineTo(x+6,y-6)}c.stroke();
        c.fillStyle='#8fa7ae';c.textAlign='center';c.fillText(el.a,x,y-12)});
      row.l.forEach((v,b)=>{if(!v)return;const x=x0+18+b*cw;c.strokeStyle='rgba(160,212,224,.55)';c.beginPath();c.moveTo(x,y);c.lineTo(x,y+rh);c.stroke()});
      if(row.o){const x=x1-34;c.fillStyle='#17313c';c.fillRect(x-14,y-9,28,18);c.strokeStyle='#ffc541';c.lineWidth=1.8;c.beginPath();c.arc(x,y,8,Math.PI*.65,Math.PI*1.35);c.stroke();c.beginPath();c.arc(x,y,8,-Math.PI*.35,Math.PI*.35);c.stroke();c.fillStyle='#ffc541';c.textAlign='center';c.fillText(row.o.a,x,y-14)}});
  }else{
    const res=runScenario(L,Object.assign(pidDefaults(),L.ref||{})),H=res.hist,pl=PLANTS[L.plant],sc=L.scen;
    const lo=L.ylim?L.ylim[0]:pl.lo,hi=L.ylim?L.ylim[1]:pl.hi,X=t=>20+t/sc.dur*320,Y=v=>170-(v-lo)/(hi-lo)*150;
    c.strokeStyle='rgba(255,255,255,.07)';for(let k=0;k<=4;k++){c.beginPath();c.moveTo(20,Y(lo+(hi-lo)*k/4));c.lineTo(340,Y(lo+(hi-lo)*k/4));c.stroke()}
    const line=(f,col,lw,d)=>{c.strokeStyle=col;c.lineWidth=lw;c.setLineDash(d||[]);c.beginPath();H.forEach((p,k)=>{k?c.lineTo(X(p.t),f(p)):c.moveTo(X(p.t),f(p))});c.stroke();c.setLineDash([])};
    line(p=>170-p.mv/100*150,'rgba(255,176,59,.7)',1.4);line(p=>Y(p.sv),'#9fb3bd',1.4,[6,4]);line(p=>Y(p.pv),'#4fd1ff',2.6);
    c.fillStyle='#edf4f2';c.textAlign='left';c.fillText(pl.name+'・'+PID_MODES[(L.ref||{}).mode||'p'],24,22);
  }
  return cv.toDataURL();
}

// ---------- 實習關卡：簡報、結果、選單項目 ----------
function modeBriefHTML(L){
  if(L.mode==='plc'){
    const io=Object.entries(L.io||{});
    return `<h4>${$t`I/O 配置表`}</h4><div class="iot">${io.map(([a,n])=>`<div class="${a[0]==='X'?'in':'out'}"><b>${a}</b><span>${n}</span></div>`).join('')}</div>
      <h4>${$t`自動測試項目`}</h4><ul class="steps">${L.tests.map(t=>`<li><span>${t.name}</span></li>`).join('')}</ul>
      <p style="font-size:12.5px">${$t`操作：點階梯圖的格子放接點、點右邊放輸出；格子下方的小橫槓是並聯連線。按「執行」後可以在操作面板按按鈕、看設備動作；按「自動測試」檢查程式。全部通過兩顆星，列數不超過參考解答 ${L.par} 列三顆星。`}</p>`;
  }
  const u=PLANTS[L.plant].unit;
  return `<h4>${$t`測試規格`}</h4><ul class="steps">${L.specs.map(s=>`<li><span>${SPEC_DEF[s.k].name} ≤ ${s.max} ${unitOf(SPEC_DEF[s.k].unit)}${s.bonus?$t`（加分）`:''}</span></li>`).join('')}</ul>
    <p style="font-size:12.5px">${$t`操作：選控制模式、拖拉參數，即時看趨勢圖（藍線 PV、虛線 SV、橘線 MV）。可以改設定值、加上干擾、調整模擬速度。準備好了按「步階測試」，用固定情境量測規格：主要規格全部達成兩顆星，連加分規格也達成三顆星。單位：${u}。`}</p>`;
}
function showModeResult(stars,msg){
  const C=courseOf(LV),next=courseLevels(LV.course).find(l=>l.no===LV.no+1),open=next&&levelOpen(next);
  const html=`<div class="evhead"><div class="evicon tone-good">${ic('i-star')}</div><div><div class="sub">${C.name}・${$t`第 ${LV.no} 關`}</div><h2>${$t`${LV.name}・過關！`}</h2></div></div>
    <div class="stars big" aria-label="${$t`${stars} 顆星`}">${[0,1,2].map(k=>`<svg class="ic ${k<stars?'on':''}"><use href="#i-star"/></svg>`).join('')}</div>
    <p>${msg}</p>
    <div class="mfoot"><button class="btn" id="rLv">${$t`關卡選單`}</button><button class="btn" id="rStay">${$t`繼續調整`}</button>${next?`<button class="btn pri" id="rNext" ${open?'':'disabled'}>${$t`下一關：${next.name}`}</button>`:''}</div>`;
  openModal(html,'',true);
  $('#rLv').onclick=()=>{closeModal();showLevels()};
  $('#rStay').onclick=closeModal;
  const n=$('#rNext');if(n)n.onclick=()=>startLevel(next.id,false);
}
// 參考解答（過關後或管理員才看得到）
function showReference(){
  const L=LV;
  if(L.mode==='plc'){
    const html=`<div class="evhead"><div class="evicon tone-neutral">${ic('i-ladder')}</div><div><div class="sub">${L.name}</div><h2>${$t`參考解答`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
      <img class="ref-img" src="${modeThumb(L,true)}" alt="${$t`參考解答階梯圖`}"><p>${$t`參考解答用了 ${L.par} 列。載入後會覆蓋目前的階梯圖。`}</p>
      <div class="mfoot"><button class="btn" id="rfN">${$t`取消`}</button><button class="btn pri" id="rfY">${$t`載入參考解答`}</button></div>`;
    openModal(html,'',true);$('#mX').onclick=$('#rfN').onclick=closeModal;
    $('#rfY').onclick=()=>{S.prog=parseSol(L.sol);save();closeModal();plcPanel()};
  }else{
    const r=L.ref,html=`<div class="evhead"><div class="evicon tone-neutral">${ic('i-wave')}</div><div><div class="sub">${L.name}</div><h2>${$t`參考參數`}</h2></div><button class="xbtn" id="mX" style="align-self:flex-start">${ic('i-x')}</button></div>
      <img class="ref-img" src="${modeThumb(L)}" alt="${$t`參考參數的步階響應`}">
      <p>${PID_MODES[r.mode]}：${MODE_PRM[r.mode].map(k=>`${PRM_DEF[k].name} ${r[k]}`).join('、')}${r.aw?$t`、積分防飽和`:''}</p>
      <div class="mfoot"><button class="btn" id="rfN">${$t`取消`}</button><button class="btn pri" id="rfY">${$t`套用參考參數`}</button></div>`;
    openModal(html,'',true);$('#mX').onclick=$('#rfN').onclick=closeModal;
    $('#rfY').onclick=()=>{Object.assign(S.pid,r);save();closeModal();pidReset()};
  }
}
// 鏡頭：實習台放在面板以外的空間
function centerOnRig(){
  const o=RIG_ORIGIN(),b=(LV.rig&&LV.rig.bench)||[7,3],mid=iso(o[0]+b[0]/2,o[1]+b[1]/2,1.6);
  const phone=W<760,pw=phone?0:Math.min(500,W*.48),ph=phone?H*.5:0,aw=W-pw-40,ah=H-ph-150;
  const sw=(b[0]+b[1])*TW/2,sh=(b[0]+b[1])*TH/2+90;
  cam.z=clamp(Math.min(aw/sw,ah/sh),.5,2.4);
  cam.x=mid[0]+pw/2/cam.z;cam.y=mid[1]+(ph/2-20)/cam.z;
}
