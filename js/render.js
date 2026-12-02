// 智慧工廠 — Canvas 2.5D 繪製
'use strict';
// ================= rendering setup =================
const cv=$('#cv'),ctx=cv.getContext('2d');
let W=0,H=0,DPR=1;
const cam={x:0,y:N*TH/2,z:.8};
const CS=2,SS=3;
const cache={cv:document.createElement('canvas'),x0:0,y0:0,w:0,h:0};
let drawList=[];
const floats=[];

function resize(){
  DPR=Math.min(2,window.devicePixelRatio||1);W=window.innerWidth;H=window.innerHeight;
  cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
  placeInspector();
}

// ---------- primitives ----------
// 卡通風格：OUTLINE > 0 時，poly 會自動描上深色輪廓線
let OUTLINE=0,INTRO_T=-99;const OL='#21323a';
const CART=()=>SETTINGS.style!=='detail';
const easeBack=k=>1+2.70158*Math.pow(k-1,3)+1.70158*Math.pow(k-1,2);
function poly(c,pts,fill,stroke,lw){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let k=1;k<pts.length;k++)c.lineTo(pts[k][0],pts[k][1]);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(OUTLINE&&(fill||stroke)){c.strokeStyle=OL;c.lineWidth=Math.max(OUTLINE,stroke?(lw||.6):0);c.stroke()}else if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||.6;c.stroke()}}
function topPath(c,i,j,e,ins=0){const a=iso(i+ins,j+ins,e),b=iso(i+1-ins,j+ins,e),d=iso(i+1-ins,j+1-ins,e),l=iso(i+ins,j+1-ins,e);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(d[0],d[1]);c.lineTo(l[0],l[1]);c.closePath()}
function box(c,a0,b0,w,d,h,z,top,left,right,line){
  const x0=a0-w/2,x1=a0+w/2,y0=b0-d/2,y1=b0+d/2;
  poly(c,[P3(x0,y1,z+h),P3(x1,y1,z+h),P3(x1,y1,z),P3(x0,y1,z)],left,line);
  poly(c,[P3(x1,y0,z+h),P3(x1,y1,z+h),P3(x1,y1,z),P3(x1,y0,z)],right,line);
  if(top)poly(c,[P3(x0,y0,z+h),P3(x1,y0,z+h),P3(x1,y1,z+h),P3(x0,y1,z+h)],top,line);
}
function faceQuad(c,face,a0,b0,w,d,u0,u1,z0,z1,fill){
  if(face==='L'){const y=b0+d/2,xa=a0-w/2+u0*w,xb=a0-w/2+u1*w;poly(c,[P3(xa,y,z1),P3(xb,y,z1),P3(xb,y,z0),P3(xa,y,z0)],fill)}
  else{const x=a0+w/2,ya=b0-d/2+u0*d,yb=b0-d/2+u1*d;poly(c,[P3(x,ya,z1),P3(x,yb,z1),P3(x,yb,z0),P3(x,ya,z0)],fill)}
}
function gable(c,a0,b0,w,d,z,rh,ov,roofF,roofB,wallR){
  const x0=a0-w/2-ov,x1=a0+w/2+ov,y0=b0-d/2-ov,y1=b0+d/2+ov,rl=P3(x0,b0,z+rh),rr=P3(x1,b0,z+rh);
  poly(c,[P3(x0,y0,z),P3(x1,y0,z),rr,rl],roofB);
  poly(c,[P3(a0+w/2,b0-d/2,z),P3(a0+w/2,b0+d/2,z),P3(a0+w/2,b0,z+rh)],wallR);
  poly(c,[P3(x0,y1,z),P3(x1,y1,z),rr,rl],roofF);
  c.strokeStyle='rgba(0,0,0,.2)';c.lineWidth=.6;c.beginPath();c.moveTo(rl[0],rl[1]);c.lineTo(rr[0],rr[1]);c.stroke();
}
function shadowEl(c,x,y,rx,ry,a=.22){c.fillStyle=`rgba(16,44,40,${a})`;c.beginPath();c.ellipse(x,y,rx,ry,0,0,6.283);c.fill()}
function mkSprite(w,h,ax,ay,fn){
  const cart=CART(),pad=cart?2:0,cvs=document.createElement('canvas');cvs.width=Math.ceil((w+pad*2)*SS);cvs.height=Math.ceil((h+pad*2)*SS);
  const c=cvs.getContext('2d');c.scale(SS,SS);c.translate(ax+pad,ay+pad);OUTLINE=cart?.42:0;fn(c);OUTLINE=0;
  if(!cart)return {cv:cvs,w,h,ax,ay};
  // 外輪廓：把剪影染成深色，往八個方向位移後墊在底下
  const sil=document.createElement('canvas');sil.width=cvs.width;sil.height=cvs.height;const sc=sil.getContext('2d');sc.drawImage(cvs,0,0);sc.globalCompositeOperation='source-in';sc.fillStyle=OL;sc.fillRect(0,0,sil.width,sil.height);
  const out=document.createElement('canvas');out.width=cvs.width;out.height=cvs.height;const oc=out.getContext('2d'),r=1.15*SS;
  for(let a=0;a<8;a++)oc.drawImage(sil,Math.cos(a*Math.PI/4)*r,Math.sin(a*Math.PI/4)*r);
  oc.drawImage(cvs,0,0);
  return {cv:out,w:w+pad*2,h:h+pad*2,ax:ax+pad,ay:ay+pad};
}
function blit(c,s,x,y,k=1){c.drawImage(s.cv,x-s.ax*k,y-s.ay*k,s.w*k,s.h*k)}

