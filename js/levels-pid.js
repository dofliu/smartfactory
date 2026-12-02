// 智慧工廠 — 「自動控制與實習」關卡：受控體、步階測試情境、規格
'use strict';
// scen：pv0 起始穩態、steps 設定值步階、dist 干擾時間、dur 測試長度（秒）、band 安定範圍、win 評估區間
// specs：主要規格全部達成 2 顆星；加分規格（bonus）也達成 3 顆星
const PID_LEVELS=[
  {id:'pid1',course:'pid',no:1,mode:'pid',plant:'tank',name:$t`手動與自動`,tag:$t`開迴路・閉迴路`,diff:1,
    desc:$t`水箱的進水泵浦可以手動設定開度，也可以交給比例控制器自動調整。測試時液位設定值從 50 % 升到 60 %，一分鐘後出水閥被開大（干擾）。手動開度調得再準，干擾一來液位就跑掉；閉迴路控制會自己修正。`,
    modes:['man','p'],prm0:{mode:'man',mv:50,kp:1,bias:50},rng:{kp:[0,15,.1]},distName:$t`開大出水閥`,win:60,speed:4,
    scen:{pv0:50,sv0:50,steps:[{t:2,sv:60}],dist:[{t:60,on:true}],dur:120,band:3},
    specs:[{k:'sse',max:4},{k:'dsse',max:10},{k:'dsse',max:6,bonus:true},{k:'mvn',max:3,bonus:true}],
    learn:[$t`手動（開迴路）：MV 固定，液位只由水箱本身決定，出水閥一開大液位就往下掉`,$t`比例控制 P：MV＝偏壓＋Kp ×（SV − PV），誤差越大泵浦開越大`,$t`Kp 越大，干擾後的誤差越小；但水管有 1.5 秒的延遲，Kp 太大液位會上下振盪`]},
  {id:'pid2',course:'pid',no:2,mode:'pid',plant:'oven',name:$t`ON-OFF 控制`,tag:$t`遲滯與開關次數`,diff:2,
    desc:$t`烤箱加熱器只有開和關（固態繼電器 SSR）。溫度低於設定值就加熱、高於就關掉——簡單，但溫度一定會上下擺動。遲滯寬度太窄，繼電器開關太頻繁會很快壞掉；太寬，溫度又擺得太大。`,
    modes:['onoff'],prm0:{mode:'onoff',hyst:0},distName:$t`打開爐門`,win:300,speed:10,
    scen:{pv0:25,sv0:25,steps:[{t:2,sv:180}],dur:300,band:5,win:[120,300]},
    specs:[{k:'band',max:22},{k:'sw',max:18},{k:'band',max:20,bonus:true},{k:'sw',max:16,bonus:true}],
    learn:[$t`ON-OFF：PV 低於 SV − 遲滯/2 時加熱器 ON，高於 SV ＋ 遲滯/2 時 OFF`,$t`烤箱有 4 秒的無效時間（熱要一段時間才傳到感測器），所以溫度擺動一定比遲滯寬度大`,$t`評估區間是 120～300 秒：溫度偏差要小，繼電器動作次數也要少`]},
  {id:'pid3',course:'pid',no:3,mode:'pid',plant:'tank',name:$t`比例控制`,tag:$t`穩態誤差`,diff:2,
    desc:$t`只用比例控制把水箱從 40 % 升到 70 %。你會發現液位停在差一點點的地方——這就是 P 控制的穩態誤差（偏差）。加大 Kp 可以縮小偏差，但會超越；調整偏壓（手動重置）可以把偏差消掉。`,
    modes:['p'],prm0:{mode:'p',kp:1,bias:50},rng:{kp:[0,10,.1]},distName:$t`開大出水閥`,win:60,speed:4,
    scen:{pv0:40,sv0:40,steps:[{t:2,sv:70}],dur:90,band:3},
    specs:[{k:'os',max:12},{k:'sse',max:3},{k:'sse',max:.5,bonus:true}],
    learn:[$t`穩態時液位不動，泵浦流量剛好等於出水量；P 控制要有誤差，MV 才會離開偏壓`,$t`偏差 ≈ 需要的 MV 變化 ÷ Kp：Kp 越大偏差越小，但超越量越大`,$t`把偏壓調成液位 70 % 時需要的開度，誤差就會趨近 0——積分控制就是自動做這件事`]},
  {id:'pid4',course:'pid',no:4,mode:'pid',plant:'oven',name:$t`PI 控制`,tag:$t`積分飽和`,diff:3,
    desc:$t`烤箱從室溫升到 200 °C。PI 控制的積分會消除穩態誤差，但升溫時加熱器長時間開到 100 %，積分還在一直累加（積分飽和），到了設定值也停不下來，溫度大幅超越。`,
    modes:['pi'],prm0:{mode:'pi',kp:1,ti:20,aw:false},rng:{kp:[0,10,.1],ti:[1,200,1]},aw:true,distName:$t`打開爐門`,win:300,speed:10,ylim:[0,300],
    scen:{pv0:25,sv0:25,steps:[{t:2,sv:200}],dur:400,band:3},
    specs:[{k:'os',max:5},{k:'sse',max:.5},{k:'ts',max:90,bonus:true}],
    learn:[$t`積分 I：誤差 × 時間的累積，Ti 越小積分越快；只要還有誤差，MV 就會繼續變`,$t`MV 已經 100 % 時積分再加也沒用，反而在溫度到了之後要花很久才「退」回來`,$t`勾選「積分防飽和」：MV 頂到 0 或 100 % 時暫停積分；或把 Ti 調大讓積分慢一點`]},
  {id:'pid5',course:'pid',no:5,mode:'pid',plant:'motor',name:$t`PID 速度控制`,tag:$t`微分與雜訊`,diff:4,
    desc:$t`馬達從靜止加速到 1,500 rpm，4 秒時加上負載剎車。轉速計的訊號有雜訊。微分 D 能抑制超越，讓你可以把 Kp 調高、對負載反應更快；但微分也會放大雜訊，讓驅動器的輸出抖個不停。`,
    modes:['pi','pid'],prm0:{mode:'pi',kp:.05,ti:.3,td:0},rng:{kp:[0,1,.01],ti:[.05,5,.05],td:[0,.5,.01]},distName:$t`加上負載`,win:10,speed:1,
    scen:{pv0:0,sv0:0,steps:[{t:.5,sv:1500}],dist:[{t:4,on:true}],dur:8,band:45},
    specs:[{k:'os',max:6},{k:'ts',max:1.5},{k:'dmax',max:90},{k:'mvn',max:5},{k:'dmax',max:70,bonus:true}],
    learn:[$t`Kp 越大，負載加上時轉速掉得越少；但 PI 的 Kp 一大就會超越`,$t`微分 D（量測值微分）：轉速上升得快時提前減少輸出，抑制超越`,$t`Td 太大，雜訊被微分放大，操作量抖動超過 5 % 就不合格；試試小一點的 Td`]},
  {id:'pid6',course:'pid',no:6,mode:'pid',plant:'tri',name:$t`Ziegler–Nichols 調諧`,tag:$t`臨界增益法`,diff:5,
    desc:$t`三個水槽串聯，反應很慢、又不好調。先用 P 控制慢慢加大 Kp，找到液位剛好持續振盪的臨界增益 Ku 與振盪週期 Tu；再用 Ziegler–Nichols 公式算出 PID 參數，最後微調。`,
    modes:['p','pid'],prm0:{mode:'p',kp:2,bias:15,ti:20,td:0},rng:{kp:[0,10,.1],ti:[1,100,.5],td:[0,20,.1]},showTu:true,distName:$t`減少進水`,win:120,speed:4,
    scen:{pv0:30,sv0:30,steps:[{t:2,sv:50}],dur:200,band:1},
    specs:[{k:'sse',max:.5},{k:'ts',max:60},{k:'os',max:55},{k:'os',max:20,bonus:true},{k:'ts',max:40,bonus:true}],
    learn:[$t`步驟一：P 模式做步階測試，Kp 從小慢慢加大，直到液位持續等幅振盪：此時 Kp＝Ku，量到的週期就是 Tu`,$t`步驟二：Ziegler–Nichols PID：Kp＝0.6 Ku、Ti＝Tu / 2、Td＝Tu / 8`,$t`ZN 的結果通常超越量偏大（約 50 %）；降低 Kp、加大 Ti 與 Td 微調，達成加分規格`]},
];
// 參考參數（驗證工具與「參考參數」選單使用）
const PID_REF={pid1:{mode:'p',kp:5,bias:50},pid2:{mode:'onoff',hyst:10},pid3:{mode:'p',kp:2,bias:59},pid4:{mode:'pi',kp:2,ti:20,aw:true},pid5:{mode:'pid',kp:.2,ti:.8,td:.03},pid6:{mode:'pid',kp:1.6,ti:16,td:4}};
for(const L of PID_LEVELS){L.ref=PID_REF[L.id];L.map={gen:'lab',N:12,seed:77};L.noEvents=true;L.goals=[];L.turns=null}
addLevels(PID_LEVELS);
