// 智慧工廠 — 生活感：日夜循環、廠房燈光、堆高機、作業員、數據封包、粒子特效、月份橫幅
'use strict';
const DAY_LEN=160; // 一個日夜循环的秒數
const FX={cars:[],birds:[],parts:[],stars:[],roads:[],packets:[],workers:[],birdT:8,pktT:0,glow:{},night:0,dusk:0,sunH:1};

// ---------- 日夜 ----------
function dayState(){
  if(!SETTINGS.daynight||RM)return {night:0,dusk:0,sunH:1};
  const dayT=(time/DAY_LEN+.32)%1,sunH=Math.sin(2*Math.PI*(dayT-.25));
  const night=clamp((.12-sunH)/.55,0,1)*.82;
  const dusk=Math.max(0,1-Math.abs(sunH-.03)/.3);
  return {night,dusk,sunH};
}
const mixC=(a,b,t)=>a.map((v,k)=>Math.round(lerp(v,b[k],t)));
const rgb=c=>`rgb(${c[0]},${c[1]},${c[2]})`;
function drawSky(c){
  const {night,dusk}=FX;
  let top=[214,232,238],mid=[178,206,216],bot=[136,170,184];
  top=mixC(top,[246,198,170],dusk*.6);mid=mixC(mid,[236,160,140],dusk*.55);bot=mixC(bot,[150,110,130],dusk*.5);
  top=mixC(top,[10,20,44],night);mid=mixC(mid,[18,32,62],night);bot=mixC(bot,[26,42,72],night);
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,rgb(top));g.addColorStop(.55,rgb(mid));g.addColorStop(1,rgb(bot));
  c.fillStyle=g;c.fillRect(0,0,W,H);
  if(night>.05){
    if(!FX.stars.length)for(let k=0;k<140;k++)FX.stars.push({x:VR(),y:VR()*.7,r:VR()*1.2+.3,p:VR()*6});
    for(const s of FX.stars){const a=night*(.45+.55*Math.sin(time*1.7+s.p*5))*.9;if(a<.05)continue;c.fillStyle=`rgba(230,240,255,${a})`;c.beginPath();c.arc(s.x*W,s.y*H,s.r,0,6.283);c.fill()}
  }
}
// 夜晚：先整體壓暗（multiply），再用 lighter 疊上燈光；工廠是 24 小時運轉，廠房裡燈火通明
function drawNight(c){
  const n=FX.night,d=FX.dusk;
  if(n<.02&&d<.05)return;
  c.save();c.setTransform(DPR,0,0,DPR,0,0);c.globalCompositeOperation='multiply';
  let col=mixC([255,255,255],[255,214,186],d*.55);col=mixC(col,[84,100,156],n);
  c.fillStyle=rgb(col);c.fillRect(0,0,W,H);c.restore();
  if(n<.08)return;
  c.save();c.globalCompositeOperation='lighter';
  const L=(x,y,s,k,a)=>{const g=FX.glow[k];c.globalAlpha=Math.min(1,a*n*1.3);c.drawImage(g,x-s,y-s,s*2,s*2)};
  // 廠房天花板燈：每隔兩格一盞
  for(const p of S.parcels){if(!p.owned)continue;for(let j=p.py*PS+1;j<p.py*PS+PS;j+=2)for(let i=p.px*PS+1;i<p.px*PS+PS;i+=2){const t=tile(i,j);if(!t||t.t!=='floor')continue;const q=iso(i+.5,j+.5,1);L(q[0],q[1],30,'white',.22)}}
  for(const o of MACHS){if(o.state==='build')continue;const q=iso(o.i+.5,o.j+.5,1);const col=o.state==='fault'?'red':alertOf(o)?'warm':'green';L(q[0]+6,q[1]-30,7,col,.9)}
  for(const o of FACS){const q=iso(o.i+.5,o.j+.5,1);if(o.kind==='srv'){L(q[0]-4,q[1]-16,10,'cyan',.8);L(q[0]+6,q[1]-12,10,'cyan',.6)}else if(o.kind==='gw'&&NET.up.get(o))L(q[0],q[1]-24,7,'cyan',.9)}
  for(const car of FX.cars){const q=carPos(car),f=sv(car.dx,car.dy),l=Math.hypot(f[0],f[1])||1;L(q[0]+f[0]/l*7,q[1]+f[1]/l*7-2,6,'white',.9);L(q[0],q[1]-12,3,Math.sin(time*6)>0?'warm':'white',.8)}
  c.restore();
}
function makeGlow(rgbS){const cv=document.createElement('canvas');cv.width=cv.height=64;const g=cv.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,`rgba(${rgbS},1)`);gr.addColorStop(.25,`rgba(${rgbS},.55)`);gr.addColorStop(1,`rgba(${rgbS},0)`);g.fillStyle=gr;g.fillRect(0,0,64,64);return cv}