// ---------- sprites ----------
const SPR={};
// 樹種：0 杉木 1 闊葉樹 2 木麻黃 3 嫩綠闊葉 4 檳榔樹 5 竹叢 6 秋色樹 7 開花樹
const TREE_PAL={1:['#2f6630','#4f9440','#9fd06a'],3:['#4a8a32','#79b94a','#c6ea86'],6:['#9a3f1e','#d9772f','#ffc06a'],7:['#b0567a','#e892b4','#ffe0ec']};
function treeBroad(c,pal,blossom){
  if(CART()){ // 卡通：平塗兩階明暗＋亮點
    shadowEl(c,2.5,0,8,3.4,.22);
    c.strokeStyle='#6a4a2c';c.lineCap='round';c.lineWidth=2.2;c.beginPath();c.moveTo(0,0);c.lineTo(0,-8);c.stroke();
    const blobs=[[-4.5,-11.5,4.8],[4.4,-11.8,4.8],[0,-10.5,5.2],[-2.8,-16,5.2],[3,-16.5,5],[0,-19.5,4.6]];
    c.fillStyle=pal[0];for(const[x,y,r]of blobs){c.beginPath();c.arc(x+.6,y+.8,r,0,6.283);c.fill()}
    c.fillStyle=pal[1];for(const[x,y,r]of blobs){c.beginPath();c.arc(x,y,r*.92,0,6.283);c.fill()}
    c.fillStyle=pal[2];for(const[x,y,r]of blobs.slice(3)){c.beginPath();c.arc(x-r*.28,y-r*.3,r*.5,0,6.283);c.fill()}
    c.fillStyle='rgba(255,255,255,.75)';c.beginPath();c.ellipse(-3.8,-20,1.3,.8,-.5,0,6.283);c.fill();
    if(blossom)for(let k=0;k<10;k++){c.fillStyle='#fff3f7';c.beginPath();c.arc(-6+((k*37)%12),-22+((k*53)%13),.8,0,6.283);c.fill()}
    return;
  }
  shadowEl(c,2.5,0,8,3.4,.22);
  c.strokeStyle='#6a4a2c';c.lineCap='round';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(0,-8);c.stroke();
  c.lineWidth=.9;c.beginPath();c.moveTo(0,-6);c.lineTo(-2.5,-9.5);c.moveTo(0,-7);c.lineTo(2.6,-10);c.stroke();
  c.fillStyle=pal[0];c.beginPath();c.ellipse(.6,-10.5,8.4,5,0,0,6.283);c.fill();
  const g=c.createRadialGradient(-3.5,-18,1,0,-13,12);g.addColorStop(0,pal[2]);g.addColorStop(.5,pal[1]);g.addColorStop(1,pal[0]);c.fillStyle=g;
  for(const[x,y,r]of[[-4.5,-11.5,4.6],[4.4,-11.8,4.6],[0,-10.5,5],[-2.8,-16,5],[3,-16.5,4.8],[0,-19.5,4.4]]){c.beginPath();c.arc(x,y,r,0,6.283);c.fill()}
  const R=mulberry32(pal[1].length*91+(blossom?7:1));
  for(let k=0;k<14;k++){const x=-6+R()*12,y=-22+R()*13;c.fillStyle=k%2?'rgba(255,255,255,.18)':'rgba(0,30,0,.14)';c.beginPath();c.arc(x,y,.8+R()*.7,0,6.283);c.fill()}
  if(blossom)for(let k=0;k<16;k++){const x=-7+R()*14,y=-23+R()*14;c.fillStyle=R()<.5?'#fff3f7':'#ffd0e0';c.beginPath();c.arc(x,y,.7,0,6.283);c.fill()}
}
function initSprites(){
  SPR.tree=[
    mkSprite(24,40,12,34,c=>{shadowEl(c,2.5,0,6.5,3);c.fillStyle='#5e4128';c.fillRect(-1,-5,2,5);
      for(const[y,w,hh]of[[-4,7.6,10],[-9.5,6.4,9.5],[-14.5,5,9],[-19,3.4,8]]){
        const zig=[];for(let k=0;k<=6;k++){const u=k/6;zig.push([lerp(-w,w,u),y+(k%2?1.4:0)])}
        poly(c,[[0,y-hh],...zig.slice(0,4),[0,y]],'#4c9455');poly(c,[[0,y-hh],[0,y],...zig.slice(3)],'#285d35')}}),
    mkSprite(26,36,13,30,c=>treeBroad(c,TREE_PAL[1])),
    mkSprite(26,36,13,30,c=>treeBroad(c,TREE_PAL[3])),
  ];
}

