// 智慧工廠 — 關卡選單、過關紀錄
'use strict';
const PROG_KEY='smartfactory:progress';
let PROGRESS={};
function loadProgress(){try{PROGRESS=JSON.parse(localStorage.getItem(PROG_KEY)||'{}')||{}}catch(e){PROGRESS={}}}
function saveProgress(){try{localStorage.setItem(PROG_KEY,JSON.stringify(PROGRESS))}catch(e){}}
// 關卡結束時記錄最佳成績
function recordResult(){
  if(!S||S.sbx||S._backdrop)return;
  const {grade,stars}=gradeOf(),prev=PROGRESS[LV.id];
  if(!prev||stars>prev.stars||(stars===prev.stars&&'FDCBAS'.indexOf(grade)>'FDCBAS'.indexOf(prev.grade)))PROGRESS[LV.id]={stars,grade,at:Date.now()};
  saveProgress();
}
// 關卡是否開放：管理員設定 open / closed / seq（上一關拿到至少一顆星後開放）
function levelState(L){
  const st=(ADMIN.cfg.levels||{})[L.id]||(L.no<=1?'open':'seq');
  if(st==='open')return {open:true};
  if(st==='closed')return {open:false,why:$t`管理員尚未開放`};
  const prev=LEVELS.find(l=>l.course===L.course&&l.no===L.no-1&&!l.sandbox&&!l.tutorial);
  if(!prev)return {open:true};
  const pr=PROGRESS[prev.id];
  return pr&&pr.stars>0?{open:true}:{open:false,why:$t`完成「${prev.name}」後開放`};
}
const levelOpen=L=>levelState(L).open;

// ---------- 縮圖：用真正的地圖生成器畫一張小地圖 ----------
const THUMBS={};
const THUMB_COL={grass:'#6faa48',lot:'#59626a',floor:'#a9bdb8'};
function levelThumb(L){
  if(THUMBS[L.id])return THUMBS[L.id];
  if(L.mode)return THUMBS[L.id]=modeThumb(L);
  const keep={S,N,NP,LV,byId,MACHS,FACS,NET};
  const cvs=document.createElement('canvas');cvs.width=360;cvs.height=190;
  try{
    newState(L.id);
    const c=cvs.getContext('2d'),w=N*TW,h=N*TH+6*HZ,sc=Math.min(340/w,176/h);
    c.translate(180,8+5*HZ*sc);c.scale(sc,sc);
    for(let s=0;s<2*N-1;s++)for(let i=Math.max(0,s-N+1);i<=Math.min(N-1,s);i++){
      const t=tile(i,s-i),e=elev(t);
      const r=tile(i+1,s-i),l=tile(i,s-i+1),er=r?elev(r):-2.5,el=l?elev(l):-2.5;
      if(el<e)poly(c,[iso(i,s-i+1,e),iso(i+1,s-i+1,e),iso(i+1,s-i+1,el),iso(i,s-i+1,el)],'#8f9a9e');
      if(er<e)poly(c,[iso(i+1,s-i,e),iso(i+1,s-i+1,e),iso(i+1,s-i+1,er),iso(i+1,s-i,er)],'#76828a');
      topPath(c,i,s-i,e);const own=parcelAt(i,s-i).owned;c.fillStyle=t.road?'#6b7579':t.t==='floor'&&!own?'#7d8a8f':THUMB_COL[t.t];c.fill();
    }
    for(const p of S.parcels)if(p.owned){c.lineWidth=2.5/sc*.6;parcelOutline(c,p,'rgba(255,214,90,.95)',3,null)}
    for(const o of S.objs){const p=iso(o.i+.5,o.j+.5,1);c.fillStyle=o.type==='mach'?'#f2b632':'#3cc8e6';c.fillRect(p[0]-12,p[1]-30,24,30);c.strokeStyle='#21323a';c.lineWidth=3;c.strokeRect(p[0]-12,p[1]-30,24,30)}
  }finally{S=keep.S;N=keep.N;NP=keep.NP;LV=keep.LV;byId=keep.byId;MACHS=keep.MACHS;FACS=keep.FACS;NET=keep.NET}
  THUMBS[L.id]=cvs.toDataURL();return THUMBS[L.id];
}

