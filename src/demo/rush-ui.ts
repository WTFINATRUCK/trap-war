import { assets, districts, money, type Shift } from "./shift";
import "./rush.css";

const byId = (id:string) => document.getElementById(id)!;
function label(id:string,value:string) {
  const el=byId(id);
  if (el.textContent!==value) el.textContent=value;
}
function clock(t:number) {
  const s=Math.max(0,Math.ceil(t));
  return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
}
const threats = {
  rival:"Rivals want your block", robbery:"Robbery in progress", betrayal:"Insider selling you out"
};
const stakes = {rival:"55 control at risk",robbery:"Up to 6 stock at risk",betrayal:"18% of cash at risk"};

export class RushHud {
  private panel=document.createElement("dialog");
  private tab="line";
  private lastPaint=-1;
  constructor(private s:Shift, private action:(cmd:string)=>void) {
    document.body.classList.add("rush");
    const hud=byId("hud");
    hud.insertAdjacentHTML("beforeend",`
    <header id="r-status">
      <span><small>Cash</small><b id="r-cash"></b></span>
      <span><small>Stock</small><b id="r-stock"></b></span>
      <span id="r-heatbox"><small>Heat</small><b id="r-heat"></b><i></i></span>
      <button data-do="phone" id="r-phone"><kbd>Tab</kbd> Phone</button>
    </header>
    <div id="r-goal"><small id="r-day"></small><div id="r-sales"></div><i></i></div>
    <div id="r-receipt" role="status"></div>
    <section id="r-event" hidden><small id="r-source"></small><strong id="r-title"></strong><span id="r-stakes"></span>
      <div><button data-do="accept" id="r-yes"></button><button data-do="decline">Pass</button></div>
    </section>
    <section id="r-order">
      <div class="r-ticket"><small id="r-count"></small><b id="r-buyer"></b><i></i></div>
      <div id="r-primary"></div>
      <div id="r-options"><button data-do="stock" id="r-refill"></button><button data-do="cool" id="r-cool"></button></div>
    </section>`);
    byId("r-primary").append(byId("touch-action"));
    byId("touch-action").classList.add("ready");
    this.panel.id="r-ledger";
    this.panel.setAttribute("aria-label","Trap Phone");
    document.body.append(this.panel);
    this.panel.innerHTML=`<header><small>TRAP PHONE  /  PAUSED</small><button data-do="phone" aria-label="Back to game">Resume ×</button></header>
      <h2 id="r-balance"></h2><p id="r-stats"></p>
      <nav><button data-do="line">Orders</button><button data-do="empire">Empire</button><button data-do="setup">Controls</button></nav>
      <div id="r-content"></div><div id="r-settings"></div>`;
    byId("r-settings").append(byId("corner-buttons"));
    const click=(e:MouseEvent)=>{
      const cmd=(e.target as HTMLElement).closest<HTMLElement>("[data-do]")?.dataset.do;
      if(!cmd)return;
      if(["line","empire","setup"].includes(cmd)) {this.tab=cmd;this.drawPanel();return}
      this.action(cmd);
    };
    hud.addEventListener("click",click);
    this.panel.addEventListener("click",click);
    this.panel.addEventListener("cancel",e=>{e.preventDefault();this.action("phone")});
    this.paint(true);
  }
  get paused(){return this.panel.open}
  toggle(){
    if(this.paused){this.panel.close();this.paint(true);return}
    this.drawPanel();this.panel.showModal();
  }
  drawPanel(){
    const s=this.s;
    label("r-balance",money(s.cash)+"  /  "+s.stock+" stock");
    label("r-stats",s.rank+" · "+s.rep+" rep · "+s.blocks+" block"+(s.blocks===1?"":"s")+" · "+s.control+"% control");
    this.panel.querySelectorAll("nav button").forEach(b=>b.classList.toggle("chosen",b.getAttribute("data-do")===this.tab));
    byId("r-settings").hidden=this.tab!=="setup";
    const content=byId("r-content");
    const next=districts[s.blocks];
    if(this.tab==="line"){
      content.innerHTML=`<h3>${s.area.city} · ${s.area.name}</h3>
        <p>${s.sales} sold · Best streak ${s.best} · Daily bonus $500</p>
        ${s.line.map((o,i)=>`<div class="r-row"><span>${o.name} · ${o.units} × ${o.product}</span><b>${money(i?o.price:s.quote)} · ${Math.ceil(o.ttl)}s</b></div>`).join("")||"<p>Waiting for the next call.</p>"}
        <p>First price includes bonuses. Later orders show base offers.</p>
        <button data-do="skip" ${!s.running||!s.customer||s.wait?"disabled":""}>Pass on first buyer · Reset streak</button>
        <h3>Activity</h3>${s.feed.map(line=>`<p>${line}</p>`).join("")}`;
    }else if(this.tab==="empire"){
      content.innerHTML=`<h3>Investments</h3>
        ${assets.map(a=>`<button class="r-buy" data-do="${a.id}" ${s.owned[a.id]>=a.max||a.cost>s.cash?"disabled":""}><span>${a.name} · ${s.owned[a.id]}/${a.max}<small>${a.detail}</small></span><b>${s.owned[a.id]>=a.max?"Owned":money(a.cost)}</b></button>`).join("")}
        <h3>Territory · ${s.blocks} / ${districts.length}</h3>
        <p>${districts.slice(0,s.blocks).map(d=>d.city+" · "+d.name).join(" / ")}</p>
        ${next?`<button class="r-buy" data-do="expand" ${s.cash<next.price?"disabled":""}><span>${next.city} · ${next.name}<small>Open a market · +8% sale bonus</small></span><b>${money(next.price)}</b></button>`:"<p>You control every market.</p>"}
        <p>New markets increase payouts on this street. Lose control and rivals take the newest block.</p>`;
    }else{
      content.innerHTML=`<h3>Run the block</h3><p>Tap Sell or press E, Space or Enter. Sell again within 6s to build a streak. Stock is shared across orders.</p>
      <p>R buys stock. C cools heat for 3s and ends your streak. At 100% heat you lose cash and half your stock. Patrols add 9 extra heat per sale.</p>
      <p>Take a call with Q or pass with X. Tab opens the phone and pauses the clock. G changes graphics.</p>
      <p>Move with WASD or the left stick. Drag to look. Run with Shift or push the stick fully. The front door is open.</p>
      <p>Local preview. Reloading starts a fresh run.</p><a href="?mode=classic">Play the original story</a>`;
    }
  }
  paint(force=false){
    const s=this.s;
    if(!force&&s.now-this.lastPaint<.08)return;
    this.lastPaint=s.now;
    const o=s.customer,n=s.news;
    label("r-cash",money(s.cash));
    label("r-stock",String(s.stock));
    label("r-heat",Math.ceil(s.heat)+"%");
    byId("r-heatbox").style.setProperty("--p",s.heat+"%");
    byId("r-heatbox").classList.toggle("hot",s.heat>=60||!!s.patrol);
    label("r-day","Day "+s.day+"  /  "+clock(s.dayTime)+"  ·  "+s.area.name);
    label("r-sales",money(s.gross)+" / "+money(s.goal));
    byId("r-goal").style.setProperty("--p",Math.min(100,100*s.gross/s.goal)+"%");
    label("r-receipt",s.noticeUntil>s.now?s.notice:"");
    label("r-count",s.line.length+" waiting"+(o?"  ·  "+Math.ceil(o.ttl)+"s":"")+(s.streak?"  ·  "+s.streak+" streak":""));
    label("r-buyer",o?o.name+"  /  "+o.units+" × "+o.product:"Next call incoming");
    byId("r-order").style.setProperty("--p",o?100*o.ttl/o.time+"%":"0%");
    const btn=byId("touch-action") as HTMLButtonElement;
    const short=o&&o.units>s.stock;
    label("touch-action",s.wait?"Hold "+Math.ceil(s.wait)+"s":!o?"Waiting…":short?"Need stock":"Sell  "+money(s.quote));
    btn.disabled=!!s.wait||!o||!!short;
    btn.classList.toggle("risk",s.heat+s.heatCost>=100);
    label("r-refill","+"+s.refillSize+" stock · "+money(s.refillCost));
    (byId("r-refill") as HTMLButtonElement).disabled=s.stock>=35||!!s.wait;
    label("r-cool",s.patrol?"Patrol "+Math.ceil(s.patrol)+"s · Cool":"Cool off");
    (byId("r-cool") as HTMLButtonElement).disabled=!s.running||!!s.wait||(!s.patrol&&s.heat<15);
    byId("r-cool").classList.toggle("hot",!!s.patrol);
    byId("r-event").hidden=!n;
    if(n){
      const ray=n.type==="ray";
      label("r-source",(ray?"Ray calling":"Crew alert")+"  ·  "+Math.ceil(n.time)+"s");
      label("r-title",n.type==="ray"?"5 units for "+money(n.prize):threats[n.type]);
      label("r-stakes",n.type==="ray"?"+22 heat":stakes[n.type]);
      label("r-yes",ray?"Take deal":"Cover "+money(n.prize));
      (byId("r-yes") as HTMLButtonElement).disabled=ray?(s.stock<5||!!s.wait):s.cash<n.prize;
    }
  }
}
