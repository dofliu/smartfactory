// 事件動畫檢查：在測試關卡逐一強制觸發事件，截下事件演出與結算演出
// 用法：node tools/cine-check.js [phone] [事件 id,…]
const {chromium,devices}=require('playwright');const path=require('path');const fs=require('fs');
const phone=process.argv.includes('phone'),hash=process.argv.includes('en')?'#lang=en':'';
const only=(process.argv.find(a=>/^[a-z,]+$/i.test(a)&&a!=='phone'&&a!=='en')||'').split(',').filter(Boolean);
const IDS=only.length?only:['rush','bearing','netdown','sensorFail','shortage','defect','audit','orderUp','matUp'];
const out=path.resolve(__dirname,'out','cine'+(hash?'-en':'')+(phone?'-phone':''));fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch();
const p=await b.newPage(phone?{...devices['iPhone 13']}:{viewport:{width:1280,height:800}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file://'+path.resolve(__dirname,'..','index.html')+hash);await p.waitForTimeout(1200);
await p.evaluate(()=>{try{localStorage.setItem('smartfactory:tutDone','1')}catch(e){};window.__wft.startLevel('sandbox',true);closeModal();
  const g=window.__wft,S=g.S;S.sbx.events=true;sbxLine();S.turn=4;
});
await p.waitForTimeout(800);
const res=[];
for(const id of IDS){
  const ok=await p.evaluate(id=>{const S=window.__wft.S;if(id==='bearing'&&S._blind){}
    S.sbx.force=id;closeModal();endTurn();return CINE.on&&CINE.kind===id},id);
  await p.waitForTimeout(phone?1500:1300);
  await p.screenshot({path:`${out}/${id}-pre.png`});
  await p.waitForFunction(()=>!CINE.on||CINE.phase==='post',null,{timeout:8000});
  const ch=await p.$('.choice');if(ch){await p.waitForTimeout(400);await ch.click()}
  await p.waitForTimeout(1100);
  const post=await p.evaluate(()=>CINE.on&&CINE.phase==='post');
  if(post){await p.screenshot({path:`${out}/${id}-post.png`});await p.waitForFunction(()=>!CINE.on,null,{timeout:8000})}
  await p.waitForSelector('#rGo',{timeout:4000});await p.click('#rGo');await p.waitForTimeout(400);
  await p.evaluate(()=>{for(const o of MACHS)if(o.state==='fault'){o.state='run';o.health=100}});
  res.push(`${id}: pre=${ok} post=${post}`);
}
// 點一下畫面可以略過動畫
await p.evaluate(()=>{window.__wft.S.sbx.force='orderUp';endTurn()});await p.waitForTimeout(500);
await p.mouse.click(phone?190:640,phone?420:420);await p.waitForTimeout(200);
const skipped=await p.evaluate(()=>!CINE.on||CINE.phase==='post');
res.push('tap-to-skip: '+skipped);
res.push('machines: '+await p.evaluate(()=>MACHS.length));console.log(res.join('\n'));console.log('errors:',errs.length?errs:'none');await b.close();})();
