/* MarketPulse Pro Desk — risk, journal, alerts, watchlist, calculators.
   Everything is stored only in this browser (localStorage). No order is placed. */
(function(){
"use strict";
var $=function(s,r){return (r||document).querySelector(s)};
var store={get:function(k,d){try{var v=localStorage.getItem("mppro_"+k);return v?JSON.parse(v):d}catch(e){return d}},
 set:function(k,v){try{localStorage.setItem("mppro_"+k,JSON.stringify(v))}catch(e){}}};
var fmt=function(n,d){if(!isFinite(n))return"—";return Number(n).toLocaleString("en-IN",{maximumFractionDigits:d==null?2:d})};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
function symbol(){try{if(window.MP&&MP.state&&MP.state.symbol)return String(MP.state.symbol).toUpperCase()}catch(e){} var p=new URLSearchParams(location.search);return (p.get("symbol")||"BTCUSDT").toUpperCase()}
function toast(m){var t=document.createElement("div");t.className="mppro-toast";t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.remove()},3500)}
function beep(){try{if(JSON.parse(localStorage.getItem("mp_sound"))===false)return}catch(e){} try{var C=new(window.AudioContext||window.webkitAudioContext)(),o=C.createOscillator(),g=C.createGain();o.connect(g);g.connect(C.destination);o.frequency.value=880;g.gain.value=.15;o.start();setTimeout(function(){o.stop();C.close()},400)}catch(e){} if(navigator.vibrate)navigator.vibrate([200,100,200])}

var host=document.createElement("section");host.className="panel mppro";host.id="proDesk";
host.innerHTML=
'<h2>🧭 Pro Desk <small>risk · journal · alerts · watchlist — saved in this browser only</small></h2>'+
'<div class="mppro-grid">'+
card("risk","🎯 Risk & position size",
 inp("cap","Capital ₹",100000)+inp("riskp","Risk %",1)+inp("entry","Entry",0)+inp("sl","Stop-loss",0)+
 '<div class="mppro-out" id="riskOut"></div>')+
card("journal","📓 Trade journal",
 inp("jsym","Symbol","")+inp("jentry","Entry",0)+inp("jexit","Exit",0)+inp("jqty","Qty",1)+
 '<label>Side<select id="jSide"><option>BUY</option><option>SELL</option></select></label>'+
 '<label>Mistake / note<input id="jNote" type="text" placeholder="e.g. early exit"></label>'+
 '<button class="mppro-btn" id="jAdd">Add trade</button> <button class="mppro-btn ghost" id="jCsv">Export CSV</button>'+
 '<div class="mppro-out" id="jStats"></div><div id="jList" class="mppro-list"></div>')+
card("alerts","🔔 Price alerts (this tab)",
 inp("asym","Symbol","BTCUSDT")+inp("aprice","Alert price",0)+
 '<label>When price<select id="aDir"><option value="above">goes above</option><option value="below">goes below</option></select></label>'+
 '<button class="mppro-btn" id="aAdd">Set alert</button><div id="aList" class="mppro-list"></div>'+
 '<p class="mppro-note">Crypto alerts check Binance/Bybit and stock alerts (e.g. RELIANCE, TCS.NS, AAPL) check Yahoo/TradingView every 15s while this tab is open (hidden tabs may be throttled; closed-market prices do not fire).</p>')+
card("watch","⭐ Watchlist & notes",
 '<label>Symbol<input id="wSym" type="text" placeholder="NIFTY / BTCUSDT / RELIANCE"></label>'+
 '<button class="mppro-btn" id="wAdd">Add</button> <button class="mppro-btn ghost" id="wCurrent">Add current</button>'+
 '<div id="wList" class="mppro-list"></div>'+
 '<label>Note for current symbol<textarea id="symNote" rows="2" placeholder="Your plan, levels, lessons…"></textarea></label>')+
card("calc","🧮 Calculators",
 inp("optPrem","Option premium ₹",100)+inp("optLot","Lot size",25)+inp("optLots","Lots",1)+
 '<div class="mppro-out" id="optOut"></div>'+
 inp("cmpAmt","Compound: amount ₹",100000)+inp("cmpRate","Return %/yr",12)+inp("cmpYrs","Years",10)+
 '<div class="mppro-out" id="cmpOut"></div>'+
 inp("dd","Drawdown %",20)+'<div class="mppro-out" id="ddOut"></div>')+