// ---------- 關卡選單畫面 ----------
function showLevels(){
  closeModal();tutStop();
  const el=$('#levels'),C=COURSE_BY_ID[COURSE]||courseOf(LV);
  const card=L=>{
    const st=levelState(L),pr=PROGRESS[L.id],sv=loadSave(L.id),stars=pr?pr.stars:0;
    const goals=L.mode==='plc'?L.tests.map(t=>`<span>${t.name}</span>`).join(''):L.mode==='pid'?L.specs.filter(s=>!s.bonus).map(s=>`<span>${SPEC_DEF[s.k].name} ≤ ${s.max} ${unitOf(SPEC_DEF[s.k].unit,L)}</span>`).join(''):(L.goals||[]).map(g=>`<span>${GOAL_DEF[g.k].name} ${g.t}${GOAL_DEF[g.k].unit==='%'?'%':' '+GOAL_DEF[g.k].unit}</span>`).join('');
    return `<article class="lv ${st.open?'':'locked'} ${L.sandbox?'sbx':''}" data-id="${L.id}">
      <div class="lv-map"><img src="${levelThumb(L)}" alt="${$t`${L.name}地圖縮圖`}">${st.open?'':`<div class="lv-lock">${ic('i-lock')}<span>${st.why}</span></div>`}</div>
      <div class="lv-body">
        <div class="lv-top"><span class="lv-no">${L.sandbox?$t`測試`:L.tutorial?$t`導引`:$t`第 ${L.no} 關`}</span><span class="pill info">${L.tag}</span>
          ${L.sandbox||L.tutorial?(L.tutorial&&pr?`<span class="pill good" style="margin-left:auto">${$t`已完成`}</span>`:''):`<span class="lv-stars" aria-label="${$t`${stars} 顆星`}">${[0,1,2].map(k=>`<svg class="ic ${k<stars?'on':''}"><use href="#i-star"/></svg>`).join('')}</span>`}</div>
        <h3>${L.name}</h3>
        <p>${L.desc}</p>
        ${goals?`<div class="lv-goals">${goals}</div>`:''}
        <div class="lv-meta">${L.mode==='plc'?$t`難度 ${'●'.repeat(L.diff)}${'○'.repeat(5-L.diff)}・參考解答 ${L.par} 列`:L.mode==='pid'?$t`難度 ${'●'.repeat(L.diff)}${'○'.repeat(5-L.diff)}・${PLANTS[L.plant].name}`:L.tutorial?$t`約 3 分鐘・跟著提示操作`:L.sandbox?$t`不限回合・資金無限`:$t`${L.turns} 季・難度 ${'●'.repeat(L.diff)}${'○'.repeat(5-L.diff)}`}${pr?$t`・最佳 ${pr.grade}`:''}</div>
        <div class="lv-act">${st.open?(sv&&!sv.over&&!L.tutorial?`<button class="btn" data-new="${L.id}">${$t`重新開始`}</button><button class="btn pri" data-go="${L.id}">${L.mode?$t`繼續`:$t`繼續 ${dateLabel(sv.turn)}`}</button>`:`<button class="btn pri" data-new="${L.id}">${pr?$t`再玩一次`:$t`開始`}</button>`):`<button class="btn" disabled>${$t`尚未開放`}</button>`}</div>
      </div></article>`;
  };
  el.innerHTML=`<div class="lv-wrap">
    <header class="lv-head"><div class="logo">${ic(C.icon)}</div><div><h1>${C.name}</h1><p>${$t`智慧工廠・選擇關卡`}</p></div><button class="btn" id="lvCourse">${$t`${ic('i-menu')}切換課程`}</button>
      ${I18N_READY?`<button class="btn" id="lvLang" data-silent="1">${LANG==='en'?$raw`中文`:'English'}</button>`:''}${ADMIN.visible?`<button class="btn" id="lvAdm">${$t`${ic('i-wrench')}管理介面`}</button>`:''}${S&&!S._backdrop?`<button class="btn" id="lvBack">${$t`${ic('i-arrow')}回到 ${LV.name}`}</button>`:''}</header>
    <div class="lv-grid">${courseLevels(C.id).map(card).join('')}</div>
    <p class="lv-foot">${$t`${ADMIN.source==='shared'?$t`關卡開放設定由管理員統一管理。`:$t`關卡開放設定與過關紀錄存在這個瀏覽器。`}過關＝評等 C 以上（至少一顆星）。`}</p>
  </div>`;
  if($('#lvLang'))$('#lvLang').onclick=()=>setLang(LANG==='en'?'zh':'en');
  el.hidden=false;modalOpen=true;
  for(const b of el.querySelectorAll('[data-go]'))b.onclick=()=>startLevel(b.dataset.go,false);
  for(const b of el.querySelectorAll('[data-new]'))b.onclick=()=>startLevel(b.dataset.new,true);
  const a=$('#lvAdm');if(a)a.onclick=()=>showAdmin();
  const bk=$('#lvBack');if(bk)bk.onclick=hideLevels;
  $('#lvCourse').onclick=showCourses;
  el.scrollTop=0;
}
function hideLevels(){$('#levels').hidden=true;modalOpen=false}
const levelsOpen=()=>!$('#levels').hidden;
