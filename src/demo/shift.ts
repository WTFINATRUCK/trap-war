/** Preview-only arcade economy. No calls to the production run service. */
export const names = ["Dee","Nia","Ace","Kira","Lou","Skye","Trey","Bree","Jay","Leah","Vic","Mo"];
export const money = (n: number) => "$" + Math.floor(n).toLocaleString("en-US");
export const districts = [
  { name: "Southside", city: "Richmond", price: 0 },
  { name: "The Fan", city: "Richmond", price: 1200 },
  { name: "Harbor East", city: "Baltimore", price: 3500 },
  { name: "West End", city: "Atlanta", price: 7200 },
];
export const assets = [
  { id:"staff", name:"Hire a runner", cost:600, detail:"Serves one waiting order every 14s", max:2 },
  { id:"car", name:"Fastback", cost:1100, detail:"Adds 5 seconds to order deadlines", max:1 },
  { id:"property", name:"Second safehouse", cost:1750, detail:"Protects half your cash at a bust", max:1 },
  { id:"business", name:"Record shop", cost:2200, detail:"Earns $85 every 10 seconds", max:3 },
] as const;
type Asset = typeof assets[number]["id"];
export interface Order { id:number; name:string; units:number; price:number; ttl:number; time:number; product:string }
type Trouble = "rival" | "robbery" | "betrayal";
type News = { type: Trouble | "ray"; time:number; prize:number };
export const dayLength = 120;
export class Shift {
  cash=500;
  stock=25;
  day=1;
  gross=0;
  goal=2500;
  heat=5;
  rep=0;
  sales=0;
  streak=0;
  best=0;
  dayTime=dayLength;
  now=0;
  lastSale=-10;
  cooldown=0;
  patrol=0;
  line:Order[]=[];
  news:News|null=null;
  owned:Record<Asset,number>={staff:0,car:0,property:0,business:0};
  blocks=1;
  control=100;
  supply=225;
  district=0;
  feed:string[]=[];
  notice="";
  noticeUntil=0;
  private serial=0;
  private nextArrival=2;
  private nextMarket=12;
  private nextRay=11;
  private nextThreat=39;
  private nextPatrol=29;
  private nextStaff=14;
  private nextIncome=10;
  private threats=0;
  private paid=false;
  constructor(private random=Math.random) {
    for (let i=0;i<4;i++) this.arrive();
  }
  get rank(){return this.rep>=80?"Boss":this.rep>=35?"Connected":this.rep>=10?"Known":"Unknown"}
  get combo(){return Math.min(5,this.streak+1)}
  get customer(){return this.line[0] as Order|undefined}
  get bonus(){return 1+(this.combo-1)*.05+(this.blocks-1)*.08}
  get quote(){return Math.round((this.customer?.price??0)*this.bonus)}
  get area(){return districts[this.district]}
  get refillCost(){return this.cash>=this.supply?this.supply:Math.min(75,this.cash)}
  get refillSize(){return this.cash>=this.supply?10:this.cash>=75?3:1}
  get wait(){return Math.max(0,this.cooldown-this.now)}
  get heatCost(){return this.customer?4+this.customer.units*2+(this.patrol>0?9:0):0}
  get running(){return this.sales>0}
  private arrive() {
    const id=this.serial++;
    const units=id===0?2:1+Math.floor(this.random()*(this.rep>=15?5:3));
    const time=18+Math.min(this.line.length,4)*4+this.owned.car*5;
    this.line.push({id,name:names[id%names.length],units,time,ttl:time,
      price:id===0?150:units*(60+Math.floor(this.random()*8)*5+this.district*7),
      product:["Weed","Molly","Coke"][(id+Math.floor(id/4))%3]});
  }
  private tell(line:string) {
    this.notice=line;
    this.noticeUntil=this.now+3.1;
    this.feed.unshift(line);
    this.feed.length=Math.min(8,this.feed.length);
  }
  private score(amount:number,heat:number,rep:number) {
    this.gross+=amount;this.cash+=amount;this.rep+=rep;
    this.control=Math.min(100,this.control+4);
    this.heat+=heat;
    if (!this.paid && this.gross>=this.goal) {
      this.paid=true;
      this.cash+=500;
      this.rep+=5;
      this.tell("Target hit  +$500 bonus");
    }
    if(this.heat>=100) {
      const lost=Math.floor(this.cash*(this.owned.property ? .12 : .24));
      this.cash-=lost; this.stock=Math.floor(this.stock/2);
      this.heat=24; this.streak=0; this.patrol=0; this.cooldown=this.now+4;
      this.nextPatrol=this.now+25;
      this.tell("Busted  −"+money(lost)+" · Half your stock gone");
    } else if (this.heat>=60 && !this.patrol) this.alert();
  }
  private alert() {
    this.patrol=10;
    this.nextPatrol=this.now+38;
  }
  sell(auto=false) {
    const buyer=this.customer;
    if (!buyer || this.wait>0 || this.stock<buyer.units || this.now-this.lastSale<.36) return false;
    const total=this.quote, cost=this.heatCost;
    this.stock-=buyer.units;
    this.line.shift();
    this.streak=this.now-this.lastSale<=6?this.streak+1:1;
    this.best=Math.max(this.best,this.streak);
    this.lastSale=this.now;
    this.sales++;
    this.tell((auto?"Crew":buyer.name)+"  +"+money(total)+(this.streak>1?"  ·  "+this.streak+" in a row":""));
    this.score(total,cost,2);
    if(this.sales===3&&this.nextRay===11) this.nextRay=this.now;
    if(!this.line.length) this.nextArrival=Math.min(this.nextArrival,this.now+1);
    return true;
  }
  restock(){
    if(this.stock>=35 || this.wait>0) return false;
    const qty=this.refillSize,cost=this.refillCost;
    this.cash-=cost;this.stock+=qty;
    if(cost<75){this.rep=Math.max(0,this.rep-1);this.streak=0}
    this.tell("Stock +"+qty+"  ·  −"+money(cost));
    return true;
  }
  skip(){
    if(!this.customer || !this.running || this.wait) return;
    this.line.shift();this.streak=0;
    this.nextArrival=Math.min(this.nextArrival,this.now+1);
  }
  cool(){
    if(!this.running || this.wait || (this.heat<15&&!this.patrol))return;
    this.heat=Math.max(0,this.heat-50);this.streak=0;this.patrol=0;
    this.cooldown=this.now+3;this.nextPatrol=this.now+29;
    this.tell("Cooling down  ·  Streak reset");
  }
  buy(id:string){
    const item=assets.find(a=>a.id===id);
    if(!item||this.cash<item.cost||this.owned[item.id]>=item.max)return false;
    this.cash-=item.cost;this.owned[item.id]++;
    if(id==="staff")this.nextStaff=this.now+14/this.owned.staff;
    if(id==="business")this.nextIncome=this.now+10;
    if(id==="car")for(const o of this.line){o.time+=5;o.ttl+=5}
    this.tell(item.name+"  ·  −"+money(item.cost));
    return true;
  }
  expand(){
    const zone=districts[this.blocks];
    if(!zone||this.cash<zone.price)return false;
    this.cash-=zone.price;this.district=this.blocks++;this.control=100;
    this.tell(zone.city+"  ·  "+zone.name+" secured");
    return true;
  }
  private threatLoss(type:Trouble){
    if(type==="rival"){
      this.control=Math.max(0,this.control-55);
      if(!this.control && this.blocks>1){
        this.district=--this.blocks-1; this.control=60;
        this.tell("Lost a block  ·  "+this.area.name);
      }else this.tell("Rivals gained ground  ·  "+this.control+"% control");
    }else if(type==="robbery"){
      const lost=Math.min(6,this.stock);this.stock-=lost;
      this.tell("Hit by a robbery  ·  −"+lost+" stock");
    }else{
      const lost=Math.min(320,Math.floor(this.cash*.18));
      this.cash-=lost;this.tell("Double crossed  ·  −"+money(lost));
    }
    this.rep=Math.max(0,this.rep-3);this.streak=0;
  }
  respond(accept:boolean) {
    const n=this.news;
    if(!n)return false;
    if(n.type==="ray"){
      if(accept){
        if(this.stock<5||this.wait||this.now-this.lastSale<.36) return false;
        this.stock-=5;this.sales++;this.lastSale=this.now;
        this.tell("Ray  +"+money(n.prize));
        this.score(n.prize,22,4);
      }
    }else if(accept){
      if(this.cash<n.prize)return false;
      this.cash-=n.prize;this.rep+=2;this.control=Math.min(100,this.control+16);
      this.tell("Crew covered it  ·  −"+money(n.prize));
    }else this.threatLoss(n.type);
    this.news=null;
    return true;
  }
  tick(seconds:number){
    if(!this.running||seconds<=0)return;
    this.now+=seconds;this.dayTime-=seconds;
    if(this.now-this.lastSale>6)this.streak=0;
    this.patrol=Math.max(0,this.patrol-seconds);
    this.heat=Math.max(0,this.heat-seconds*(this.patrol?0:1.1));
    if(this.now>=this.nextPatrol)this.alert();
    for(const order of this.line)order.ttl-=seconds;
    const count=this.line.length;
    this.line=this.line.filter(o=>o.ttl>0);
    if(count!==this.line.length){
      this.streak=0;this.rep=Math.max(0,this.rep-1);
      this.tell("Customer walked  ·  −1 rep");
    }
    if(this.now>=this.nextArrival){
      if(this.line.length<7) this.arrive();
      this.nextArrival=this.now+Math.max(1.05,2.45-this.blocks*.25-this.rep*.009);
    }
    if(this.now>=this.nextMarket){
      this.supply=185+Math.floor(this.random()*10)*10;
      this.nextMarket=this.now+12;
    }
    if(this.news){
      this.news.time-=seconds;
      if(this.news.time<=0)this.respond(false);
    }else if(this.now>=this.nextThreat){
      const types:Trouble[]=["rival","robbery","betrayal"];
      const type=types[(this.threats++ + Math.floor(this.random()*3))%3];
      this.news={type,time:9,prize:type==="rival"?120:95};
      this.nextThreat=this.now+24+this.random()*18;
    }else if(this.now>=this.nextRay){
      this.news={type:"ray",time:12,prize:575+this.district*90};
      this.nextRay=this.now+27;
    }
    if(this.owned.staff && this.now>=this.nextStaff){
      if(this.sell(true))this.nextStaff=this.now+14/this.owned.staff;
    }
    if(this.owned.business && this.now>=this.nextIncome){
      this.cash+=this.owned.business*85;
      this.tell("Record shop  +"+money(this.owned.business*85));this.nextIncome=this.now+10;
    }
    if(this.dayTime<=0){
      this.tell("Day "+this.day+"  ·  "+money(this.gross)+" sold"+(this.paid?"  ·  Target hit":""));
      this.day++;this.dayTime=dayLength;this.goal+=500;this.gross=0;this.paid=false;
      this.heat=Math.max(0,this.heat-25);
    }
  }
}
