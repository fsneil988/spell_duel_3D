import {spells} from './spells.js';

export const names = {peace:'V 字', fist:'握拳', open:'張掌', pinch:'捏合', point:'伸食指', thumb:'比讚', three:'伸三指', other:'辨識中'};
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
    if (pose === 'other' || pose === this.held || now-this.since < 125) return;
    this.held = pose;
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
    const next = new Set(this.matches.map(([,spell])=>names[spell.poses[this.moves.length]]));
    return this.moves.map(pose=>names[pose]).join(' → ')+' · 接著 '+[...next].join('／');
  }
}
