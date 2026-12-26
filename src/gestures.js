export const slotPoses=['peace','fist','open','pinch','point','thumb'];
export const ultimatePoses=['three','open'];
export function slotSpell(ids,slot){
  if(slot===7) return ids.at(-1);
  return slot>=1 && slot<ids.length ? ids[slot-1] : undefined;
}

export const names = {peace:'V 字', fist:'握拳', open:'張掌', pinch:'捏合', point:'伸食指', thumb:'比讚', three:'伸三指',knife:'飛刀（拇指與小指）',ambush:'偷襲（食指與小指）', other:'辨識中'};
export const ultimateGesture=ultimatePoses.map(pose=>names[pose]).join(' → ');
export const ultimateWindow=1150;
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function straight(a,b,c) {
  const dot = (a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y)+(a.z-b.z)*(c.z-b.z);
  return dot / (distance(a,b)*distance(b,c)) < -.72;
}
export function classify(p) {
  const scale = distance(p[0],p[9]);
  const fingers = [5,9,13,17].map(i => straight(p[i],p[i+1],p[i+2]) &&
    straight(p[i+1],p[i+2],p[i+3]) && distance(p[0],p[i+3]) > distance(p[0],p[i+1])*1.12);
  const [index,middle,ring,pinky] = fingers;
  if (!index && !middle && !ring && pinky && straight(p[2],p[3],p[4]) &&
      distance(p[4],p[2])>scale*.52 && distance(p[4],p[5])>scale*.45 &&
      distance(p[4],p[8])>scale*.4) return 'knife';
  if (distance(p[4],p[8]) < scale*.30 && !index && (middle || ring || pinky || distance(p[0],p[8]) > scale*1.16)) return 'pinch';
  if (index && !middle && !ring && pinky) return 'ambush';
  if (index && !middle && !ring && !pinky) return 'point';
  if (index && middle && !ring && !pinky) return 'peace';
  if (index && middle && ring && !pinky) return 'three';
  if (fingers.every(Boolean) && distance(p[4],p[17]) > scale*.82) return 'open';
  if (!fingers.some(Boolean)) {
    const folded = [8,12,16,20].every(i=>distance(p[i],p[0])<scale*1.24);
    if (folded && straight(p[2],p[3],p[4]) &&
      distance(p[4],p[2])>scale*.52 && distance(p[4],p[5])>scale*.30 && distance(p[4],p[0])>scale*.96) return 'thumb';
    if (folded && [8,12,16,20].every(i=>distance(p[i],p[i-2])>scale*.21)) return 'fist';
  }
  return 'other';
}

export class GestureSequence {
  reset() {
    this.candidate = this.held = '';
    this.moves = [];
    this.since = this.deadline = 0;
    this.lastSeen = -Infinity;
  }
  constructor() { this.reset(); }
  update(pose, now) {
    if (now-this.lastSeen > 240) this.reset();
    if (now > this.deadline) this.moves = [];
    if (!pose) {
      this.candidate = '';
      return;
    }
    this.lastSeen = now;
    if (pose !== this.candidate) {
      this.candidate = pose;
      this.since = now;
      return;
    }
    // A stable knife pose keeps requesting throws. Combat enforces flight and cooldown.
    if (pose==='knife' && now-this.since>=125) {
      this.held=pose;
      this.moves=[];
      return pose;
    }
    if (pose === 'other' || pose === this.held || now-this.since < 125) return;
    this.held = pose;
    if(pose==='ambush'){
      this.moves=[];
      return pose;
    }
    if (pose===ultimatePoses[0]) {
      this.moves=[pose];
      this.deadline=now+ultimateWindow;
      return;
    }
    if (this.moves.length) {
      this.moves=[];
      return pose===ultimatePoses[1]?7:undefined;
    }
    const index=slotPoses.indexOf(pose);
    return index<0?undefined:index+1;
  }
  get prompt() {
    return this.moves.length?'大招 · 接著 '+names[ultimatePoses[1]]:'';
  }
}