card("check","✅ Pre-trade checklist",
 ["Trend and timeframe agree","Entry trigger confirmed on candle close","Stop-loss decided before entry","Position size within risk limit","No major news/event in next 30 min","I can accept this loss calmly"].map(function(c,i){
   return '<label class="mppro-check"><input type="checkbox" data-check="'+i+'"> '+c+'</label>'}).join("")+
 '<div class="mppro-out" id="checkOut"></div>'+
 '<button class="mppro-btn ghost" id="backupBtn">⬇ Backup my data</button> '+
 '<label class="mppro-btn ghost">⬆ Restore<input id="restoreFile" type="file" accept=".json" hidden></label>'+
 '<p class="mppro-note">Press <b>Ctrl/⌘ + K</b> for quick symbol jump. Educational only — not financial advice.</p>')+
'</div>';
function card(id,title,body){return '<div class="mppro-card" id="mppro-'+id+'"><h3>'+title+'</h3>'+body+'</div>'}
function inp(id,label,val){var t=typeof val==="string"?"text":"number";return '<label>'+label+'<input id="'+id+'" type="'+t+'" value="'+esc(val)+'" '+(t==="number"?'step="any" inputmode="decimal"':'')+'></label>'}
var main=$("main")||document.body;main.appendChild(host);
/* UX review fix: Pro Desk watchlist/alerts used separate storage from the
   main panel, so items looked lost. Merge once into the canonical main
   stores (mp_watch2 / mp_alerts2) and keep new adds synced both ways. */