// ---------- 堆高機與作業員 ----------
function fxRebuild(){
  if(!FX.glow.warm)Object.assign(FX.glow,{warm:makeGlow('255,196,110'),white:makeGlow('235,245,255'),red:makeGlow('255,70,60'),cyan:makeGlow('140,230,255'),green:makeGlow('110,255,150')});
  FX.roads=S.tiles.filter(t=>t.road&&parcelAt(t.i,t.j).owned);
  const nCars=RM?0:Math.min(6,Math.floor(FX.roads.length/8));
  FX.cars=FX.cars.filter(c=>c.a&&c.a.road&&tile(c.a.i,c.a.j)===c.a&&FX.roads.includes(c.a)).slice(0,nCars);
  while(FX.cars.length<nCars){const a=FX.roads[Math.floor(VR()*FX.roads.length)];const car={a,b:a,t:1,dx:1,dy:0,sp:.35+VR()*.3,load:VR()<.6};pickNext(car);FX.cars.push(car)}
  // 每兩台機台一位作業員，在機台旁邊走動
  const M=MACHS.filter(o=>o.state!=='build'),nw=RM?0:Math.min(12,Math.ceil(M.length/1.5));
  FX.workers=FX.workers.filter(w=>byId.has(w.home)).slice(0,nw);
  while(FX.workers.length<nw&&M.length){const o=M[FX.workers.length%M.length];FX.workers.push({home:o.id,x:o.i+.5,y:o.j+1.1,tx:o.i+.5,ty:o.j+1.1,wait:VR()*3,ph:VR()*6,col:['#3d6fa8','#2f8f6a','#5b6a73','#3d6fa8'][Math.floor(VR()*4)]})}
  FX.packets=[];
}
function pickNext(car){
  const a=car.b,nb=DIR4.map(([x,y])=>tile(a.i+x,a.j+y)).filter(t=>t&&t.road&&parcelAt(t.i,t.j).owned);
  let opts=nb.filter(t=>t!==car.a);if(!opts.length)opts=nb;if(!opts.length){car.t=1;return}
  car.a=a;car.b=opts[Math.floor(VR()*opts.length)];car.t=0;car.dx=car.b.i-a.i;car.dy=car.b.j-a.j;
}
function carPos(car){
  const x=lerp(car.a.i,car.b.i,car.t)+.5+car.dy*.14,y=lerp(car.a.j,car.b.j,car.t)+.5-car.dx*.14;
  return iso(x,y,1);
}
function drawCars(c){for(const car of FX.cars)drawFork(c,car)}
function drawFork(c,car){
  {
    const p=carPos(car),along=car.dx!==0,fx=along?car.dx*.13:0,fy=along?0:car.dy*.13;
    c.save();c.translate(p[0],p[1]);
    shadowEl(c,1,1,6,2.4,.2);
    box(c,0,0,along?.2:.13,along?.13:.2,3.6,0,'#f2b632','#f2b632','#c98d18');
    box(c,-fx*.4,-fy*.4,.09,.09,2.6,3.6,null,'#30363a','#24292c');
    // 貨叉與棧板
    box(c,fx,fy,along?.06:.14,along?.14:.06,6,.2,'#444','#555','#333');
    if(car.load)box(c,fx*1.5,fy*1.5,.14,.14,3,1,'#c9955a','#d8a66a','#a87a42');
    c.restore();
  }
}
function drawWorker(c,x,y,col,walk,ph,hat){
  const step=walk?Math.sin(time*11+ph)*1:0,bob=walk?Math.abs(Math.sin(time*11+ph))*.6:0;
  c.save();c.translate(x,y);c.scale(1.5,1.5);
  shadowEl(c,.5,.3,2.4,.9,.25);
  c.strokeStyle='#2d2d2d';c.lineWidth=.9;c.lineCap='round';c.beginPath();c.moveTo(-.7,-2.6);c.lineTo(-.7+step*.5,0);c.moveTo(.7,-2.6);c.lineTo(.7-step*.5,0);c.stroke();
  c.fillStyle=col;c.beginPath();c.ellipse(0,-4.6-bob,1.9,2.6,0,0,6.283);c.fill();c.strokeStyle=OL;c.lineWidth=.4;c.stroke();
  c.fillStyle='#f2c9a0';c.beginPath();c.arc(0,-8.1-bob,1.5,0,6.283);c.fill();c.stroke();
  c.fillStyle=hat||'#f2c230';c.beginPath();c.ellipse(0,-8.9-bob,1.9,1,0,Math.PI,0);c.fill();c.beginPath();c.arc(0,-9-bob,1.5,Math.PI,0);c.fill();c.stroke();
  c.restore();
}
function drawWorkers(c){
  for(const w of FX.workers){const t=tile(Math.floor(w.x),Math.floor(w.y));if(!t)continue;const p=iso(w.x,w.y,elev(t));drawWorker(c,p[0],p[1],w.col,w.wait<=0,w.ph)}
}
function workersUpdate(dt){
  for(const w of FX.workers){
    if(w.wait>0){w.wait-=dt;continue}
    const dx=w.tx-w.x,dy=w.ty-w.y,d=Math.hypot(dx,dy);
    if(d<.04){w.wait=2+VR()*5;const o=byId.get(w.home);if(!o)continue;
      const spots=[[o.i+.5,o.j+1.15],[o.i+1.15,o.j+.5],[o.i-.15,o.j+.5],[o.i+.5,o.j-.15]].filter(([x,y])=>{const t=tile(Math.floor(x),Math.floor(y));return t&&t.t==='floor'&&!t.o});
      const s=spots[Math.floor(VR()*spots.length)];if(s){w.tx=s[0];w.ty=s[1]}continue}
    const s=Math.min(d,.5*dt);w.x+=dx/d*s;w.y+=dy/d*s;
  }
}

