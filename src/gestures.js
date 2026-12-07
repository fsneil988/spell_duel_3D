import {spells} from './spells.js';

export const names = {peace:'V 字', fist:'握拳', open:'張掌', pinch:'捏合', point:'伸食指', other:'辨識中'};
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
  if (distance(p[4],p[8]) < scale*.30 && !index && (middle || ring || pinky || distance(p[0],p[8]) > scale*1.16)) return 'pinch';
  if (index && !middle && !ring && !pinky) return 'point';
  if (index && middle && !ring && !pinky) return 'peace';
  if (fingers.every(Boolean) && distance(p[4],p[17]) > scale*.82) return 'open';
  if (!fingers.some(Boolean) && [8,12,16,20].every(i=>distance(p[i],p[i-2]) > scale*.21 && distance(p[i],p[0]) < scale*1.24)) return 'fist';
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
    if (pose === this.held || now-this.since < (pose === 'other' ? 110 : 125)) return;
    this.held = pose;
    if (pose === 'other') return;
    this.moves.push(pose);
    const matches = this.matches;
    const complete = matches.find(([,spell])=>spell.poses.length===this.moves.length);
    if (complete || !matches.length) this.moves = [];
    else this.deadline = now+1150;
    return complete?.[0];
  }
  get matches() {
    return Object.entries(spells).filter(([,spell])=>this.moves.every((move,i)=>move===spell.poses[i]));
  }
  get prompt() {
    if (!this.moves.length) return '';
    const next = new Set(this.matches.map(([,spell])=>{
      const pose=spell.poses[this.moves.length];
      return pose===this.moves.at(-1)?'放鬆後再'+names[pose]:names[pose];
    }));
    return this.moves.map(pose=>names[pose]).join(' → ')+' · 接著 '+[...next].join('／');
  }
}
