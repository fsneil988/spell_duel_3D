export const schools = ['metal','wood','water','fire','earth','otherworld'];
export const five=schools.slice(0,5);
export const arrowId='prism_arrow';
export const arrowName='六界終焉・虹彩神矢';
export const types = [...schools,'time','space'];
export const finishers = {metal:'lances',wood:'slashes',water:'rainbow',fire:'godblade',earth:'doom',otherworld:'death_note'};

export class Campaign {
  constructor(spells, random=Math.random) {
    this.spells=spells;
    this.random=random;
    this.pool=Object.keys(spells).filter(id=>types.includes(spells[id].category) && spells[id].type!=='ultimate');
    this.held=[];
    this.blockedUntil=new Map();
    this.discarded=new Set();
    this.points=0;
    this.stage=0;
    this.beginDraft();
  }
  counts() {
    const counts=Object.fromEntries(schools.map(key=>[key,0]));
    for(const id of this.held){
      const key=this.spells[id].category;
      if(schools.includes(key)) counts[key]++;
    }
    return counts;
  }
  weight(key) {
    const counts=this.counts();
    return this.stage>0 && counts[key]>0 && counts[key]===Math.max(...Object.values(counts)) ? 2.5 : 1;
  }
  available() {
    return this.pool.filter(id=>!this.held.includes(id) && !this.discarded.has(id));
  }
  draw() {
    const pool=this.available().filter(id=>!(this.blockedUntil.get(id)>=this.stage));
    // Draw categories first so a larger catalogue doesn't confer extra weight.
    const groups=types.map(key=>({
      weight:this.weight(key), ids:pool.filter(id=>this.spells[id].category===key)
    })).filter(group=>group.ids.length);
    if(groups.length<4) return null;
    const offer=[];
    while(offer.length<4){
      let ticket=this.random()*groups.reduce((sum,g)=>sum+g.weight,0);
      const index=groups.findIndex(g=>(ticket-=g.weight)<0);
      const [group]=groups.splice(index,1);
      offer.push(group.ids[Math.floor(this.random()*group.ids.length)]);
    }
    return offer;
  }
  beginDraft() {
    this.remaining=this.stage===0?3:1;
    this.price=this.free?0:1;
    this.free=false;
    this.charge=0;
    this.offer=this.draw();
  }
  excludeOffer() {
    for(const id of this.offer) this.blockedUntil.set(id,this.stage+3);
  }
  refresh() {
    if(!this.remaining || this.points<this.price) return false;
    const previous=new Map(this.blockedUntil);
    this.excludeOffer();
    const next=this.draw();
    if(!next){this.blockedUntil=previous;return false;}
    this.points-=this.price++;
    this.offer=next;
    return true;
  }
  choose(id,slot=-1,paid=false) {
    if(!this.remaining) return false;
    if(id===null){
      if(paid || this.held.length!==6) return false;
    }else{
      if(paid ? this.points<7 || !this.available().includes(id) : !this.offer.includes(id)) return false;
      if(this.held.length===6){
        if(!Number.isInteger(slot)||slot<0||slot>=6) return false;
        this.discarded.add(this.held[slot]);
        this.held[slot]=id;
      }else this.held.push(id);
      if(paid) this.points-=7;
    }
    this.excludeOffer();
    this.blockedUntil.delete(id);
    this.offer=--this.remaining ? this.draw() : [];
    if(!this.remaining) this.applyBonuses();
    return true;
  }
  static developerRun(spells,stage,ids){
    const run=new Campaign(spells);
    if(!Number.isInteger(stage)||stage<0||stage>=10||ids.length>6||
       new Set(ids).size!==ids.length||ids.some(id=>!run.pool.includes(id))){
      throw new RangeError('Invalid developer settings');
    }
    run.developer=true;
    run.stage=stage;
    run.held=ids.slice();
    run.remaining=0;
    run.offer=[];
    run.applyBonuses();
    return run;
  }
  applyBonuses(){
      const counts=this.counts();
      this.unity=five.every(key=>counts[key]>0);
      this.sectors=five.map(()=>0);
      this.charge=this.resonance=this.comboTime=this.awake=0;
      this.previous=null;
      this.ultimate=this.unity?arrowId:finishers[schools.find(key=>counts[key]>=4)];
      this.damage=1+this.points/100+(this.unity?.2:0);
  }
  get chargeLimit() {
    return this.unity||this.ultimate==='death_note'?10:6;
  }
  advance(dt){
    if(!this.unity)return;
    this.awake=Math.max(0,this.awake-dt);
    this.comboTime=Math.max(0,this.comboTime-dt);
    if(!this.comboTime){this.previous=null;this.resonance=0;}
  }
  cast(id) {
    if(this.unity){
      if(id===arrowId&&this.charge===10){
        this.sectors.fill(0);
        this.charge=0;
        this.awake=8;
        return true;
      }
      if(!this.held.includes(id))return false;
      const i=five.indexOf(this.spells[id].category);
      if(i<0)return false;
      if(this.previous!==null&&this.previous!==i){
        this.resonance=Math.min(6,this.resonance+1);
        this.comboTime=6;
      }else if(this.previous===null)this.comboTime=6;
      this.previous=i;
      if(this.sectors[i]<2){this.sectors[i]++;this.charge++;}
      return true;
    }
    if(this.held.includes(id)) this.charge=Math.min(this.chargeLimit,this.charge+1);
    else if(this.ultimate && id===this.ultimate && this.charge===this.chargeLimit) this.charge=0;
    else return false;
    return true;
  }
  clearStage() {
    if(this.remaining || this.stage>=10) return;
    this.points++;
    this.stage++;
    if(this.stage<10) this.beginDraft();
  }
}