// ---------- 數據封包：機台 → 閘道器 → 機房 ----------
function packetsUpdate(dt){
  if(RM||!NET)return;
  FX.pktT-=dt;
  if(FX.pktT<=0){FX.pktT=.18;
    const src=MACHS.filter(o=>o.state!=='build'&&sensList(o).length&&NET.asg.get(o));
    for(let k=0;k<2&&src.length;k++){const o=src[Math.floor(VR()*src.length)],g=NET.asg.get(o),ks=sensList(o),key=ks[Math.floor(VR()*ks.length)];
      const srv=facsOf('srv').sort((a,b)=>Math.hypot(a.i-g.i,a.j-g.j)-Math.hypot(b.i-g.i,b.j-g.j))[0];
      const up=NET.up.get(g),drop=!up||VR()<(NET.loss.get(g)||0)*1.2;
      FX.packets.push({a:[o.i+.5,o.j+.5,2],b:[g.i+.5,g.j+.5,2.6],c:srv&&up?[srv.i+.5,srv.j+.5,2.2]:null,t:0,col:SENS[key].col,drop})}
  }
  for(const p of FX.packets)p.t+=dt*(p.leg2?.9:1.3);
  FX.packets=FX.packets.filter(p=>{if(p.t<1)return true;if(!p.leg2&&p.c&&!p.drop){p.leg2=true;p.t=0;p.a=p.b;p.b=p.c;return true}return false});
}
function drawPackets(c){
  if(!FX.packets.length)return;
  c.save();
  for(const p of FX.packets){
    const k=p.t,x=lerp(p.a[0],p.b[0],k),y=lerp(p.a[1],p.b[1],k),z=lerp(p.a[2],p.b[2],k)+Math.sin(k*Math.PI)*1.2;
    const q=iso(x,y,z);
    if(p.drop&&k>.55){const a=1-(k-.55)/.45;c.fillStyle=`rgba(255,80,60,${a})`;c.beginPath();c.arc(q[0],q[1]+(k-.55)*30,2.6,0,6.283);c.fill();continue}
    c.globalCompositeOperation='lighter';c.fillStyle='rgba(140,230,255,.35)';c.beginPath();c.arc(q[0],q[1],5,0,6.283);c.fill();
    c.globalCompositeOperation='source-over';c.fillStyle=p.col;c.beginPath();c.arc(q[0],q[1],2.3,0,6.283);c.fill();c.strokeStyle='#fff';c.lineWidth=.8;c.stroke();
  }
  c.restore();
}

// ---------- 鳥群（廠區上空） ----------
function drawBirds(c){
  for(const f of FX.birds){
    for(const b of f.list){
      const x=f.x+b.ox,y=f.y+b.oy;
      const flap=Math.sin(time*9+b.ph)*3,yy=y-110;
      c.strokeStyle=FX.night>.4?'rgba(220,230,240,.7)':'rgba(30,40,45,.75)';c.lineWidth=1.1;c.lineCap='round';
      c.beginPath();c.moveTo(x-4,yy-flap);c.quadraticCurveTo(x-1.5,yy-1,x,yy);c.quadraticCurveTo(x+1.5,yy-1,x+4,yy-flap);c.stroke();
    }
  }
}

