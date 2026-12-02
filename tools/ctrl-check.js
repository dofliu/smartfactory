// 實習課程檢查：PLC 參考解答必須通過、常見錯誤必須失敗；PID 參考參數三顆星、預設參數不過關；
// 另外用介面實際點出第 1 關的階梯圖，並截圖每一關到 tools/out/
// 用法：node tools/ctrl-check.js [phone]
const {chromium,devices}=require('playwright');const path=require('path');const fs=require('fs');
const out=path.resolve(__dirname,'out');fs.mkdirSync(out,{recursive:true});
const phone=process.argv.includes('phone');
// 每一關的常見錯誤（精簡寫法同 levels-plc.js 的 sol）
const WRONG={
  plc1:[[{c:['X0'],o:'Y0'},{c:['X0','X1'],o:'Y1'},{c:['X2'],o:'Y2'}]],
  plc2:[[{c:['X0','!X1'],o:'Y0'},{c:['Y0'],o:'Y1'},{c:['!Y0'],o:'Y2'}],[{c:['X0'],o:'Y0',l:[0]},{c:['Y0']},{c:['Y0'],o:'Y1'},{c:['!Y0'],o:'Y2'}]],
  plc3:[[{c:['X0','!X2'],o:'Y0',l:[0]},{c:['Y0']},{c:['X1','!X2'],o:'Y1',l:[0]},{c:['Y1']}]],
  plc4:[[{c:['X0','!T2'],o:'T0 K50'},{c:['T0'],o:'T1 K20'},{c:['T1'],o:'T2 K50'},{c:['X0'],o:'Y0'},{c:['T0'],o:'Y1'},{c:['T1'],o:'Y2'}],[{c:['X0'],o:'T0 K50'},{c:['T0'],o:'T1 K20'},{c:['T1'],o:'T2 K50'},{c:['X0','!T0'],o:'Y0'},{c:['T0','!T1'],o:'Y1'},{c:['T1'],o:'Y2'}]],
  plc5:[[{c:['X0','!X1'],o:'Y0',l:[0]},{c:['Y0']},{c:['X2'],o:'C0 K5'},{c:['C0'],o:'Y1'},{c:['X3'],o:'R C0'}],[{c:['X0','!X1','!C0'],o:'Y0',l:[0]},{c:['Y0']},{c:['X2'],o:'C0 K6'},{c:['C0'],o:'Y1'},{c:['X3'],o:'R C0'}]],
  plc6:[[{c:['X0'],o:'Y0'},{c:['X2'],o:'Y1'}],[{c:['^X0','X1','X3'],o:'S M0'},{c:['M0','X2'],o:'S M1'},{c:['M1','X4'],o:'S M2'},{c:['M2','X1'],o:'S M3'},{c:['M0','!M2'],o:'Y0'},{c:['M1','!M3'],o:'Y1'}]],
  plc7:[[{c:['X0','!X1'],o:'Y0',l:[0]},{c:['Y0']},{c:['X3'],o:'Y1'}],[{c:['X0','!X1'],o:'Y0',l:[0]},{c:['Y0']},{c:['X2'],o:'Y1'}]],
};
(async()=>{const b=await chromium.launch();
const ctx=phone?await b.newContext({...devices['iPhone 13']}):await b.newContext({viewport:{width:1280,height:800}});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file://'+path.resolve(__dirname,'..','index.html')+'#admin');await p.waitForTimeout(1200);
await p.screenshot({path:out+'/ctrl-00-courses.png'});
await p.evaluate(()=>window.__wft.adminSave(Object.fromEntries(LEVELS.map(l=>[l.id,'open']))));
let bad=0;
const res=await p.evaluate(WRONG=>{const W=window.__wft,o=[];
  for(const L of W.LEVELS.filter(l=>l.mode==='plc')){W.enterState(W.newState(L.id));
    const ref=W.plcRunTests(W.parseSol(L.sol)),wr=(WRONG[L.id]||[]).map(s=>W.plcRunTests(W.parseSol(s)).every(x=>x.ok));
    o.push({id:L.id,ref:ref.every(x=>x.ok),refFail:ref.filter(x=>!x.ok).map(x=>x.name+'：'+x.msg),rungs:W.rungCount(W.parseSol(L.sol)),par:L.par,empty:W.plcRunTests({rows:[]}).every(x=>x.ok),wrongPassed:wr.filter(Boolean).length,wrong:wr.length})}
  const base={mode:'man',mv:50,kp:1,ti:20,td:0,hyst:4,bias:50,aw:false};
  for(const L of W.LEVELS.filter(l=>l.mode==='pid')){
    const r=W.judge(L,W.runScenario(L,Object.assign({},base,L.ref)).m),d=W.judge(L,W.runScenario(L,Object.assign({},base,L.prm0)).m);
    o.push({id:L.id,ref:r.stars===3,refStars:r.stars,def:d.stars,rows:r.rows.map(x=>`${x.s.k}${x.s.bonus?'*':''}=${isFinite(x.v)?x.v.toFixed(2):x.v}≤${x.s.max}`).join(' ')})}
  return o},WRONG);
for(const r of res){const ok=r.ref&&!r.empty&&!r.wrongPassed&&(r.rungs==null||r.rungs<=r.par)&&!r.def;if(!ok)bad++;console.log((ok?'OK  ':'BAD ')+JSON.stringify(r))}
// 用介面點出第 1 關：Y0＝X0・X1、Y1＝X0＋X1、Y2＝/X2
await p.evaluate(()=>{window.__wft.startLevel('plc1',true);closeModal()});await p.waitForTimeout(300);
const put=async(r,c,k,a)=>{await p.click(`.ld-${c==='o'?'coil':'cell'}[data-r="${r}"][data-c="${c}"]`);await p.click(`#plcPick [data-k="${k}"]`);await p.click(`#plcPick [data-a="${a}"]`);await p.click('#pkOk')};
await put(0,0,'no','X0');await put(0,1,'no','X1');await put(0,'o','out','Y0');
await put(1,0,'no','X0');await put(1,'o','out','Y1');await put(2,0,'no','X1');await p.click('.ld-lk[data-r="1"][data-b="0"]');
await p.click('#ldAdd');await put(3,0,'nc','X2');await put(3,'o','out','Y2');
await p.click('#plcTest');await p.waitForTimeout(900);
const ui=await p.evaluate(()=>({stars:(window.__wft.PROGRESS.plc1||{}).stars,modal:!document.querySelector('#modal').hidden,txt:document.querySelector('#mcard').innerText.slice(0,60)}));
console.log((ui.stars===3?'OK  ':'BAD ')+'UI plc1 '+JSON.stringify(ui));if(ui.stars!==3)bad++;
await p.screenshot({path:out+'/ctrl-plc1-pass.png'});
// 每一關截圖：PLC 載入參考解答後執行；PID 套用參考參數跑幾秒
for(const r of res){
  await p.evaluate(id=>{const W=window.__wft;W.startLevel(id,true);closeModal();const L=W.LV;if(L.mode==='plc'){W.S.prog=W.parseSol(L.sol);plcPanel();document.querySelector('#plcRun').click()}else{Object.assign(W.S.pid,L.ref);pidReset();PIDS.speed=10}},r.id);
  if(r.id.startsWith('plc'))await p.evaluate(()=>{for(const a of ['X0'])if(PLC.ui)PLC.ui[a]=true});
  await p.waitForTimeout(400);await p.evaluate(()=>{if(PLC.ui&&LV.mode==='plc'&&LV.rig.panel.pb)PLC.ui.X0=false});
  await p.waitForTimeout(3200);await p.screenshot({path:`${out}/ctrl-${r.id}.png`});
}
console.log('ERRORS',JSON.stringify(errs.slice(0,10)));await b.close();process.exit(bad||errs.length?1:0)})();