// ---------- 地面：廠房地坪、走道、綠地、停車場 ----------
let NZA=null;
function terrainPrep(){NZA=makeNoise(mulberry32((S.seed*7919)^0x2f6b))}
const macro=t=>NZA?(NZA(t.i/5.5+3,t.j/5.5+7)-.5)*2:0;
function topColor(t){
  let H,Sa,L;const m=macro(t),own=parcelAt(t.i,t.j).owned;
  if(t.t==='floor'){if(t.road){H=205;Sa=12;L=own?47:40}else{H=own?164:205;Sa=own?18:7;L=(own?63:50)+m*1.5}}
  else if(t.t==='lot'){H=210;Sa=6;L=38+m*2}
  else{H=96+m*8;Sa=44+m*6;L=48+m*4}
  L+=(t.v-.5)*(t.t==='floor'?1.6:3.5);
  if(CART()){Sa=Math.min(95,Sa*1.15+4);L+=2}
  return `hsl(${H},${Sa}%,${L}%)`;
}
function sidePoly(g,i,j,face,eT,eB){
  const a=face==='R'?[i+1,j]:[i,j+1],b=[i+1,j+1];
  const p1=iso(a[0],a[1],eT),p2=iso(b[0],b[1],eT),p3=iso(b[0],b[1],eB),p4=iso(a[0],a[1],eB);
  g.beginPath();g.moveTo(p1[0],p1[1]);g.lineTo(p2[0],p2[1]);g.lineTo(p3[0],p3[1]);g.lineTo(p4[0],p4[1]);g.closePath();
}
function drawSide(g,t,face,e,e2){
  const R=face==='R',fl=t.t==='floor';
  sidePoly(g,t.i,t.j,face,e,e2);
  g.fillStyle=fl?(R?'#9aa3a6':'#b4bcbf'):(R?'#5b4a36':'#71593f');g.fill();
  if(fl){g.strokeStyle='rgba(30,40,45,.25)';g.lineWidth=.5;const a=iso(R?t.i+1:t.i,R?t.j:t.j+1,e-.12),b=iso(t.i+1,t.j+1,e-.12);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}
}
function dot(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,6.283);g.fill()}
function detail(g,t,e){
  const R=mulberry32((t.i*928371+t.j*1237)^S.seed),P=(a,b)=>iso(t.i+a,t.j+b,e),own=parcelAt(t.i,t.j).owned;
  if(t.t==='floor'){
    // 地坪接縫與反光
    g.strokeStyle=own?'rgba(255,255,255,.18)':'rgba(255,255,255,.08)';g.lineWidth=.5;topPath(g,t.i,t.j,e,.01);g.stroke();
    if(R()<.35){const[x,y]=P(.3+R()*.4,.3+R()*.4);g.fillStyle='rgba(255,255,255,.07)';g.beginPath();g.ellipse(x,y,9,3,0,0,6.283);g.fill()}
    if(t.road){ // 走道：黃色邊線與方向箭頭
      const con={pi:tile(t.i+1,t.j),mi:tile(t.i-1,t.j),pj:tile(t.i,t.j+1),mj:tile(t.i,t.j-1)};for(const k in con)con[k]=!!(con[k]&&con[k].road);
      g.strokeStyle=own?'rgba(255,205,40,.95)':'rgba(220,190,90,.5)';g.lineWidth=1.1;
      const L=(a,b,c2,d)=>{const p=P(a,b),q=P(c2,d);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke()};
      if(!con.mj)L(.06,.06,.94,.06);if(!con.pj)L(.06,.94,.94,.94);if(!con.mi)L(.06,.06,.06,.94);if(!con.pi)L(.94,.06,.94,.94);
      if(own&&(t.i+t.j)%3===0){const horiz=con.pi||con.mi;g.fillStyle='rgba(255,255,255,.55)';const c0=P(.5,.5),d=horiz?P(.72,.5):P(.5,.72),s=horiz?P(.5,.36):P(.36,.5),s2=horiz?P(.5,.64):P(.64,.5);g.beginPath();g.moveTo(d[0],d[1]);g.lineTo(s[0],s[1]);g.lineTo(s2[0],s2[1]);g.closePath();g.fill()}
    }else if(!own&&R()<.5){g.strokeStyle='rgba(0,0,0,.08)';g.lineWidth=.6;for(let u=.15;u<1;u+=.25){const a=P(u,0),b=P(0,u);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}}
    return;
  }
  if(t.t==='lot'){g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=.9;const a=P(.1,.08),b=P(.1,.9);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();return}
  for(let k=0;k<7;k++){const[x,y]=P(.1+R()*.8,.1+R()*.8),dark=R()<.55;g.strokeStyle=dark?'rgba(34,74,18,.38)':'rgba(255,255,210,.26)';g.lineWidth=.75;g.beginPath();g.moveTo(x-1.3,y);g.lineTo(x-.2,y-2.6);g.moveTo(x,y);g.lineTo(x+.4,y-3);g.moveTo(x+1.3,y);g.lineTo(x+.6,y-2.2);g.stroke()}
  if(R()<.4)for(let k=0;k<3;k++){const[x,y]=P(.15+R()*.7,.15+R()*.7);dot(g,x,y,.9,['#fff','#ffe066','#f6a5c0'][k%3])}
}
function drawTile(g,t){
  const{i,j}=t,e=elev(t),nr=tile(i+1,j),nl=tile(i,j+1);
  const er=nr?elev(nr):BASE,el=nl?elev(nl):BASE;
  if(el<e)drawSide(g,t,'L',e,el);
  if(er<e)drawSide(g,t,'R',e,er);
  topPath(g,i,j,e);g.fillStyle=topColor(t);g.fill();
  {const a=iso(i,j,e),b=iso(i+1,j+1,e),gr=g.createLinearGradient(a[0],a[1],b[0],b[1]);gr.addColorStop(0,'rgba(255,255,235,.07)');gr.addColorStop(1,'rgba(0,24,10,.06)');topPath(g,i,j,e);g.fillStyle=gr;g.fill()}
  detail(g,t,e);
  if(CART()){g.strokeStyle='rgba(33,50,58,.55)';g.lineWidth=1.1;g.lineCap='round';
    if(el<e){const a=iso(i,j+1,e),b=iso(i+1,j+1,e);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}
    if(er<e){const a=iso(i+1,j,e),b=iso(i+1,j+1,e);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}}
}
// 廠房後側的牆：沿地坪的上緣與左緣，有窗帶與柱子
function drawWalls(g){
  const lo=1,hi=N-1,e=1,top=e+4.2,cart=CART();OUTLINE=cart?.6:0;
  const seg=(ax,ay,bx,by,side)=>{
    const a0=iso(ax,ay,e),b0=iso(bx,by,e),a1=iso(ax,ay,top),b1=iso(bx,by,top);
    poly(g,[a0,b0,b1,a1],side==='L'?'#dfe6e8':'#cdd6d9');
    const w0=lerp(e,top,.55),w1=lerp(e,top,.82),p=(x,y,z)=>iso(x,y,z);
    poly(g,[p(ax,ay,w0),p(bx,by,w0),p(bx,by,w1),p(ax,ay,w1)],'#7fb2c9');
    g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=.8;const s=p(ax,ay,w1-.15),t2=p(bx,by,w1-.15);g.beginPath();g.moveTo(s[0],s[1]);g.lineTo(t2[0],t2[1]);g.stroke();
  };
  // 上緣（沿 i 方向）與左緣（沿 j 方向）
  for(let i=lo;i<hi;i++)seg(i,lo,i+1,lo,'R');
  for(let j=lo;j<hi;j++)seg(lo,j,lo,j+1,'L');
  // 柱子
  for(let k=lo;k<=hi;k+=3){for(const[x,y]of[[k,lo],[lo,k]]){const a=iso(x,y,e),b=iso(x,y,top+.2);g.strokeStyle='#8e9aa0';g.lineWidth=3;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}}
  // 屋簷
  const r=[iso(lo,lo,top+.3),iso(hi,lo,top+.3),iso(hi,lo-.25,top+.3),iso(lo-.25,lo-.25,top+.3),iso(lo-.25,hi,top+.3),iso(lo,hi,top+.3)];
  poly(g,r,'#5b6a73');
  OUTLINE=0;
}
function buildCache(){
  const x0=-N*TW/2-8,x1=N*TW/2+8,y0=-8*HZ-TH,y1=N*TH-BASE*HZ+12;
  cache.x0=x0;cache.y0=y0;cache.w=x1-x0;cache.h=y1-y0;
  const c=cache.cv;c.width=Math.ceil(cache.w*CS);c.height=Math.ceil(cache.h*CS);
  const g=c.getContext('2d');g.setTransform(CS,0,0,CS,-x0*CS,-y0*CS);
  terrainPrep();
  for(let s=0;s<2*N-1;s++)for(let i=Math.max(0,s-N+1);i<=Math.min(N-1,s);i++)drawTile(g,tile(i,s-i));
  // 廠房區塊的邊界線
  g.strokeStyle='rgba(40,60,70,.22)';g.lineWidth=1.2;
  for(let k=PS;k<N;k+=PS){const a=iso(k,1,1),b=iso(k,N-1,1),c2=iso(1,k,1),d=iso(N-1,k,1);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.moveTo(c2[0],c2[1]);g.lineTo(d[0],d[1]);g.stroke()}
  drawWalls(g);
}
function rebuildDrawables(){
  drawList=[];
  for(const t of S.tiles){
    if(t.tree){const rr=mulberry32((t.i*73856093)^(t.j*19349663)^S.seed);
      const fx=t.i+.3+rr()*.4,fy=t.j+.3+rr()*.4;drawList.push({d:fx+fy,k:'tree',x:fx,y:fy,e:elev(t),s:Math.floor(rr()*3),sc:.85+rr()*.3})}
    if(t.t==='lot'&&t.v<.55)drawList.push({d:t.i+t.j+1,k:'car',x:t.i+.5,y:t.j+.5,e:elev(t),col:['#d9483b','#f2f4f2','#3d6fa8','#f2c230','#5b6a73'][Math.floor(t.v*10)%5]});
  }
  for(const o of S.objs)drawList.push({d:o.i+o.j+1.02,k:'obj',o});
  drawList.sort((a,b)=>a.d-b.d);
  fxRebuild();
}