function mainStore(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function setMainStore(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
(function mergeDuplicates(){
  try{
    var mw=mainStore("mp_watch2",[]); if(!Array.isArray(mw))mw=[];
    (store.get("watch",[])||[]).forEach(function(sym){
      sym=String(sym||"").toUpperCase().trim(); if(!sym)return;
      var mode=/USDT$/.test(sym)?"crypto":(/=F$/.test(sym)?"mcom":"stock");
      if(!mw.some(function(w){return w&&w.symbol===sym&&w.mode===mode}))mw.push({mode:mode,symbol:sym,qty:0,buyPrice:0});
    });
    setMainStore("mp_watch2",mw);
    var ma=mainStore("mp_alerts2",[]); if(!Array.isArray(ma))ma=[];
    (store.get("alerts",[])||[]).forEach(function(a){
      if(!a||!a.sym||!isFinite(+a.price))return;
      var sym=String(a.sym).toUpperCase(),mode=/USDT$/.test(sym)?"crypto":"stock";
      if(!ma.some(function(x){return x.mode===mode&&x.symbol===sym&&x.side===a.dir&&Math.abs(x.price-a.price)<1e-6}))
        ma.push({mode:mode,symbol:sym,side:a.dir,price:+a.price});
    });
    setMainStore("mp_alerts2",ma);
  }catch(e){}
})();
function val(id){return parseFloat(($("#"+id)||{}).value)||0}

/* Risk */
function risk(){var cap=Math.max(0,val("cap")),rp=Math.min(100,Math.max(0,val("riskp"))),e=val("entry"),sl=val("sl"),per=Math.abs(e-sl);
 var out=$("#riskOut");if(!cap||!e||!per){out.textContent="Enter capital, entry and stop-loss.";return}
 var riskAmt=cap*rp/100,qty=Math.floor(riskAmt/per),dir=e>sl?1:-1;
 var t=function(r){return fmt(e+dir*per*r)};
 out.innerHTML="Risk amount <b>₹"+fmt(riskAmt,0)+"</b> · Qty <b>"+fmt(qty,0)+"</b> · Position ₹"+fmt(qty*e,0)+
 "<br>Targets 1R <b>"+t(1)+"</b> · 2R <b>"+t(2)+"</b> · 3R <b>"+t(3)+"</b>"+
 (qty===0?"<br>⚠️ Qty is 0 — stop is too wide for this capital/risk.":"")+
 (rp>2?"<br>⚠️ Risk above 2% per trade can cause fast drawdown.":"");
 store.set("risk",{cap:cap,rp:rp,e:e,sl:sl});}
["cap","riskp","entry","sl"].forEach(function(id){$("#"+id).addEventListener("input",risk)});
var sr=store.get("risk",null);if(sr){$("#cap").value=sr.cap;$("#riskp").value=sr.rp;$("#entry").value=sr.e;$("#sl").value=sr.sl}risk();

/* Journal */
function journal(){var j=store.get("journal",[]);return Array.isArray(j)?j.filter(function(x){return x&&isFinite(+x.pnl)}):[]}
function renderJournal(){var j=journal(),wins=j.filter(function(x){return x.pnl>0}),tot=j.reduce(function(a,x){return a+x.pnl},0);
 var wr=j.length?Math.round(wins.length/j.length*100):0;
 var avgW=wins.length?wins.reduce(function(a,x){return a+x.pnl},0)/wins.length:0;
 var losses=j.filter(function(x){return x.pnl<0}),avgL=losses.length?Math.abs(losses.reduce(function(a,x){return a+x.pnl},0)/losses.length):0;
 $("#jStats").innerHTML=j.length?("Trades <b>"+j.length+"</b> · Win rate <b>"+wr+"%</b> · Net P/L <b>₹"+fmt(tot,0)+"</b><br>Avg win ₹"+fmt(avgW,0)+" · Avg loss ₹"+fmt(avgL,0)+" · Expectancy ₹"+fmt(tot/j.length,0)+"/trade"):"No trades yet. Log every trade — winners and losers.";
 $("#jList").innerHTML=j.slice(-8).reverse().map(function(x,i){return '<div>'+esc(x.date)+' '+esc(x.sym)+' '+esc(x.side)+' '+esc(x.qty)+' · <b style="color:'+(x.pnl>=0?"#22c55e":"#ef4444")+'">₹'+fmt(x.pnl,0)+'</b> '+esc(x.note||"")+'</div>'}).join("");}
$("#jSym")&&0;$("#jsym").value=symbol();
$("#jAdd").onclick=function(){var e=val("jentry"),x=val("jexit"),q=val("jqty"),side=$("#jSide").value;
 if(!e||!x||!q){toast("Enter entry, exit and qty");return}
 var pnl=(side==="BUY"?x-e:e-x)*q,j=journal();
 j.push({date:new Date().toISOString().slice(0,10),sym:($("#jsym").value||symbol()).toUpperCase(),side:side,entry:e,exit:x,qty:q,pnl:Math.round(pnl*100)/100,note:$("#jNote").value});
 store.set("journal",j);renderJournal();toast("Trade logged: ₹"+fmt(pnl,0))};
$("#jCsv").onclick=function(){var rows=[["date","symbol","side","entry","exit","qty","pnl","note"]].concat(journal().map(function(x){return[x.date,x.sym,x.side,x.entry,x.exit,x.qty,x.pnl,x.note||""]}));
 download("marketpulse-journal.csv",rows.map(function(r){return r.map(function(c){var v=String(c);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'}).join(",")}).join("\n"),"text/csv")};
renderJournal();

/* Alerts (crypto via Binance public API) */
function alerts(){var a=store.get("alerts",[]);return Array.isArray(a)?a.filter(function(x){return x&&x.sym&&isFinite(+x.price)&&(x.dir==="above"||x.dir==="below")}):[]}
function renderAlerts(){$("#aList").innerHTML=alerts().map(function(a,i){return '<div>'+esc(a.sym)+' '+esc(a.dir)+' '+fmt(a.price)+' <button data-del-alert="'+i+'" aria-label="Delete alert">✕</button></div>'}).join("")||"No alerts set.";
 Array.prototype.forEach.call(document.querySelectorAll("[data-del-alert]"),function(b){b.onclick=function(){var a=alerts();a.splice(+b.dataset.delAlert,1);store.set("alerts",a);renderAlerts()}})}
$("#aAdd").onclick=function(){var p=val("aprice"),s=($("#asym").value||"").toUpperCase().trim();
 if(!s||!p){toast("Enter symbol and price");return}
 if(window.Notification&&Notification.permission==="default")Notification.requestPermission();
 var a=alerts(),dir=$("#aDir").value;if(a.some(function(x){return x.sym===s&&x.dir===dir&&Math.abs(x.price-p)<1e-6})){toast("Alert already set for "+s);return}a.push({sym:s,price:p,dir:dir});store.set("alerts",a);renderAlerts();try{var ma=mainStore("mp_alerts2",[]);var mode=/USDT$/.test(s)?"crypto":"stock";if(!ma.some(function(x){return x.mode===mode&&x.symbol===s&&x.side===dir&&Math.abs(x.price-p)<1e-6})){ma.push({mode:mode,symbol:s,side:dir,price:p});setMainStore("mp_alerts2",ma)}}catch(e){}toast("Alert set for "+s)};
function alertPrice(s){if(!/USDT$/.test(s)&&window.MP&&MP.fetchQuoteFor){var sym=(MP.resolveStockLocal&&MP.resolveStockLocal(s))||s;return MP.fetchQuoteFor("stock",sym).then(function(v){if(!v)throw new Error("empty");return v})}return fetch("https://api.binance.com/api/v3/ticker/price?symbol="+encodeURIComponent(s)).then(function(r){return r.json()}).then(function(j){var v=parseFloat(j.price);if(!v)throw new Error("empty");return v}).catch(function(){return fetch("https://api.bybit.com/v5/market/tickers?category=spot&symbol="+encodeURIComponent(s)).then(function(r){return r.json()}).then(function(j){var t=j&&j.result&&j.result.list&&j.result.list[0];var v=t?parseFloat(t.lastPrice):0;if(!v)throw new Error("empty");return v})})}
setInterval(function(){if(document.hidden)return;var a=alerts();if(!a.length)return;
 var syms={};a.forEach(function(x){syms[x.sym]=1});
 Object.keys(syms).forEach(function(s){alertPrice(s).then(function(price){
  /* Re-read alerts at fire time: the old code filtered a stale copy per
     symbol, so two symbols resolving together could resurrect alerts. */
  var cur=alerts(),keep=[],fired=false;
  cur.forEach(function(x){var hit=x.sym===s&&((x.dir==="above"&&price>=x.price)||(x.dir==="below"&&price<=x.price));
   if(hit){fired=true;beep();toast("🔔 "+s+" is "+fmt(price)+" ("+x.dir+" "+fmt(x.price)+")");
    if(window.Notification&&Notification.permission==="granted")new Notification("MarketPulse alert",{body:s+" "+fmt(price)});}
   else keep.push(x)});
  if(fired){store.set("alerts",keep);renderAlerts()}
 }).catch(function(){})})},15000);
renderAlerts();

/* Watchlist + notes */
function watch(){var w=store.get("watch",[]);return Array.isArray(w)?w.filter(function(x){return typeof x==="string"&&x}):[]}
function renderWatch(){$("#wList").innerHTML=watch().map(function(s,i){return '<div><a href="?symbol='+encodeURIComponent(s)+'&type='+(/(USDT|BTC|ETH)$/.test(s)?"crypto":"stock")+'">'+esc(s)+'</a> <button data-del-watch="'+i+'" aria-label="Remove">✕</button></div>'}).join("")||"Watchlist is empty.";
 Array.prototype.forEach.call(document.querySelectorAll("[data-del-watch]"),function(b){b.onclick=function(){var w=watch();w.splice(+b.dataset.delWatch,1);store.set("watch",w);renderWatch()}})}
function addWatch(s){s=(s||"").toUpperCase().trim();if(!s)return;var w=watch();if(w.indexOf(s)<0)w.push(s);store.set("watch",w);renderWatch();try{var mw=mainStore("mp_watch2",[]);var mode=/USDT$/.test(s)?"crypto":(/=F$/.test(s)?"mcom":"stock");if(!mw.some(function(x){return x.symbol===s&&x.mode===mode})){mw.push({mode:mode,symbol:s,qty:0,buyPrice:0});setMainStore("mp_watch2",mw)}}catch(e){}}
$("#wAdd").onclick=function(){addWatch($("#wSym").value);$("#wSym").value=""};
$("#wCurrent").onclick=function(){addWatch(symbol())};renderWatch();
var notes=store.get("notes",{});if(!notes||typeof notes!=="object"||Array.isArray(notes))notes={};
var noteSym=symbol();$("#symNote").value=notes[noteSym]||"";
$("#symNote").addEventListener("input",function(){notes[noteSym]=this.value;store.set("notes",notes)});
setInterval(function(){var s=symbol();if(s===noteSym)return;
 notes[noteSym]=$("#symNote").value;store.set("notes",notes);
 if($("#jsym").value===noteSym)$("#jsym").value=s;
 noteSym=s;$("#symNote").value=notes[s]||"";},2000);

/* Calculators */
function calcs(){var prem=Math.max(0,val("optPrem")),lot=Math.max(0,val("optLot")),lots=Math.max(0,val("optLots"));
 $("#optOut").innerHTML="Option cost / max loss (buyer) <b>₹"+fmt(prem*lot*lots,0)+"</b> · Breakeven move needed ≈ premium "+fmt(prem)+" points from strike.";
 var a=Math.max(0,val("cmpAmt")),r=Math.max(-0.99,val("cmpRate")/100),y=Math.min(100,Math.max(0,val("cmpYrs")));
 $("#cmpOut").innerHTML="Compound value <b>₹"+fmt(a*Math.pow(1+r,y),0)+"</b> (illustration, not a promise).";
 var dd=Math.min(99,Math.max(0,val("dd")));
 $("#ddOut").innerHTML="After "+fmt(dd,0)+"% drawdown you need <b>+"+fmt(dd/(100-dd)*100,1)+"%</b> just to recover. Protect capital first.";}
["optPrem","optLot","optLots","cmpAmt","cmpRate","cmpYrs","dd"].forEach(function(id){$("#"+id).addEventListener("input",calcs)});calcs();

/* Checklist */
var checks=store.get("checks",{});
function renderChecks(){var boxes=document.querySelectorAll("[data-check]"),done=0;
 boxes.forEach(function(b){b.checked=!!checks[b.dataset.check];if(b.checked)done++});
 $("#checkOut").innerHTML=done===boxes.length?"✅ All checks done. Still, size small and respect the stop.":done+"/"+boxes.length+" done — finish the checklist before entry.";}
document.querySelectorAll("[data-check]").forEach(function(b){b.addEventListener("change",function(){checks[b.dataset.check]=b.checked;store.set("checks",checks);renderChecks()})});
renderChecks();

/* Backup / restore */
function download(name,text,type){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:type}));a.download=name;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},2000)}
$("#backupBtn").onclick=function(){var data={};["journal","alerts","watch","notes","checks","risk"].forEach(function(k){data[k]=store.get(k,null)});
 download("marketpulse-backup.json",JSON.stringify(data,null,2),"application/json")};
$("#restoreFile").addEventListener("change",function(){var f=this.files[0];if(!f)return;
 if(f.size>1048576){toast("Backup file too large");return}
 f.text().then(function(t){try{var d=JSON.parse(t);if(!d||typeof d!=="object"||Array.isArray(d))throw 0;
  ["journal","alerts","watch"].forEach(function(k){if(Array.isArray(d[k]))store.set(k,d[k].slice(0,500))});
  ["notes","checks","risk"].forEach(function(k){if(d[k]&&typeof d[k]==="object"&&!Array.isArray(d[k]))store.set(k,d[k])});
  toast("Restored — reloading");setTimeout(function(){location.reload()},800)}catch(e){toast("Invalid backup file")}})});

/* Command palette: Ctrl/Cmd+K quick jump */
document.addEventListener("keydown",function(e){
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();
  var s=prompt("Jump to symbol (e.g. BTCUSDT, ETHUSDT, ^NSEI, RELIANCE.NS, GC=F):",symbol());
  if(s){s=s.trim().toUpperCase();var type=/USDT$/.test(s)?"crypto":(/=F$/.test(s)?"mcom":"stock");
   location.search="?symbol="+encodeURIComponent(s)+"&type="+type;}}
 if(e.key==="?"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){
  toast("Shortcuts: Ctrl/⌘+K jump to symbol · ? this help");}});

/* Connection status */
function conn(){if(!navigator.onLine)toast("⚠️ You are offline — prices may be stale")}
window.addEventListener("offline",conn);window.addEventListener("online",function(){toast("Back online")});conn();
})();