// ---------- 粒子 ----------
function fxDust(i,j,e,big){
  if(RM)return;const p=iso(i+.5,j+.5,e);
  for(let k=0;k<(big?18:11);k++){const a=VR()*6.283,s=VR()*(big?28:18)+8;FX.parts.push({x:p[0],y:p[1],vx:Math.cos(a)*s,vy:Math.sin(a)*s*.5-6,life:0,max:.7+VR()*.5,r:3+VR()*3,grow:big?18:12,col:big?'150,150,145':'190,190,180',kind:'dust'})}
}
function fxSparkle(i,j,e,hgt){
  if(RM)return;const p=iso(i+.5,j+.5,e);
  for(let k=0;k<26;k++){const a=VR()*6.283,s=20+VR()*45;FX.parts.push({x:p[0],y:p[1]-hgt*(.4+VR()*.6),vx:Math.cos(a)*s,vy:Math.sin(a)*s-15,life:0,max:.9+VR()*.7,r:1.4+VR()*1.6,col:VR()<.5?'255,214,90':'160,240,255',kind:'spark'})}
  FX.parts.push({x:p[0],y:p[1],life:0,max:1.1,kind:'ring'});
}
function drawParts(c){
  for(const q of FX.parts){
    const k=q.life/q.max,a=1-k;
    if(q.kind==='dust'){c.fillStyle=`rgba(${q.col},${.45*a})`;c.beginPath();c.arc(q.x,q.y,q.r+q.grow*k,0,6.283);c.fill()}
    else if(q.kind==='ring'){c.strokeStyle=q.red?`rgba(255,80,60,${a*.9})`:`rgba(255,214,90,${a*.9})`;c.lineWidth=2.4*a+.4;c.beginPath();c.ellipse(q.x,q.y,10+44*k,5+22*k,0,0,6.283);c.stroke()}
    else{c.save();c.globalCompositeOperation='lighter';c.fillStyle=`rgba(${q.col},${a})`;c.translate(q.x,q.y);c.rotate(q.life*4);c.fillRect(-q.r,-q.r*.3,q.r*2,q.r*.6);c.fillRect(-q.r*.3,-q.r,q.r*.6,q.r*2);c.restore()}
  }
}

// ---------- 每幀更新 ----------
function fxUpdate(dt){
  Object.assign(FX,dayState());
  for(const car of FX.cars){if(car.t>=1)pickNext(car);else car.t=Math.min(1,car.t+dt*car.sp)}
  if(S){workersUpdate(dt);packetsUpdate(dt)}
  if(!RM&&S){FX.birdT-=dt;if(FX.birdT<=0&&FX.birds.length<1){
    const side=VR()<.5,y0=lerp(0,N*TH,VR()),x0=side?-N*TW/2-60:N*TW/2+60,vx=(side?1:-1)*(38+VR()*14),n=4+Math.floor(VR()*3),list=[];
    for(let k=0;k<n;k++){const r=Math.ceil(k/2),sd=k%2?1:-1;list.push({ox:-Math.sign(vx)*r*9,oy:sd*r*6,ph:VR()*6})}
    FX.birds.push({x:x0,y:y0,vx,vy:(VR()-.5)*10,list});FX.birdT=24+VR()*20}}
  for(const f of FX.birds){f.x+=f.vx*dt;f.y+=f.vy*dt}
  FX.birds=FX.birds.filter(f=>Math.abs(f.x)<N*TW/2+120);
  for(const q of FX.parts){q.life+=dt;if(q.vx!=null){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.92;q.vy=q.vy*.92+(q.kind==='spark'?30*dt:0)}}
  FX.parts=FX.parts.filter(q=>q.life<q.max);
}

// ---------- 月份橫幅與月底特效 ----------
function fxBanner(title,sub){
  const el=$('#qbanner');if(!el)return;
  el.innerHTML=`<b>${title}</b><span>${sub}</span>`;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
}
function fxAfterReport(rep){
  const se=season();
  fxBanner(dateLabel(S.turn),$t`${se.name}季・${se.label}`);
  let n=0;for(const id of (rep&&rep.builtIds)||[]){const o=byId.get(id);if(!o)continue;setTimeout(()=>fxSparkle(o.i,o.j,elev(tile(o.i,o.j)),24),200+n*180);n++}
  if(n)setTimeout(()=>sfx('complete'),200);
}
// 資金數字滾動
const ROLL={v:null,raf:0};
function rollCash(target,html){
  const el=$('#c-cash').querySelector('.v');
  if(ROLL.v==null||SBX()||RM){ROLL.v=target;el.innerHTML=html(target);return}
  const from=ROLL.v,diff=target-from;if(Math.abs(diff)<.05){el.innerHTML=html(target);ROLL.v=target;return}
  const chip=$('#c-cash');chip.classList.remove('flash-up','flash-down');void chip.offsetWidth;chip.classList.add(diff>0?'flash-up':'flash-down');
  const t0=performance.now();cancelAnimationFrame(ROLL.raf);
  const step=now=>{const k=Math.min(1,(now-t0)/650),e=1-Math.pow(1-k,3);ROLL.v=from+diff*e;el.innerHTML=html(ROLL.v);if(k<1)ROLL.raf=requestAnimationFrame(step)};
  ROLL.raf=requestAnimationFrame(step);
}
