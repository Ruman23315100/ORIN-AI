(function(){
"use strict";
const themeKey="orin_v9_theme";
const themes=[["ocean","Ocean Elite"],["galaxy","Galaxy Pro"],["royal","Royal Gold"],["arctic","Arctic Premium"],["ruby","Ruby Fusion"],["emerald","Emerald Pro"],["sunset","Sunset Ultra"],["titanium","Titanium RGB"],["pink","Neon Pink"],["sapphire","Sapphire Blue"],["diamond","Diamond Luxury"],["aurora","Aurora Intelligence"]];
const tabs=[["home","⌂","Home"],["charts","▥","Charts"],["trading","↗","Trading"],["assistant","✦","ORIN AI"],["history","◷","History"]];
const pages={},buttons={};
let activePage="home",initialized=false,journalPage=0,journalSignature=null;
const journalPageSize=30;
function create(tag,cls,text){
const node=document.createElement(tag);
if(cls)node.className=cls;
if(text!==undefined)node.textContent=text;
return node;
}
function getSavedTheme(){
try{return localStorage.getItem(themeKey)||"ocean";}
catch(e){return "ocean";}
}
function setTheme(name){
if(!themes.some(t=>t[0]===name))name="ocean";
document.documentElement.setAttribute("data-v9-theme",name);
const color=getComputedStyle(document.documentElement).getPropertyValue("--v9-primary").trim();
if(color)document.documentElement.style.setProperty("--neon",color);
const terminal=document.getElementById("terminal");
if(terminal)terminal.classList.remove("animated");
const select=document.getElementById("v9ThemeSelect");
if(select)select.value=name;
try{localStorage.setItem(themeKey,name);}catch(e){console.warn("Theme storage unavailable");}
}
function openPage(name){
if(!pages[name])return;
activePage=name;
Object.keys(pages).forEach(key=>{pages[key].hidden=key!==name;});
Object.keys(buttons).forEach(key=>{
const selected=key===name;
buttons[key].classList.toggle("active",selected);
buttons[key].setAttribute("aria-current",selected?"page":"false");
});
window.scrollTo(0,0);
if(name==="home"||name==="history")refreshJournal();
}
function makePage(name,title){
const page=create("div","v9-page");
page.id="v9-page-"+name;
page.hidden=true;
page.appendChild(create("h2","v9-title",title));
pages[name]=page;
return page;
}
function makeCard(title,description){
const card=create("div","v9-card");
card.appendChild(create("h3","",title));
if(description)card.appendChild(create("p","v9-muted",description));
return card;
}
function makeButton(label,action){
const button=create("button","v9-button",label);
button.type="button";
button.addEventListener("click",action);
return button;
}
function makeNavigation(){
const nav=create("nav","v9-navigation");
nav.setAttribute("aria-label","Main navigation");
tabs.forEach(tab=>{
const button=create("button","v9-nav-item");
button.type="button";
const icon=create("span","v9-nav-icon",tab[1]);
icon.setAttribute("aria-hidden","true");
button.append(icon,create("span","",tab[2]));
button.addEventListener("click",()=>openPage(tab[0]));
buttons[tab[0]]=button;
nav.appendChild(button);
});
return nav;
}
function makeHeader(){
const header=create("header","v9-header");
const brand=create("div");
brand.append(create("div","v9-brand","ORIN AI"),create("div","v9-subtitle","SIGNATURE LUXURY EDITION"));
header.append(brand,makeButton("⚙ Settings",()=>openPage("settings")));
return header;
}
function makeHome(){
const hero=create("div","v9-hero");
hero.append(create("div","v9-gold","INTELLIGENT TRADING TERMINAL"),create("h2","v9-title","Welcome, Friend!"),create("p","v9-muted","Your Intelligent Trading Companion"));
pages.home.appendChild(hero);
const grid=create("div","v9-grid");
[["Today's P/L","journalPnl"],["Today's Trades","journalTrades"],["Today's Win Rate","journalRate"],["Account Balance","journalBalance"]].forEach(item=>{
const card=create("div","v9-stat");
const value=create("div","v9-stat-value","—");
value.id=item[1];
card.append(create("div","v9-muted",item[0]),value);
grid.appendChild(card);
});
pages.home.appendChild(grid);
const performance=makeCard("Trading Performance","Manual completed trade records only. No broker verification or account synchronization.");
const summary=create("div","result","No records yet.");
summary.id="journalSummary";
performance.append(summary,makeButton("Open Trade Journal",()=>openPage("history")),makeButton("Record Completed Trade",openRecordForm));
pages.home.appendChild(performance);
const quick=makeCard("Quick Access");
quick.append(makeButton("Market Charts",()=>openPage("charts")),makeButton("Trading Center",()=>openPage("trading")),makeButton("ORIN Assistant",()=>openPage("assistant")));
pages.home.appendChild(quick);
}
function openRecordForm(){
openPage("trading");
const input=document.getElementById("riskPair");
if(input)input.scrollIntoView({block:"center"});
}
function makeJournal(){
const card=makeCard("Trade Journal - V10.5","Saved manual records, newest first. Not broker-verified. Previously deleted records cannot be restored.");
const filter=create("select");
filter.id="journalFilter";
filter.setAttribute("aria-label","Trade history period");
filter.add(new Option("All saved dates","all"));
filter.add(new Option("Today","today"));
filter.addEventListener("change",()=>{journalPage=0;journalSignature=null;refreshJournal();});
const count=create("p","v9-muted","Loading journal...");
count.id="journalCount";
const rows=create("div","result");
rows.id="journalRows";
const prev=makeButton("Previous",()=>{journalPage=Math.max(0,journalPage-1);refreshJournal();});
const next=makeButton("Next",()=>{journalPage++;refreshJournal();});
prev.id="journalPrev";
next.id="journalNext";
card.append(filter,count,rows,prev,next,makeButton("Record Completed Trade",openRecordForm));
pages.history.appendChild(card);
}
function money(value){
const n=Number(value);
return Number.isFinite(n)?(n<0?"−":n>0?"+":"")+"$"+Math.abs(n).toFixed(2):"—";
}
function refreshJournal(){
const get=id=>document.getElementById(id);
const set=(id,value)=>{const n=get(id);if(n&&n.textContent!==value)n.textContent=value;};
const engine=window.OrinRisk;
try{
if(!engine||typeof engine.status!=="function")throw new Error("Risk engine unavailable");
const s=engine.status();
if(s.storageError)throw new Error("Risk storage unavailable");
set("journalPnl",money(s.netProfit));
set("journalTrades",String(s.totalTrades));
set("journalRate",s.totalTrades?Number(s.winRate).toFixed(1)+"%":"—");
set("journalBalance","—");
set("journalSummary",["DATE: "+s.date,"WIN: "+s.wins+" | LOSS: "+s.losses+" | DRAW: "+s.draws,"NET P/L: "+money(s.netProfit),"RISK: "+(s.allowed?"Monitoring available":s.message),"Broker balance: not connected"].join(String.fromCharCode(10)));
const rows=get("journalRows");
if(!rows||activePage!=="history")return;
const filter=get("journalFilter").value;
const archiveAvailable=typeof engine.allHistory==="function";
const records=filter==="all"&&archiveAvailable?engine.allHistory():engine.history();
const lastPage=Math.max(0,Math.ceil(records.length/journalPageSize)-1);
journalPage=Math.min(journalPage,lastPage);
const signature=JSON.stringify([filter,journalPage,archiveAvailable,records]);
if(signature===journalSignature)return;
journalSignature=signature;
set("journalCount",records.length+" saved record(s) | Page "+(journalPage+1)+" / "+(lastPage+1)+(archiveAvailable?"":" | Risk update required"));
get("journalPrev").disabled=journalPage===0;
get("journalNext").disabled=journalPage>=lastPage;
rows.replaceChildren();
if(!records.length){rows.textContent="No completed trades recorded.";return;}
records.slice(journalPage*journalPageSize,(journalPage+1)*journalPageSize).forEach(t=>{
const row=create("div","history-item");
const pnl=Number(t.pnl);
row.style.color=pnl>0?"#00df91":pnl<0?"#ff5271":"inherit";
row.textContent=[new Date(t.time).toLocaleString(),t.symbol+" | "+t.direction,"Stake: $"+Number(t.amount).toFixed(2)+" | "+(pnl>0?"WIN":pnl<0?"LOSS":"DRAW"),"Net P/L: "+money(pnl)].join(String.fromCharCode(10));
rows.appendChild(row);
});
}catch(e){
journalSignature=null;
["journalPnl","journalTrades","journalRate","journalBalance"].forEach(id=>set(id,"—"));
set("journalSummary","Journal unavailable. Check risk settings and storage.");
set("journalCount","Journal unavailable");
set("journalRows","No reliable records available.");
["journalPrev","journalNext"].forEach(id=>{if(get(id))get(id).disabled=true;});
}
}
function makeSettings(){
const card=makeCard("Premium Appearance","Choose your preferred multi-color theme.");
const select=create("select");
select.id="v9ThemeSelect";
themes.forEach(theme=>select.add(new Option(theme[1],theme[0])));
select.addEventListener("change",()=>setTheme(select.value));
card.appendChild(select);
pages.settings.appendChild(card);
}
function makeAssistant(){
const card=makeCard("ORIN AI Companion","Your personal intelligent assistant.");
card.appendChild(create("div","v9-ai-avatar","ORIN AI"));
card.appendChild(create("p","v9-muted","Conversational AI and screen vision are not connected yet."));
card.appendChild(makeButton("Market Analysis",()=>openPage("trading")));
pages.assistant.appendChild(card);
}
function moveExistingPanels(nodes){
nodes.forEach(node=>{
if(node.nodeType!==1)return;
if(node.matches("h1, small")){
node.hidden=true;
pages.home.appendChild(node);
return;
}
const heading=node.querySelector("h3");
const title=heading?heading.textContent.trim().toUpperCase():"";
let destination="trading";
if(node.classList.contains("workspace")||title==="MARKET TERMINAL"||title==="MARKET PRICE"){
destination="charts";
}else if(["LIVE CRYPTO ENGINE","LIVE FOREX ENGINE","API CONNECTION CENTER","NEON THEME SETTINGS"].includes(title)){
destination="settings";
}else if(title.includes("HISTORY")){
destination="history";
}
node.classList.add("v9-card");
pages[destination].appendChild(node);
if(title==="NEON THEME SETTINGS"){node.hidden=true;node.style.display="none";}
if(title==="TRADING CONTROL"){
node.querySelectorAll("button").forEach(button=>{
const label=button.textContent.toUpperCase().split(" ").join("");
if(label.includes("BUY/CALL")||label.includes("SELL/PUT")){
button.hidden=true;
button.style.display="none";
}
});
}
if(!title&&node.tagName==="SECTION"&&node.textContent.includes("VIRTUAL BALANCE")){
node.querySelectorAll("p, h2").forEach(item=>{item.hidden=true;item.style.display="none";});
}
});
const scannerHistory=document.getElementById("scannerHistory");
if(scannerHistory){
const card=makeCard("Scanner Analysis History");
const panel=scannerHistory.parentElement;
if(panel){
Array.from(panel.querySelectorAll("button")).forEach(button=>{
if(/REFRESH HISTORY|CLEAR HISTORY/i.test(button.textContent))card.appendChild(button);
});
Array.from(panel.querySelectorAll("h3")).forEach(heading=>{
if(heading.textContent.trim()==="ANALYSIS HISTORY"){
heading.hidden=true;
heading.style.display="none";
}
});
}
card.appendChild(scannerHistory);
pages.history.appendChild(card);
}
}
function init(){
if(initialized)return;
const terminal=document.getElementById("terminal");
if(!terminal)return;
const existing=Array.from(terminal.children);
initialized=true;
document.body.classList.add("orin-v9");
terminal.classList.add("v9-shell");
terminal.appendChild(makeHeader());
[["home","Dashboard"],["charts","Market Charts"],["trading","Trading Center"],["assistant","ORIN Assistant"],["history","All History"],["settings","Settings"]].forEach(item=>terminal.appendChild(makePage(item[0],item[1])));
makeHome();
makeJournal();
makeSettings();
makeAssistant();
moveExistingPanels(existing);
document.body.appendChild(makeNavigation());
setTheme(getSavedTheme());
openPage("home");
setInterval(()=>{
if(!document.hidden&&(activePage==="home"||activePage==="history"))refreshJournal();
},1000);
}
window.OrinV9={init:init,openPage:openPage,setTheme:setTheme,getActivePage:()=>activePage,version:"10.5.0"};
if(document.readyState==="complete"){init();}
else{window.addEventListener("load",init,{once:true});}
})();
/* ORIN AI V10.7 - Manual and Auto Mode */
(function () {
"use strict";

if (window.OrinMode) return;

let mode = "MANUAL";
let initialized = false;

const get = id => document.getElementById(id);

function allowed() {
    try {
        return window.OrinRisk.status().allowed === true;
    } catch (e) {
        return false;
    }
}

function running() {
    try {
        return !!window.OrinScanner.getStatus().running;
    } catch (e) {
        return false;
    }
}

function stopAuto() {
    if (typeof window.stopScanner === "function") {
        window.stopScanner();
    }
    render();
}

function setMode(next) {
    if (!["MANUAL", "AUTO"].includes(next)) return false;

    if (next === "AUTO" && !allowed()) {
        alert("Risk protection is active.");
        return false;
    }

    mode = next;

    if (mode === "MANUAL") {
        stopAuto();
    }

    render();
    return true;
}

function startAuto() {
    if (mode !== "AUTO" || !allowed() || document.hidden) {
        alert("Select AUTO mode and check risk protection.");
        return;
    }

    window.startScanner();
    render();
}

function emergency() {
    mode = "MANUAL";
    stopAuto();

    if (typeof window.stop === "function") {
        window.stop();
    }

    render();
}

function render() {
    const status = get("orinModeStatus");
    if (!status) return;

    const safe = allowed();
    const active = running();

    status.textContent = !safe
        ? "RISK PROTECTION ACTIVE"
        : mode === "MANUAL"
        ? "MANUAL MODE ACTIVE"
        : active
        ? "AUTO SCANNER ACTIVE"
        : "AUTO MODE STANDBY";

    status.style.color = safe ? "#00e99a" : "#ff4268";

    get("orinManualMode").style.background =
        mode === "MANUAL" ? "#07563a" : "#191e30";

    get("orinAutoMode").style.background =
        mode === "AUTO" ? "#07563a" : "#191e30";

    get("orinManualMode").setAttribute(
        "aria-pressed", String(mode === "MANUAL")
    );

    get("orinAutoMode").setAttribute(
        "aria-pressed", String(mode === "AUTO")
    );

    get("orinAutoStart").disabled =
        mode !== "AUTO" || !safe || active || document.hidden;
}

function button(id, title, action) {
    const b = document.createElement("button");
    b.id = id;
    b.type = "button";
    b.textContent = title;
    b.style.flex = "1 1 120px";
    b.style.padding = "12px";
    b.style.borderRadius = "10px";
    b.addEventListener("click", action);
    return b;
}

function init() {
    if (initialized) return;

    const page = get("v9-page-trading");
    if (!page) return;

    initialized = true;

    const originalStart = window.startScanner;

    if (typeof originalStart === "function") {
        window.startScanner = function () {
            if (mode !== "AUTO" || !allowed() || document.hidden) {
                const status = get("scannerStatus");

                if (status) {
                    status.textContent = "Select AUTO mode first.";
                }

                return;
            }

            return originalStart.apply(this, arguments);
        };
    }

    const panel = document.createElement("section");
    panel.id = "orinModeController";
    panel.className = "v9-card";

    const title = document.createElement("h3");
    title.textContent = "TRADING MODE CONTROLLER";

    const status = document.createElement("p");
    status.id = "orinModeStatus";
    status.setAttribute("aria-live", "polite");

    const controls = document.createElement("div");
    controls.style.display = "flex";
    controls.style.flexWrap = "wrap";
    controls.style.gap = "6px";

    controls.append(
        button("orinManualMode", "MANUAL MODE", () => setMode("MANUAL")),
        button("orinAutoMode", "AUTO MODE", () => setMode("AUTO")),
        button("orinAutoStart", "START AUTO", startAuto),
        button("orinAutoStop", "STOP AUTO", stopAuto),
        button("orinEmergency", "EMERGENCY STOP", emergency)
    );

    const note = document.createElement("small");
    note.textContent = "V10.7 | Market analysis only. No real trade execution.";

    panel.append(title, status, controls, note);
    page.insertBefore(panel, page.firstChild);

    get("orinEmergency").style.background = "#67152c";

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            mode = "MANUAL";
            stopAuto();
        }
        render();
    });

    setInterval(() => {
        if (running() && (!allowed() || mode !== "AUTO")) {
            stopAuto();
        }
        render();
    }, 1000);

    render();
}