// ---------- 機台 ----------
const STACK={run:'#3ccf6e',warn:'#ffc23d',fault:'#ff4b3a'};
function floorMark(c,col){ // 機台四周的安全標線
  const pts=[P3(-.46,-.46,0),P3(.46,-.46,0),P3(.46,.46,0),P3(-.46,.46,0)];
  c.save();c.setLineDash([3,2]);c.lineWidth=1.2;c.strokeStyle=col||'rgba(255,200,40,.9)';c.beginPath();pts.forEach((p,k)=>k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.stroke();c.restore();
}
function stackLight(c,a,b,z,state){
  const p0=P3(a,b,z),p1=P3(a,b,z+12);c.strokeStyle='#59646a';c.lineWidth=1.2;c.beginPath();c.moveTo(p0[0],p0[1]);c.lineTo(p1[0],p1[1]);c.stroke();
  const blink=Math.sin(time*8)>0;
  ['fault','warn','run'].forEach((k,n)=>{const p=P3(a,b,z+12-n*3.2),on=state===k&&(k==='run'||blink);
    c.fillStyle=on?STACK[k]:'#4a5358';c.beginPath();c.ellipse(p[0],p[1]-1.4,1.9,1.4,0,0,6.283);c.fill();
    if(on){c.save();c.globalCompositeOperation='lighter';c.fillStyle=STACK[k]+'66';c.beginPath();c.arc(p[0],p[1]-1.4,4.5,0,6.283);c.fill();c.restore()}});
}
function sensorIcons(c,o,top){
  const ks=sensList(o);if(!ks.length)return;
  ks.forEach((k,n)=>{const p=P3(-.36+n*.2,.36,top*.55),ok=seen(o,k);
    c.fillStyle=SENS[k].col;c.beginPath();c.arc(p[0],p[1],2.4,0,6.283);c.fill();c.strokeStyle='#fff';c.lineWidth=.8;c.stroke();
    if(ok&&!RM){const r=3+((time*1.5+n*.3)%1)*5;c.strokeStyle=`rgba(140,230,255,${1-((time*1.5+n*.3)%1)})`;c.lineWidth=.8;c.beginPath();c.arc(p[0],p[1],r,0,6.283);c.stroke()}});
}
function drawMachine(c,x,y,kind,o){
  const st=o?o.state:'run',run=st==='run',lamp=!o?'run':st==='fault'?'fault':st==='build'?null:alertOf(o)?'warn':'run';
  c.save();c.translate(x,y);c.scale(1.3,1.3);
  if(st==='build')c.globalAlpha=.55;
  shadowEl(c,2,2,28,12,.18);floorMark(c,st==='fault'?'rgba(255,90,70,.9)':null);
  const ph=(o?o.id:0)*1.7,t=time+ph;let top=20;
  if(kind==='cnc'){
    box(c,.05,.12,.6,.22,6,0,'#9aa5aa','#b3bcc0','#8d989c');
    box(c,0,-.05,.76,.62,20,0,'#e3e9ec','#f4f7f8','#c9d3d8');
    faceQuad(c,'L',0,-.05,.76,.62,.18,.68,6,16,'#2c4a5e');
    if(run){const p=P3(-.05,.27,10);c.save();c.globalCompositeOperation='lighter';c.fillStyle=`rgba(140,220,255,${.35+.25*Math.sin(t*14)})`;c.beginPath();c.arc(p[0],p[1],3,0,6.283);c.fill();c.restore()}
    faceQuad(c,'L',0,-.05,.76,.62,.72,.92,8,15,'#2a3238');
    faceQuad(c,'R',0,-.05,.76,.62,.15,.45,11,17,'#1e2a30');
    if(run){const p=P3(.38,-.2,14);c.fillStyle='#6ee7ff';for(let k=0;k<3;k++)c.fillRect(p[0]+k*1.6,p[1]-((t*3+k)%3),1,1.2)}
    stackLight(c,.26,-.28,20,lamp);top=20;
  }else if(kind==='mold'){
    box(c,0,0,.86,.42,8,0,'#8e9aa0','#a8b3b8','#7f8a8f');
    box(c,-.12,0,.5,.38,10,8,'#e4eaed','#f4f7f8','#c9d3d8');
    box(c,.27,0,.24,.36,13,8,'#3d6fa8','#5585c4','#2f5a8c');
    for(let k=0;k<3;k++)faceQuad(c,'L',-.12,0,.5,.38,.15+k*.25,.25+k*.25,10,12.5,run?'#ff8a3a':'#a8603a');
    const hp=P3(-.25,0,18);poly(c,[[hp[0]-5,hp[1]-10],[hp[0]+5,hp[1]-10],[hp[0]+1.5,hp[1]],[hp[0]-1.5,hp[1]]],'#c9d3d8');
    if(run&&!RM){const k=(t*.8)%1,p=P3(.27-.3*k,.2,8);c.fillStyle='#f2c230';c.fillRect(p[0]-1.5,p[1]-2,3,2)}
    stackLight(c,.36,-.18,21,lamp);top=22;
  }else if(kind==='robot'){
    box(c,.18,.12,.42,.36,7,0,'#b7c0c4','#d0d7da','#a3acb0');
    for(let k=0;k<3;k++){const p=P3(.08+k*.1,.1,7);c.fillStyle='#7fb2c9';c.fillRect(p[0]-1.5,p[1]-2.5,3,2.5)}
    box(c,-.18,-.1,.22,.22,5,0,'#59646a','#6d787e','#4a5358');
    const sw=run&&!RM?Math.sin(t*1.6):0,b0=P3(-.18,-.1,6),a1=-.9+sw*.6,a2=.9+Math.sin(t*1.6+1)*.5*(run?1:0);
    const j1=[b0[0]+Math.cos(a1)*10,b0[1]-14+Math.sin(a1)*4],j2=[j1[0]+Math.cos(a1+a2)*12,j1[1]+6+Math.sin(a1+a2)*5];
    c.lineCap='round';c.strokeStyle=OL;c.lineWidth=6.4;c.beginPath();c.moveTo(b0[0],b0[1]);c.lineTo(b0[0],b0[1]-6);c.lineTo(j1[0],j1[1]);c.lineTo(j2[0],j2[1]);c.stroke();
    c.strokeStyle='#f2b632';c.lineWidth=4.4;c.stroke();
    for(const p of[[b0[0],b0[1]-6],j1]){c.fillStyle='#59646a';c.beginPath();c.arc(p[0],p[1],2.6,0,6.283);c.fill()}
    c.fillStyle='#59646a';c.fillRect(j2[0]-2,j2[1]-1,4,4);
    stackLight(c,-.36,-.34,5,lamp);top=18;
  }else if(kind==='aoi'){
    box(c,0,.05,.88,.34,6,0,'#59646a','#6d787e','#4a5358');
    const belt=P3(-.44,.05,6.1);c.strokeStyle='#2b3236';c.lineWidth=.6;for(let k=0;k<6;k++){const u=((k/6+(run?t*.4:0))%1)*.88-.44,a=P3(u,-.12,6.2),b=P3(u,.22,6.2);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}
    box(c,0,.05,.08,.42,22,0,'#e4eaed','#f4f7f8','#c9d3d8');
    box(c,0,.05,.18,.5,4,20,'#e4eaed','#f4f7f8','#c9d3d8');
    box(c,0,.05,.12,.14,4,16,'#2c3a44','#3a4a56','#24303a');
    if(run){const p=P3(0,.05,7),fl=Math.sin(t*5)>.6;c.save();c.globalCompositeOperation='lighter';c.fillStyle=`rgba(90,170,255,${fl?.7:.3})`;c.beginPath();c.ellipse(p[0],p[1],9,4,0,0,6.283);c.fill();c.restore()}
    if(run&&!RM){const k=(t*.4)%1,p=P3(-.4+.8*k,.05,6);c.fillStyle='#c9d3d8';c.fillRect(p[0]-2,p[1]-2.5,4,2.5)}
    stackLight(c,.36,-.2,6,lamp);top=24;
  }else if(kind==='pack'){
    box(c,-.08,-.05,.6,.56,16,0,'#3d5a6c','#4f7086','#33505f');
    faceQuad(c,'L',-.08,-.05,.6,.56,.2,.8,9,14,'#9fc3d6');
    box(c,.3,.2,.3,.3,4,0,'#59646a','#6d787e','#4a5358');
    for(const[a,b,z]of[[.28,.3,4],[.36,.18,4],[.3,.22,9]])box(c,a,b,.13,.13,5,z,'#d8a66a','#e6b97e','#b88a50');
    if(run&&!RM){const k=(t*.5)%1,p=P3(.05+.25*k,.2,4);box(c,.05+.25*k,.2,.12,.12,4,4,'#d8a66a','#e6b97e','#b88a50')}
    stackLight(c,-.3,-.28,16,lamp);top=18;
  }
  if(st==='build'){c.globalAlpha=1;box(c,.15,.2,.34,.3,9,0,'#c9955a','#d8a66a','#a87a42');c.strokeStyle='#8a6438';c.lineWidth=.6;const p=P3(.15,.35,4.5);c.beginPath();c.moveTo(p[0]-6,p[1]);c.lineTo(p[0]+3,p[1]-4);c.stroke()}
  if(o)sensorIcons(c,o,top);
  c.restore();
}
// ---------- 設施 ----------
function drawFac(c,x,y,kind,o){
  c.save();c.translate(x,y);shadowEl(c,2,2,22,9,.16);
  if(kind==='gw'||kind==='egw'){
    const up=!o||(NET&&NET.up.get(o));
    if(kind==='egw'){box(c,.18,.12,.3,.26,7,0,'#2f8f6a','#3cb47e','#24704f');const p=P3(.18,.25,4);c.fillStyle='#bfffe0';for(let k=0;k<3;k++)c.fillRect(p[0]-4+k*3,p[1]-1.5,1.6,1.6)}
    box(c,0,0,.1,.1,18,0,'#8e9aa0','#a8b3b8','#7f8a8f');
    box(c,0,0,.32,.2,9,14,'#f4f7f8','#ffffff','#d6dde0');
    for(const dx of[-.1,.1]){const p=P3(dx,0,23),q=P3(dx,0,31);c.strokeStyle='#3a4a56';c.lineWidth=1.2;c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);c.stroke()}
    const led=P3(.16,.05,19);c.fillStyle=up?(Math.sin(time*6)>0?'#3ccf6e':'#1f7a40'):'#ff4b3a';c.beginPath();c.arc(led[0],led[1],1.3,0,6.283);c.fill();
    if(up&&!RM){const q=P3(0,0,30);for(let k=0;k<3;k++){const r=((time*1.2+k/3)%1);c.strokeStyle=`rgba(80,200,255,${(1-r)*.9})`;c.lineWidth=1.4;c.beginPath();c.arc(q[0],q[1],4+r*14,-Math.PI*.8,-Math.PI*.2);c.stroke()}}
    if(o&&!up){const q=P3(0,0,34);c.strokeStyle='#ff4b3a';c.lineWidth=2;c.beginPath();c.moveTo(q[0]-4,q[1]-4);c.lineTo(q[0]+4,q[1]+4);c.moveTo(q[0]+4,q[1]-4);c.lineTo(q[0]-4,q[1]+4);c.stroke()}
  }else if(kind==='srv'){
    box(c,0,0,.84,.7,4,0,'#c9d3d8','#dfe6e8','#b4bec2');
    for(const a of[-.22,.08]){box(c,a,-.02,.26,.5,24,4,'#2b3a44','#33454f','#24323a');
      for(let r=0;r<7;r++)for(let q=0;q<2;q++){const p=P3(a-.06+q*.12,.23,7+r*2.8),on=Math.sin(time*(3+r)+a*20+q*3)>-.2;c.fillStyle=on?(r%3?'#3ccf6e':'#6ee7ff'):'#1c2a30';c.fillRect(p[0]-1,p[1]-.8,2,1.3)}}
    // 看板螢幕
    box(c,.33,.12,.05,.05,14,4,'#59646a','#6d787e','#4a5358');
    const s=[P3(.2,.18,30),P3(.46,.18,30),P3(.46,.18,18),P3(.2,.18,18)];poly(c,s,'#16242b');
    for(let k=0;k<5;k++){const h=(.3+.6*Math.abs(Math.sin(time*.8+k*1.3)))*9,p=P3(.24+k*.045,.18,19);c.fillStyle=k===4?'#f2c230':'#3cc8e6';c.fillRect(p[0]-1,p[1]-h,1.8,h)}
  }else if(kind==='ntp'){
    box(c,0,0,.36,.3,22,0,'#e4eaed','#f4f7f8','#c9d3d8');
    const q=P3(-.0,.15,16);c.fillStyle='#fff';c.beginPath();c.ellipse(q[0],q[1],5,4.2,0,0,6.283);c.fill();c.strokeStyle=OL;c.lineWidth=.8;c.stroke();
    const a=time*1.5;c.strokeStyle='#d9483b';c.lineWidth=1;c.beginPath();c.moveTo(q[0],q[1]);c.lineTo(q[0]+Math.cos(a)*3.6,q[1]+Math.sin(a)*3);c.stroke();c.strokeStyle='#2b3a44';c.beginPath();c.moveTo(q[0],q[1]);c.lineTo(q[0],q[1]-3);c.stroke();
  }else if(kind==='fw'){
    box(c,0,0,.42,.36,20,0,'#c0392b','#d9483b','#a8362c');
    for(let r=0;r<4;r++)for(let k=0;k<2;k++)faceQuad(c,'L',0,0,.42,.36,.08+k*.45+(r%2)*.2,.38+k*.45+(r%2)*.2>1?1:.38+k*.45+(r%2)*.2,3+r*4.2,6.5+r*4.2,'#e8604f');
    const q=P3(0,0,27);c.fillStyle='#f2c230';c.beginPath();c.moveTo(q[0],q[1]-7);c.lineTo(q[0]+6,q[1]-4);c.lineTo(q[0]+5,q[1]+2);c.lineTo(q[0],q[1]+5);c.lineTo(q[0]-5,q[1]+2);c.lineTo(q[0]-6,q[1]-4);c.closePath();c.fill();c.strokeStyle=OL;c.lineWidth=.9;c.stroke();
  }else if(kind==='mes'){
    box(c,0,.05,.8,.4,8,0,'#59646a','#6d787e','#4a5358');
    for(const a of[-.22,.08,.36]){const s=[P3(a-.12,.02,20),P3(a+.12,.02,20),P3(a+.12,.02,10),P3(a-.12,.02,10)];poly(c,s,'#16242b');
      for(let k=0;k<3;k++){const h=(.3+.6*Math.abs(Math.sin(time*.9+k+a*9)))*6,p=P3(a-.07+k*.07,.02,11);c.fillStyle=['#3cc8e6','#7fe3a8','#f2c230'][k];c.fillRect(p[0]-1,p[1]-h,1.8,h)}}
  }else if(kind==='ware'){
    for(const a of[-.22,.18]){box(c,a,0,.24,.7,20,0,null,'#c96f2a','#a85a20');
      for(let z=1;z<20;z+=6.5){box(c,a,0,.26,.72,1,z,'#e07b30','#e07b30','#b8621f');for(const b of[-.2,.12])box(c,a,b,.18,.22,4.5,z+1,'#d8a66a','#e6b97e','#b88a50')}}
  }
  c.restore();
}
// ---------- frame ----------
let time=0,lastTs=0;
function frame(ts){
  const dt=Math.min(.05,((ts-lastTs)/1000)||0);lastTs=ts;time+=dt;
  if(S){update(dt);render()}
  requestAnimationFrame(frame);
}
const RM=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function update(dt){
  for(let k=floats.length-1;k>=0;k--){floats[k].t+=dt;if(floats[k].t>1.8)floats.splice(k,1)}
  fxUpdate(dt);cineUpdate(dt);plcUpdate(dt);pidUpdate(dt);audioUpdate();if(TUT.on)tutUpdate();
}
function render(){
  const c=ctx;
  c.setTransform(DPR,0,0,DPR,0,0);
  drawSky(c);
  c.setTransform(DPR*cam.z,0,0,DPR*cam.z,DPR*(W/2-cam.x*cam.z),DPR*(H/2-cam.y*cam.z));
  const sy=N*TH/2+40,rg=c.createRadialGradient(0,sy,10,0,sy,N*TW*.62);rg.addColorStop(0,'rgba(20,60,75,.32)');rg.addColorStop(1,'rgba(20,60,75,0)');
  c.save();c.translate(0,sy);c.scale(1,.55);c.translate(0,-sy);c.fillStyle=rg;c.fillRect(-N*TW,sy-N*TW,N*TW*2,N*TW*2);c.restore();
  c.drawImage(cache.cv,cache.x0,cache.y0,cache.w,cache.h);
  drawOverlays(c);
  drawObjects(c);
  drawRig(c);drawPlant(c);
  drawGhost(c);
  drawPackets(c);
  drawBirds(c);
  drawParts(c);
  drawCine(c);
  drawNight(c);
  drawBadges(c);
  drawOverlayLabels(c);
  drawFloats(c);
  c.setTransform(DPR,0,0,DPR,0,0);
  drawCineScreen(c);
}
function parcelOutline(c,p,col,lw,dash){
  c.strokeStyle=col;c.lineWidth=lw/Math.max(.6,cam.z);c.setLineDash(dash?dash.map(d=>d/Math.max(.6,cam.z)):[]);c.lineCap='round';
  const i0=p.px*PS,j0=p.py*PS,e=1.02;c.beginPath();
  for(const[a,b,c2,d]of[[i0,j0,i0+PS,j0],[i0,j0+PS,i0+PS,j0+PS],[i0,j0,i0,j0+PS],[i0+PS,j0,i0+PS,j0+PS]]){const s=iso(a,b,e),t=iso(c2,d,e);c.moveTo(s[0],s[1]);c.lineTo(t[0],t[1])}
  c.stroke();c.setLineDash([]);
}
function groundCircle(c,ci,cj,r,e){c.beginPath();for(let a=0;a<=72;a++){const th=a/72*6.283,p=iso(ci+Math.cos(th)*r,cj+Math.sin(th)*r,e);a?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])}c.closePath()}
function labelChip(c,x,y,txt,bg,fg){
  const s=1/cam.z;c.save();c.translate(x,y);c.scale(s,s);
  c.font='600 12px "Barlow Condensed","Noto Sans TC",sans-serif';const w=c.measureText(txt).width+12;
  c.fillStyle=bg;c.beginPath();c.roundRect?c.roundRect(-w/2,-10,w,20,7):c.rect(-w/2,-10,w,20);c.fill();
  c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,.5);c.restore();
}
const STAGE_COL={cut:'61,143,209',form:'155,89,182',asm:'242,182,50',qc:'47,158,90',pack:'240,138,36'};
function netLines(c,o,alpha){
  const g=NET.asg.get(o);if(!g)return;const a=iso(o.i+.5,o.j+.5,1),b=iso(g.i+.5,g.j+.5,1),up=NET.up.get(g);
  c.strokeStyle=up?`rgba(110,220,255,${alpha})`:`rgba(255,110,90,${alpha})`;c.lineWidth=1.3/cam.z;c.setLineDash([3/cam.z,3/cam.z]);c.lineDashOffset=-time*12;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();c.setLineDash([]);
}
function drawOverlays(c){
  if(overlay==='land'){
    for(const p of S.parcels){if(p.owned)continue;for(let j=p.py*PS;j<p.py*PS+PS;j++)for(let i=p.px*PS;i<p.px*PS+PS;i++){topPath(c,i,j,elev(tile(i,j)));c.fillStyle='rgba(10,22,30,.36)';c.fill()}}
  }
  for(const p of S.parcels)if(p.owned)parcelOutline(c,p,overlay==='land'?'rgba(255,205,80,.95)':'rgba(255,255,255,.55)',overlay==='land'?2:1.1,overlay==='land'?null:[6,5]);
  if(preview&&preview.tool==='buy'&&preview.chk.p)parcelOutline(c,preview.chk.p,'rgba(255,205,80,1)',2.4,[7,5]);
  const netOn=overlay==='net'||tool==='gw'||tool==='egw'||tool==='srv'||tool==='fw'||!!SENS[tool];
  if(netOn){
    for(const s of facsOf('srv')){groundCircle(c,s.i+.5,s.j+.5,FAC.srv.range,1);c.fillStyle='rgba(120,255,170,.06)';c.fill();c.strokeStyle='rgba(120,255,170,.7)';c.lineWidth=1.2/cam.z;c.setLineDash([8/cam.z,5/cam.z]);c.stroke();c.setLineDash([])}
    for(const w of facsOf('fw')){groundCircle(c,w.i+.5,w.j+.5,FAC.fw.range,1);c.fillStyle='rgba(255,110,90,.07)';c.fill();c.strokeStyle='rgba(255,140,110,.9)';c.lineWidth=1.6/cam.z;c.setLineDash([10/cam.z,5/cam.z]);c.stroke();c.setLineDash([])}
    for(const g of gwsAll()){const up=NET.up.get(g);groundCircle(c,g.i+.5,g.j+.5,FAC.gw.range,1);c.fillStyle=up?'rgba(108,207,226,.13)':'rgba(255,110,90,.1)';c.fill();c.strokeStyle=up?'rgba(108,207,226,.9)':'rgba(255,110,90,.9)';c.lineWidth=1.4/cam.z;c.setLineDash([6/cam.z,4/cam.z]);c.stroke();c.setLineDash([]);
      for(const s of facsOf('srv'))if(Math.hypot(s.i-g.i,s.j-g.j)<=FAC.srv.range){const a=iso(g.i+.5,g.j+.5,1),b=iso(s.i+.5,s.j+.5,1);c.strokeStyle='rgba(120,255,170,.8)';c.lineWidth=2/cam.z;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}}
    for(const o of MACHS)netLines(c,o,.85);
  }
  if(overlay==='data'){
    for(const o of MACHS){if(o.state==='build')continue;const ok=anySeen(o);topPath(c,o.i,o.j,1,.02);c.fillStyle=ok?'rgba(80,220,140,.45)':'rgba(120,130,140,.5)';c.fill();c.strokeStyle=ok?'rgba(150,255,200,.9)':'rgba(200,210,215,.6)';c.lineWidth=1.4/cam.z;c.stroke()}
  }
  if(overlay==='flow'){
    const L=lineCapacity();
    for(const o of MACHS){const s=MACH[o.kind].stage,col=STAGE_COL[s]||'200,200,200',bn=s===L.bn;topPath(c,o.i,o.j,1,.02);c.fillStyle=`rgba(${col},${bn?.6+.2*Math.sin(time*4):.35})`;c.fill();if(bn){c.strokeStyle='rgba(255,80,60,.95)';c.lineWidth=2.2/cam.z;c.stroke()}}
  }
  if(validMap){for(const[k,ok]of validMap){if(!ok)continue;const t=S.tiles[k];topPath(c,t.i,t.j,elev(t),.06);c.fillStyle='rgba(120,255,170,.16)';c.fill();c.strokeStyle='rgba(160,255,200,.35)';c.lineWidth=.6;c.stroke()}}
  const sel=selected&&selected.o;
  if(sel&&sel.type==='fac'&&FAC[sel.kind].range){groundCircle(c,sel.i+.5,sel.j+.5,FAC[sel.kind].range,1);c.fillStyle='rgba(255,197,65,.1)';c.fill();c.strokeStyle='rgba(255,197,65,.9)';c.lineWidth=1.4/cam.z;c.stroke()}
  if(sel&&sel.type==='mach'&&!netOn)netLines(c,sel,.9);
  if(sel){const p=iso(sel.i+.5,sel.j+.5,1),r=1+.08*Math.sin(time*4);c.strokeStyle='rgba(108,207,226,.95)';c.lineWidth=2/cam.z;c.beginPath();c.ellipse(p[0],p[1],24*r,12*r,0,0,6.283);c.stroke()}
  if(selected&&selected.t&&!selected.o){const t=selected.t;topPath(c,t.i,t.j,elev(t),.03);c.strokeStyle='rgba(108,207,226,.95)';c.lineWidth=2/cam.z;c.stroke()}
  const ht=(preview&&preview.t)||(tool!=='inspect'&&hover);
  if(ht&&tool!=='buy'){
    let ok;if(preview&&preview.t===ht)ok=preview.chk.ok;else ok=tool==='bulldoze'?bullInfo(ht).ok:check(tool,ht.i,ht.j).ok;
    topPath(c,ht.i,ht.j,elev(ht),.02);c.fillStyle=ok?'rgba(110,255,170,.35)':'rgba(255,90,80,.38)';c.fill();c.strokeStyle=ok?'rgba(170,255,210,.95)':'rgba(255,140,130,.95)';c.lineWidth=1.6/cam.z;c.stroke();
    const range=FAC[tool]&&FAC[tool].range;
    if(range){groundCircle(c,ht.i+.5,ht.j+.5,range,1);c.fillStyle='rgba(255,197,65,.08)';c.fill();c.strokeStyle='rgba(255,197,65,.75)';c.lineWidth=1.2/cam.z;c.setLineDash([5/cam.z,4/cam.z]);c.stroke();c.setLineDash([])}
  }
}
// 圖層的文字標籤畫在最上層
function drawOverlayLabels(c){
  if(overlay==='land')for(const p of S.parcels){const cx=p.px*PS+PS/2,cy=p.py*PS+PS/2,s=iso(cx,cy,2.5);
    labelChip(c,s[0],s[1],p.owned?$t`${parcelName(p)} · 已承租`:`${parcelName(p)} · ${parcelPrice(p)}M`,p.owned?'rgba(255,197,65,.95)':'rgba(12,25,33,.86)',p.owned?'#2f2100':'#fff')}
  if(overlay==='net'){for(const g of gwsAll()){const L=NET.load.get(g)||0,p=iso(g.i+.5,g.j+.5,4);labelChip(c,p[0],p[1],NET.up.get(g)?`${fmt(L,1)} / ${FAC[g.kind].cap} GB`:$t`未連上機房`,!NET.up.get(g)||L>FAC[g.kind].cap?'rgba(255,102,86,.95)':'rgba(12,25,33,.86)','#fff')}
    if(feat('cloud'))for(const s of facsOf('srv')){const p=iso(s.i+.5,s.j+.5,4.6),n=facsOf('srv').length,L=NET.delivered/n;labelChip(c,p[0],p[1],$t`儲存 ${fmt(L,1)} / ${SRV_STORE} GB${S.cloud&&L>SRV_STORE?' → ☁':''}`,L>SRV_STORE&&!S.cloud?'rgba(255,102,86,.95)':'rgba(30,90,120,.92)','#fff')}
    if(feat('sec'))for(const f of FACS.filter(f=>['gw','egw','srv'].includes(f.kind)&&!fwProt(f))){const p=iso(f.i+.5,f.j+.5,5.4);labelChip(c,p[0],p[1],$t`⚠ 無防護`,'rgba(217,72,59,.95)','#fff')}}
  if(overlay==='data')for(const o of MACHS){if(o.state==='build')continue;const p=iso(o.i+.5,o.j+.5,3.4);
    labelChip(c,p[0],p[1],seen(o,'cnt')&&o.A!=null?`OEE ${Math.round(o.A*o.P*o.Q*100)}%`:anySeen(o)?$t`有數據`:'?',anySeen(o)?'rgba(30,120,80,.92)':'rgba(60,70,78,.9)','#fff')}
  if(overlay==='flow'){const L=lineCapacity();
    for(const s of route()){const ms=MACHS.filter(o=>MACH[o.kind].stage===s&&o.state!=='build');if(!ms.length)continue;const cx=ms.reduce((a,o)=>a+o.i,0)/ms.length+.5,cy=ms.reduce((a,o)=>a+o.j,0)/ms.length+.5,p=iso(cx,cy,4.5);
      labelChip(c,p[0],p[1],`${STAGES[s].short} ${L.st[s].guess?'≈':''}${fmt(L.st[s].cap,0)}${s===L.bn?$t` ・瓶頸`:''}`,s===L.bn?'rgba(255,90,70,.95)':`rgba(${STAGE_COL[s]},.92)`,'#fff')}}
}
function drawObjects(c){
  const cart=CART();
  const list=drawList.concat(FX.cars.map(car=>({d:lerp(car.a.i,car.b.i,car.t)+lerp(car.a.j,car.b.j,car.t)+1.1,k:'fork',car})),
    FX.workers.map(w=>({d:w.x+w.y,k:'worker',w}))).sort((a,b)=>a.d-b.d);
  for(const d of list){
    if(d.k==='fork'){drawFork(c,d.car);continue}
    if(d.k==='worker'){const w=d.w,t=tile(Math.floor(w.x),Math.floor(w.y));if(t){const p=iso(w.x,w.y,elev(t));drawWorker(c,p[0],p[1],w.col,w.wait<=0,w.ph)}continue}
    if(d.k==='obj'){
      const o=d.o,p=iso(o.i+.5,o.j+.5,1);
      const age=time-(o._born??-99),grow=cart&&age<.8;
      if(grow){const k=Math.min(1,age/.55),s=Math.max(.02,easeBack(k)),sq=1+Math.sin(Math.min(1,age/.8)*Math.PI*3)*.12*(1-Math.min(1,age/.8));c.save();c.translate(p[0],p[1]);c.scale(s/sq,s*sq);c.translate(-p[0],-p[1])}
      const shake=CINE.on&&CINE.shake===o.id?Math.sin(time*60)*1.6:0;if(shake){c.save();c.translate(shake,0)}
      OUTLINE=cart?.6:0;
      if(o.type==='mach')drawMachine(c,p[0],p[1],o.kind,o);else drawFac(c,p[0],p[1],o.kind,o);
      OUTLINE=0;if(shake)c.restore();if(grow)c.restore();
      continue;
    }
    let pop=1;
    if(cart){const k=(time-INTRO_T-(d.x+d.y)*.022)/.42;if(k<0)continue;if(k<1)pop=Math.max(.01,easeBack(k))}
    const p=iso(d.x,d.y,d.e);
    if(pop!==1){c.save();c.translate(p[0],p[1]);c.scale(pop,pop*(2-pop*.98));c.translate(-p[0],-p[1])}
    if(d.k==='tree'){const sw=RM?0:Math.sin(time*1.6+d.x*3+d.y*2)*.015;if(sw){c.save();c.translate(p[0],p[1]);c.rotate(sw);blit(c,SPR.tree[d.s],0,0,d.sc);c.restore()}else blit(c,SPR.tree[d.s],p[0],p[1],d.sc)}
    else if(d.k==='car'){c.save();c.translate(p[0],p[1]);shadowEl(c,1,1,10,4,.2);OUTLINE=cart?.5:0;box(c,0,0,.42,.24,5,0,d.col,d.col,'rgba(0,0,0,.25)');box(c,0,0,.42,.24,5,0,null,'rgba(255,255,255,.12)','rgba(0,0,0,.18)');box(c,-.03,0,.24,.2,4,5,'#cfe3ea','#6f8d99','#4d6874');OUTLINE=0;c.restore()}
    if(pop!==1)c.restore();
  }
}
function drawGhost(c){
  const t=(preview&&preview.t)||(tool!=='inspect'&&hover);
  if(!t||tool==='bulldoze'||tool==='buy'||tool==='road'||SENS[tool]||t.o)return;
  const p=iso(t.i+.5,t.j+.5,1);
  c.save();c.globalAlpha=.62+.12*Math.sin(time*4);OUTLINE=CART()?.6:0;
  if(MACH[tool])drawMachine(c,p[0],p[1],tool,null);else if(FAC[tool])drawFac(c,p[0],p[1],tool,null);
  OUTLINE=0;c.restore();
}
function badge(c,x,y,col,txt,ring){
  const s=clamp(1/cam.z,.8,1.8);c.save();c.translate(x,y);c.scale(s,s);
  c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.arc(0,1.5,9,0,6.283);c.fill();
  c.fillStyle=col;c.beginPath();c.arc(0,0,9,0,6.283);c.fill();
  c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=1.5;c.stroke();
  if(ring!=null){c.strokeStyle='rgba(255,255,255,.95)';c.lineWidth=2.4;c.beginPath();c.arc(0,0,12,-Math.PI/2,-Math.PI/2+ring*6.283);c.stroke()}
  c.fillStyle='#fff';c.font='900 10.5px "Noto Sans TC",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,.5);c.restore();
}
function drawBadges(c){
  for(const o of MACHS){
    const p=iso(o.i+.5,o.j+.5,1),y=p[1]-46+Math.sin(time*3+o.id)*1.5;
    if(o.state==='build')badge(c,p[0],y,'#e5a019',$t`工`,(o.prog+.5)/MACH[o.kind].build);
    else if(o.state==='fault')badge(c,p[0],y,o.waitSpare||o.waitCrew?'#9a3b30':'#e5483b','!');
    else if(alertOf(o))badge(c,p[0],y,'#f08a24','⚠');
    else if(o.pm||o.tune||o.opt)badge(c,p[0],y,'#2f9fb3',$t`檢`);
  }
}
function floatText(x,y,e,txt,col){const p=iso(x,y,e);floats.push({x:p[0],y:p[1]-30,txt,col,t:0,world:true})}
function floatTextScreen(txt,col){floats.push({x:W/2,y:H*.42,txt,col,t:0,world:false})}
function drawFloats(c){
  for(const f of floats){
    const a=1-clamp((f.t-1.1)/.7,0,1),dy=-f.t*22;
    c.save();
    if(f.world){c.translate(f.x,f.y+dy);c.scale(1/cam.z,1/cam.z)}else{c.setTransform(DPR,0,0,DPR,0,0);c.translate(f.x,f.y+dy*2)}
    c.globalAlpha=a;c.font=`700 ${f.world?16:30}px "Barlow Condensed",sans-serif`;c.textAlign='center';c.lineWidth=4;c.strokeStyle='rgba(10,25,30,.7)';c.strokeText(f.txt,0,0);c.fillStyle=f.col;c.fillText(f.txt,0,0);c.restore();
  }
}
