// 智慧工廠 — 順序控制實習設備：操作箱、馬達、輸送帶、光電感測器、氣壓缸、紅綠燈（物理模擬與 2.5D 繪製）
'use strict';
// 執行中的設備狀態（不存檔，進關卡或重新測試時重設）
let RIG=null;
const BOX_HALF=.38;
function rigReset(cfg){
  cfg=cfg||LV.rig||{};
  RIG={t:0,boxes:[],cyl:{},fault:null,stats:{end:0,push:0,good:0,bad:0,edges:{}},queue:[],feedGap:0,motorAng:0,belt:0,spin:0,prevSens:{},nid:1};
  for(const c of cfg.cyls||[])RIG.cyl[c.sol]=0;
  for(const p of (cfg.conveyor&&cfg.conveyor.pushers)||[])RIG.cyl[p.sol]=0;
  if(cfg.conveyor&&cfg.conveyor.pattern)RIG.queue=cfg.conveyor.pattern.slice();
  return RIG;
}
// 每個掃描週期更新一次：讀 Y（輸出）→ 設備動作 → 寫回感測器 X
function rigTick(dt,X,Y){
  const cfg=LV.rig||{},R=RIG;R.t+=dt;
  const m=cfg.motor;
  if(m){
    if(m.fwd&&Y[m.fwd]&&Y[m.rev]){R.fault=R.fault||$t`正轉與反轉接觸器同時動作：主電路短路！`}
    const dir=m.fwd?(Y[m.fwd]?1:Y[m.rev]?-1:0):(Y[m.a]?1:0);R.spin=lerp(R.spin,dir,Math.min(1,dt*3));R.motorAng+=R.spin*dt*9;
  }
  for(const c of cfg.cyls||[]){
    const p=R.cyl[c.sol]=clamp(R.cyl[c.sol]+(Y[c.sol]?1:-1)*dt/(c.t||.8),0,1);
    if(c.ret)X[c.ret]=p<.05;if(c.ext)X[c.ext]=p>.95;
  }
  const cv=cfg.conveyor;
  if(cv){
    const run=!!Y[cv.motor];
    if(run){R.belt+=dt*cv.speed;for(const b of R.boxes)b.x+=dt*cv.speed}
    for(const p of cv.pushers||[]){const v=R.cyl[p.sol]=clamp(R.cyl[p.sol]+(Y[p.sol]?1:-1)*dt/(p.t||.45),0,1);if(p.ext)X[p.ext]=v>.95;if(p.ret)X[p.ret]=v<.05;
      if(v>.7)for(const b of R.boxes)if(!b.gone&&Math.abs(b.x-p.pos)<.45){b.gone='push';R.stats.push++;if(b.tall)R.stats.good++;else R.stats.bad++}}
    for(const b of R.boxes)if(!b.gone&&b.x>cv.len){b.gone='end';R.stats.end++;if(cv.pushers&&cv.pushers.length){if(b.tall)R.stats.bad++;else R.stats.good++}}
    R.boxes=R.boxes.filter(b=>!b.gone||(R.t-(b.goneT??(b.goneT=R.t)))<.6);
    for(const s of cv.sensors||[]){const on=R.boxes.some(b=>!b.gone&&Math.abs(b.x-s.pos)<BOX_HALF&&(!s.tall||b.tall));
      if(on&&!R.prevSens[s.a])R.stats.edges[s.a]=(R.stats.edges[s.a]||0)+1;R.prevSens[s.a]=on;X[s.a]=on}
    // 送料機：輸送帶轉動時，入口淨空就放下一箱
    if(run&&cv.feed!==false){R.feedGap-=dt;const clear=!R.boxes.some(b=>!b.gone&&b.x<(cv.gap||2));
      if(clear&&R.feedGap<=0&&(R.queue.length||(!cv.pattern&&!R.fixed))){const tall=R.queue.length?R.queue.shift():(cv.tallRate?GR()<cv.tallRate:false);R.boxes.push({id:R.nid++,x:-.3,tall});R.feedGap=.2}}
  }
}
// ---------- 繪製 ----------
const RIG_ORIGIN=()=>[2.5,3.2];
function rigP(i,j,z){const o=RIG_ORIGIN();return P3(i+o[0],j+o[1],z)}
function lampGlow(c,x,y,col,on,r=5){c.fillStyle=on?col:'#3a4248';c.beginPath();c.arc(x,y,r,0,6.283);c.fill();c.strokeStyle=OL;c.lineWidth=.8;c.stroke();if(on){c.save();c.globalCompositeOperation='lighter';c.fillStyle=col+'77';c.beginPath();c.arc(x,y,r*2.4,0,6.283);c.fill();c.restore()}}
function drawRig(c){
  if(!LV.rig||!RIG)return;
  const cfg=LV.rig,X=PLC.X,Y=PLC.Y,o=RIG_ORIGIN(),base=iso(o[0],o[1],1);
  c.save();c.translate(base[0],base[1]);OUTLINE=CART()?.6:0;
  // 工作台
  const tw=cfg.bench||[7,3];
  box(c,tw[0]/2,tw[1]/2,tw[0],tw[1],6,0,'#c9d3d8','#dfe6e8','#b4bec2');
  // 輸送帶
  const cv=cfg.conveyor;
  if(cv){
    const L=cv.len,y0=1.2;
    box(c,L/2,y0,L+.4,.7,12,6,'#59646a','#6d787e','#4a5358');
    const run=Y[cv.motor];
    for(let k=0;k<Math.ceil(L/.35);k++){const u=((k*.35+(RIG.belt%.35))),a=P3(u,y0-.32,18.1),b=P3(u,y0+.32,18.1);c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=.8;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}
    // 驅動馬達
    box(c,-.15,y0+.5,.4,.35,10,6,'#3d6fa8','#5585c4','#2f5a8c');
    const mp=P3(-.15,y0+.68,11);c.fillStyle=run?'#7fe3a8':'#8a99a0';c.beginPath();c.arc(mp[0],mp[1],2.2,0,6.283);c.fill();
    // 料箱：側邊（推出）與尾端
    box(c,L+.65,y0,.8,1,6,6,'#2f8f6a','#3cb47e','#24704f');
    if(cv.pushers&&cv.pushers.length)for(const p of cv.pushers)box(c,p.pos,y0+1.15,.9,.7,6,6,'#d9483b','#e85b4e','#a8362c');
    // 感測器
    for(const s of cv.sensors||[]){const on=X[s.a],h=s.tall?34:24;
      box(c,s.pos,y0-.5,.12,.12,h,6,'#8e9aa0','#a8b3b8','#7f8a8f');box(c,s.pos,y0+.5,.12,.12,h,6,'#8e9aa0','#a8b3b8','#7f8a8f');
      const a=P3(s.pos,y0-.45,h+2),b=P3(s.pos,y0+.45,h+2);c.strokeStyle=on?'rgba(255,60,50,.95)':'rgba(255,120,110,.45)';c.lineWidth=on?2:1.1;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
      const lp=P3(s.pos,y0-.5,h+6);lampGlow(c,lp[0],lp[1],'#ffb03b',on,2.4);
      const tl=P3(s.pos,y0-.5,h+14);rigLabel(c,tl[0],tl[1],s.a)}
    // 推料氣壓缸
    for(const p of cv.pushers||[]){const v=RIG.cyl[p.sol];box(c,p.pos,y0-.75,.5,.35,8,14,'#e4eaed','#f4f7f8','#c9d3d8');box(c,p.pos,y0-.5+v*.75,.36,.12,6,15,'#59646a','#6d787e','#4a5358');const tl=P3(p.pos,y0-.75,30);rigLabel(c,tl[0],tl[1],p.sol)}
    // 箱子
    for(const b of RIG.boxes.slice().sort((a,b2)=>a.x-b2.x)){let bx=b.x,by=y0,z=18;const age=b.gone?RIG.t-(b.goneT||RIG.t):0;
      if(b.gone==='push'){by=y0+Math.min(1.1,age*3)}else if(b.gone==='end'){bx=L+.3+Math.min(.4,age*1.5);z=18-Math.min(10,age*30)}
      box(c,bx,by,.62,.55,b.tall?16:9,z,'#d8a66a','#e6b97e','#b88a50');if(b.tall){const p=P3(bx,by+.28,z+10);c.fillStyle='#a87a42';c.fillRect(p[0]-3,p[1]-1,6,2)}}
  }
  // 氣壓缸
  (cfg.cyls||[]).forEach((cy,k)=>{const x=.8+k*2.6,y=1.1,v=RIG.cyl[cy.sol];
    box(c,x,y,1.4,.42,8,6,'#e4eaed','#f4f7f8','#c9d3d8');box(c,x+.7+v*.9/2,y,.12+v*.9,.12,4,8,'#8e9aa0','#a8b3b8','#7f8a8f');box(c,x+.75+v*.9,y,.16,.34,8,6,'#59646a','#6d787e','#4a5358');
    for(const[ls,u]of[[cy.ret,.72],[cy.ext,1.66]]){const on=X[ls],p=P3(x+u-.7,y-.45,10);lampGlow(c,p[0],p[1],'#ffb03b',on,2.6);rigLabel(c,p[0],p[1]-9,ls)}
    const t=P3(x,y+.3,22);rigLabel(c,t[0],t[1],$t`${cy.name} 缸・${cy.sol}`)});
  // 馬達（單獨的三相馬達）
  if(cfg.motor&&!cv){const m=cfg.motor,x=3.5,y=1.2;
    box(c,x,y,1.2,.8,8,6,'#3d6fa8','#5585c4','#2f5a8c');box(c,x,y,1,.9,14,14,'#4f84c0','#5d94d4','#3d6fa8');
    const h=P3(x+.75,y,22),a=RIG.motorAng;c.fillStyle='#c9d3d8';c.beginPath();c.ellipse(h[0],h[1],8,9,0,0,6.283);c.fill();c.strokeStyle=OL;c.lineWidth=.8;c.stroke();
    c.strokeStyle='#59646a';c.lineWidth=2;for(let k=0;k<3;k++){const t=a+k*2.094;c.beginPath();c.moveTo(h[0],h[1]);c.lineTo(h[0]+Math.cos(t)*7,h[1]+Math.sin(t)*8);c.stroke()}
    const t=P3(x,y,38);rigLabel(c,t[0],t[1],RIG.spin>.3?$t`正轉`:RIG.spin<-.3?$t`反轉`:$t`停止`,RIG.spin>.3?'#2f9e5a':RIG.spin<-.3?'#3d6fa8':'#5b6a73');
    if(RIG.fault&&Math.sin(time*12)>0){const p=P3(x,y,26);cineText(c,p[0],p[1],'⚡',22,'#fff','rgba(217,72,59,.95)')}}
  // 紅綠燈
  if(cfg.traffic){const t=cfg.traffic,x=3.5,y=1.3;box(c,x,y,.14,.14,46,6,'#59646a','#6d787e','#4a5358');box(c,x,y,.36,.3,30,46,'#2b3a44','#33454f','#24323a');
    [[t.r,'#ff4b3a'],[t.y,'#ffc23d'],[t.g,'#3ccf6e']].forEach(([a,col],k)=>{const p=P3(x,y+.16,70-k*9.5);lampGlow(c,p[0],p[1],col,Y[a],4.2)});}
  // 操作箱（按鈕、選擇開關、指示燈）
  const pn=cfg.panel;
  if(pn){const px=cv?1:tw[0]-1.2,py=cv?tw[1]-.35:2.6;box(c,px,py,.16,.16,20,6,'#8e9aa0','#a8b3b8','#7f8a8f');box(c,px,py,1.5,.4,22,24,'#f2b632','#f6c454','#c98d18');
    const items=[...(pn.pb||[]).map(x=>({...x,t:'pb'})),...(pn.sw||[]).map(x=>({...x,t:'sw'})),...(pn.lamps||[]).map(x=>({...x,t:'lamp'}))];
    items.forEach((it,k)=>{const u=-.6+(k%5)*.3,row=Math.floor(k/5),p=P3(px+u,py+.21,40-row*11);
      if(it.t==='lamp')lampGlow(c,p[0],p[1],it.col||'#3ccf6e',Y[it.a],3.2);
      else if(it.t==='pb'){c.fillStyle=X[it.a]?'#fff':(it.col||'#2f9e5a');c.beginPath();c.arc(p[0],p[1],3.2,0,6.283);c.fill();c.strokeStyle=OL;c.lineWidth=.8;c.stroke()}
      else{c.fillStyle='#2b3a44';c.beginPath();c.arc(p[0],p[1],3.2,0,6.283);c.fill();c.strokeStyle='#fff';c.lineWidth=1.2;const a=X[it.a]?-.6:-2.5;c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(p[0]+Math.cos(a)*3,p[1]+Math.sin(a)*3);c.stroke()}
      rigLabel(c,p[0],p[1]+7,it.a,null,7)})}
  OUTLINE=0;c.restore();
}
function rigLabel(c,x,y,txt,bg,size){const s=1/cam.z;c.save();c.translate(x,y);c.scale(s,s);c.font=`700 ${size||11}px "Barlow Condensed","Noto Sans TC",sans-serif`;const w=c.measureText(txt).width+8;
  c.fillStyle=bg||'rgba(12,25,33,.82)';c.beginPath();c.roundRect?c.roundRect(-w/2,-8,w,16,5):c.rect(-w/2,-8,w,16);c.fill();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,.5);c.restore()}