window.OrinMode = Object.freeze({
    version: "10.7.0",
    getMode: () => mode,
    setMode: setMode,
    start: startAuto,
    stop: stopAuto,
    emergencyStop: emergency
});

if (document.readyState === "complete") {
    init();
} else {
    window.addEventListener("load", init, {once:true});
}

})();
/* END ORIN AI V10.7 */
/* ORIN AI V10.8 - Demo Paper Trading Engine */
(function(){
"use strict";

if(window.OrinPaper)return;

const KEY="orin_paper_v108";
const BASE=10000;
const STAKE=5;
const PAYOUT=0.80;

const frames={
 M1:60000,
 M3:180000,
 M5:300000,
 M15:900000,
 M30:1800000,
 H1:3600000,
 H4:14400000
};

const get=id=>document.getElementById(id);

let state={
 balance:BASE,
 history:[],
 pending:null
};

let healthy=true;
let automatic=false;
let initialized=false;
let lastSeen="";
let message="Demo engine ready";

try{
 const raw=localStorage.getItem(KEY);

 if(raw){
  const saved=JSON.parse(raw);

  if(!Number.isFinite(saved.balance)||
     saved.balance<0||
     !Array.isArray(saved.history)){
   throw Error("Invalid data");
  }

  state=saved;
 }
}catch(e){
 healthy=false;
 message="Demo storage unavailable";
}

function save(){
 try{
  localStorage.setItem(KEY,JSON.stringify(state));
  return true;
 }catch(e){
  healthy=false;
  automatic=false;
  message="Storage unavailable";
  return false;
 }
}

function allowed(){
 try{
  return healthy&&
  !document.hidden&&
  window.OrinRisk.status().allowed===true;
 }catch(e){
  return false;
 }
}

function running(){
 try{
  return window.OrinScanner.getStatus().running===true;
 }catch(e){
  return false;
 }
}

function mode(){
 try{
  return window.OrinMode.getMode();
 }catch(e){
  return "MANUAL";
 }
}

function valid(r){
 return r&&
 r.success===true&&
 ["Binance Spot","Twelve Data"].includes(r.source)&&
 frames[r.timeframe]&&
 Number.isFinite(r.price)&&
 r.price>0&&
 Number.isFinite(r.candleTime)&&
 Number.isFinite(r.analyzedAt)&&
 Math.abs(Date.now()-r.analyzedAt)<=90000&&
 r.candleTime+frames[r.timeframe]<=Date.now()&&
 Date.now()-(r.candleTime+frames[r.timeframe])<=90000;
}

function openDemo(r,direction,type){

 if(!allowed()||state.pending||state.balance<STAKE){
  return false;
 }

 if(!valid(r)){
  message="Fresh closed candle required";
  render();
  return false;
 }

 if(!["CALL","PUT"].includes(direction)){
  return false;
 }

 if(state.history.some(t=>
  t.symbol===r.symbol&&
  t.frame===r.timeframe&&
  t.candleTime===r.candleTime
 )){
  message="Candle already recorded";
  render();
  return false;
 }

 state.pending={
  id:Date.now(),
  symbol:r.symbol,
  source:r.source,
  frame:r.timeframe,
  direction:direction,
  mode:type,
  entry:r.price,
  candleTime:r.candleTime,
  target:r.candleTime+frames[r.timeframe],
  stake:STAKE
 };

 message="Demo observation opened";
 save();
 render();

 return true;
}

function finish(result,exit){

 const p=state.pending;

 if(!p)return;

 const pnl=result==="WIN"
 ?p.stake*PAYOUT
 :result==="LOSS"
 ?-p.stake
 :0;

 state.balance=Math.round(
  (state.balance+pnl)*100
 )/100;

 state.history.unshift({
  ...p,
  result,
  exit,
  pnl,
  closedAt:Date.now()
 });

 state.history=state.history.slice(0,500);
 state.pending=null;

 message="Demo result: "+result;

 save();
 render();
}

function observe(r){

 const p=state.pending;

 if(!p||!valid(r))return;

 if(r.symbol!==p.symbol||
 r.timeframe!==p.frame||
 r.source!==p.source)return;

 if(r.candleTime<p.target)return;

 if(r.candleTime>p.target){
  finish("VOID",null);
  return;
 }

 const result=r.price===p.entry
 ?"DRAW"
 :((p.direction==="CALL"&&r.price>p.entry)||
 (p.direction==="PUT"&&r.price<p.entry))
 ?"WIN"
 :"LOSS";

 finish(result,r.price);
}

function manual(direction){

 automatic=false;

 if(!allowed()){
  message="Risk or storage lock";
  render();
  return;
 }

 if(mode()!=="MANUAL"){
  message="Select MANUAL MODE first";
  render();
  return;
 }

 if(typeof window.scan!=="function"){
  message="Analysis engine unavailable";
  render();
  return;
 }

 const r=window.scan();

 if(state.pending){
  observe(r);
 }else{
  openDemo(r,direction,"MANUAL");
 }

 render();
}

function checkManual(){

 if(!allowed())return;

 if(typeof window.scan==="function"&&state.pending){
  observe(window.scan());
 }

 render();
}

function startAuto(){

 if(!allowed()||mode()!=="AUTO"||!running()){
  message="Select AUTO MODE and start scanner first";
  render();
  return;
 }

 const records=window.OrinScanner.getHistory();
 const r=records[0];

 lastSeen=r?JSON.stringify([
  r.symbol,r.timeframe,r.candleTime,r.scannedAt
 ]):"";

 automatic=true;

 message="Waiting for new scanner report";

 render();
}

function stopAuto(){

 automatic=false;

 message="Automatic demo stopped";

 render();
}

function tick(){

 if(!allowed()||mode()!=="AUTO"||!running()){
  automatic=false;
 }

 if(state.pending){

  const deadline=state.pending.target+
   frames[state.pending.frame]+90000;

  if(Date.now()>deadline){
   finish("VOID",null);
  }
 }

 if(!automatic){
  render();
  return;
 }

 const records=window.OrinScanner.getHistory();
 const r=records[0];

 if(!r||!valid(r))return;

 const id=JSON.stringify([
  r.symbol,r.timeframe,r.candleTime,r.scannedAt
 ]);

 if(id===lastSeen)return;

 lastSeen=id;

 if(state.pending){
  observe(r);
  return;
 }

 if(r.bias==="BULLISH BIAS"){
  openDemo(r,"CALL","AUTO");
 }else if(r.bias==="BEARISH BIAS"){
  openDemo(r,"PUT","AUTO");
 }else{
  message="NO TRADE - waiting";
  render();
 }
}

function render(){

 if(!get("paperBalance"))return;

 const wins=state.history.filter(
  t=>t.result==="WIN"
 ).length;

 const losses=state.history.filter(
  t=>t.result==="LOSS"
 ).length;

 const draws=state.history.filter(
  t=>t.result==="DRAW"
 ).length;

 const rate=wins+losses
 ?(100*wins/(wins+losses)).toFixed(1)
 :"0";

 get("paperBalance").textContent=
 "$"+state.balance.toFixed(2);

 get("paperPL").textContent=
 "Demo P/L: $"+(state.balance-BASE).toFixed(2);

 get("paperStats").textContent=
 "WIN: "+wins+
 " | LOSS: "+losses+
 " | DRAW: "+draws+
 " | WIN RATE: "+rate+"%";

 get("paperStatus").textContent=
 message+(automatic?" | AUTO ACTIVE":"");

 get("paperPending").textContent=
 state.pending
 ?state.pending.symbol+" "+
 state.pending.direction+" | Awaiting next closed candle"
 :"No pending demo observation";

 get("paperHistory").textContent=
 state.history.slice(0,10).map(t=>
 t.symbol+" "+
 t.frame+" "+
 t.direction+" | "+
 t.result+" | $"+t.pnl.toFixed(2)
 ).join("\n")||"No demo history";
}

function element(tag,id,label){

 const e=document.createElement(tag);

 if(id)e.id=id;

 e.textContent=label||"";

 return e;
}

function btn(label,action){

 const b=element("button","",label);

 b.type="button";
 b.addEventListener("click",action);

 return b;
}

function init(){

 if(initialized)return;

 const page=get("v9-page-trading");

 if(!page)return;

 initialized=true;

 const panel=element("section","orinPaperPanel");

 panel.className="v9-card";

 const balance=element("h2","paperBalance");

 balance.style.color="#00e99a";

 const history=element("pre","paperHistory");

 history.style.whiteSpace="pre-wrap";
 history.style.overflowWrap="anywhere";

 panel.append(

 element("h3","","DEMO TRADING ENGINE V10.8"),

 element("small","","SIMULATION ONLY - NOT REAL MONEY"),

 balance,

 element("p","paperPL"),

 element("p","paperStats"),

 element("p","paperStatus"),

 element("p","paperPending"),

 element("small","","Fixed demo stake $5 | Assumed payout 80%"),

 btn("DEMO CALL",()=>manual("CALL")),

 btn("DEMO PUT",()=>manual("PUT")),

 btn("CHECK RESULT",checkManual),

 btn("START AUTO DEMO",startAuto),

 btn("STOP AUTO DEMO",stopAuto),

 element("h3","","DEMO HISTORY"),

 history,

 element("small","","Closed candle simulation. No broker execution.")

 );

 page.insertBefore(panel,page.firstChild);

 document.addEventListener("visibilitychange",()=>{
  if(document.hidden)stopAuto();
 });

 setInterval(tick,1000);

 render();
}
/* ORIN AI V10.9 ADVANCED RISK PROTECTION */

const PAPER_RISK = Object.freeze({
    profitLimit: 20,
    lossLimit: 10,
    maxTrades: 4,
    cooldownMinutes: 15,
    maxConsecutiveLosses: 2
});

function paperDay(value) {
    const d = new Date(value);

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
    ].join("-");
}

function paperRiskStatus() {
    const now = Date.now();
    const today = paperDay(now);

    const records = state.history.filter(
        t => paperDay(t.closedAt) === today
    );

    const pnl = records.reduce(
        (sum, t) => sum + Number(t.pnl || 0),
        0
    );

    const grossLoss = records.reduce(
        (sum, t) => sum + Math.max(
            0, -Number(t.pnl || 0)
        ),
        0
    );

    let consecutiveLosses = 0;
    let lastLoss = 0;

    for (const t of records) {
        if (t.result === "VOID") continue;

        if (t.result === "LOSS") {
            consecutiveLosses++;
        } else {
            break;
        }
    }

    for (const t of state.history) {
        if (t.result === "LOSS") {
            lastLoss = Math.max(
                lastLoss,
                Number(t.closedAt) || 0
            );
        }
    }

    const cooldownUntil =
        lastLoss +
        PAPER_RISK.cooldownMinutes * 60000;

    const remaining = Math.max(
        0, cooldownUntil - now
    );

    let permitted = true;
    let reason = "READY";

    if (!allowed()) {
        permitted = false;
        reason = "SYSTEM RISK LOCK";

    } else if (grossLoss + STAKE >
               PAPER_RISK.lossLimit) {
        permitted = false;
        reason = "DAILY LOSS LIMIT";

    } else if (pnl >= PAPER_RISK.profitLimit) {
        permitted = false;
        reason = "DAILY PROFIT LIMIT";

    } else if (records.length >=
               PAPER_RISK.maxTrades) {
        permitted = false;
        reason = "MAXIMUM DAILY TRADES";

    } else if (consecutiveLosses >=
               PAPER_RISK.maxConsecutiveLosses) {
        permitted = false;
        reason = "CONSECUTIVE LOSS LOCK";

    } else if (remaining > 0) {
        permitted = false;
        reason = "LOSS COOLDOWN";
    }

    return {
        allowed: permitted,
        reason: reason,
        pnl: pnl,
        grossLoss: grossLoss,
        trades: records.length,
        consecutiveLosses: consecutiveLosses,
        cooldownSeconds: Math.ceil(
            remaining / 1000
        )
    };
}

const paperOpenV108 = openDemo;

openDemo = function (r, direction, type) {

    const risk = paperRiskStatus();

    if (!risk.allowed) {

        message = "RISK BLOCK: " + risk.reason;
        automatic = false;
        render();

        return false;
    }

    if (r && frames[r.timeframe] &&
        Date.now() >=
        r.candleTime + 2 * frames[r.timeframe]) {

        message = "Expired entry window";
        render();

        return false;
    }

    return paperOpenV108.call(
        this, r, direction, type
    );
};

const paperStartV108 = startAuto;

startAuto = function () {

    const risk = paperRiskStatus();

    if (!risk.allowed) {
        automatic = false;
        message = "AUTO BLOCK: " + risk.reason;
        render();
        return;
    }

    return paperStartV108.call(this);
};

const paperTickV108 = tick;

tick = function () {

    const risk = paperRiskStatus();

    if (!risk.allowed && !state.pending) {

        if (automatic) {
            message = "AUTO STOP: " + risk.reason;
        }

        automatic = false;
    }

    return paperTickV108.call(this);
};

const paperRenderV108 = render;

render = function () {

    paperRenderV108.call(this);

    const panel = get("orinPaperPanel");

    if (!panel) return;

    let box = get("paperRiskProtection");

    if (!box) {

        box = document.createElement("div");
        box.id = "paperRiskProtection";

        box.style.padding = "14px";
        box.style.margin = "12px 0";
        box.style.borderRadius = "12px";
        box.style.background = "#091523";
        box.style.whiteSpace = "pre-wrap";
        box.style.lineHeight = "1.7";

        const statusNode = get("paperStatus");

        if (statusNode) {
            statusNode.after(box);
        } else {
            panel.appendChild(box);
        }
    }

    const s = paperRiskStatus();

    box.style.border = s.allowed
        ? "1px solid #00df91"
        : "1px solid #ff4268";

    box.style.color = s.allowed
        ? "#00df91"
        : "#ff7777";

    box.textContent = [
        "ADVANCED RISK ENGINE V10.9",
        "",
        "STATUS: " + s.reason,
        "DAILY P/L: $" + s.pnl.toFixed(2),
        "GROSS LOSS: $" +
            s.grossLoss.toFixed(2) + " / $10",
        "DAILY RECORDS: " + s.trades + " / 4",
        "LOSS STREAK: " +
            s.consecutiveLosses + " / 2",
        "COOLDOWN: " +
            s.cooldownSeconds + "s",
        "MANUAL PROTECTION: ON",
        "AUTO PROTECTION: ON"
    ].join("\n");

    panel.querySelectorAll("button").forEach(b => {

        const label = b.textContent.trim();

        if ([
            "DEMO CALL",
            "DEMO PUT",
            "START AUTO DEMO"
        ].includes(label)) {
            b.disabled = !s.allowed;
        }
    });
};

window.OrinPaperRisk = Object.freeze({
    version: "10.9.0",
    getStatus: paperRiskStatus,
    settings: PAPER_RISK
});

/* END ORIN AI V10.9 */
window.OrinPaper=Object.freeze({
 version:"10.8.0",
 getStatus:()=>JSON.parse(JSON.stringify(state)),
 stop:stopAuto
});

if(document.readyState==="complete"){
 init();
}else{
 window.addEventListener("load",init,{once:true});
}

})();

/* END ORIN AI V10.8 */
