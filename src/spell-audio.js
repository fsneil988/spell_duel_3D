import {spells} from './spells.js';

const sounds={
  shield:['sine',540,790,.29,450,840],fire:['sawtooth',175,84,.25,88,39],
  ice:['triangle',1100,1570,.43,840,263],gust:['triangle',590,230,.22,370,93],
  spark:['square',880,139,.17,630,44],nova:['sawtooth',90,55,.49,117,41],
  stone:['triangle',125,46,.30,100,35],snare:['triangle',185,276,.34,345,100],
  meteor:['sawtooth',255,61,.63,85,32],storm:['sine',68,104,.59,55,27]
};

const categorySounds={
  element:['triangle',405,110,.34,166,46],
  summon:['triangle',360,630,.32,480,240],
  poison:['triangle',195,118,.29,145,65],
  time:['sine',520,880,.46,700,260],
  space:['sine',260,130,.36,140,48],
  chaos:['triangle',690,164,.4,280,53]
};

export function setupSpellAudio() {
  let context,output,noise,muted=false;
  function unlock() {
    try {
      if (!context) {
        context=new AudioContext();
        output=context.createGain();
        output.gain.value=muted?0:.32;
        output.connect(context.destination);
        noise=context.createBuffer(1,context.sampleRate,context.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
      }
      context.resume().catch(()=>{});
    } catch {}
  }
  function play(id,impact=false) {
    if (muted||context?.state!=='running') return;
    const [wave,from,to,length,hitFrom,hitTo]=sounds[id]??categorySounds[spells[id].category];
    const time=context.currentTime;
    const duration=length*(impact?.92:.68);
    const gain=context.createGain();
    const envelope=gain.gain;
    envelope.setValueAtTime(.0001,time);
    envelope.exponentialRampToValueAtTime(impact?.20:.12,time+.025);
    envelope.exponentialRampToValueAtTime(.0001,time+duration);
    gain.connect(output);
    const oscillator=context.createOscillator();
    oscillator.type=wave;
    oscillator.frequency.setValueAtTime(impact?hitFrom:from,time);
    oscillator.frequency.exponentialRampToValueAtTime(impact?hitTo:to,time+duration);
    oscillator.connect(gain);
    oscillator.start(time);
    oscillator.stop(time+duration);
    const grit=context.createBufferSource();
    grit.buffer=noise;
    const filter=context.createBiquadFilter();
    filter.type='bandpass';
    filter.frequency.value=(impact?hitFrom:from)*(id==='spark'?6:2.6);
    filter.Q.value=id==='ice'?4:1;
    grit.connect(filter).connect(gain);
    grit.start(time);
    grit.stop(time+duration);
    grit.onended=()=>{grit.disconnect();filter.disconnect();};
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
  }
  return {unlock,play,setMuted(value){muted=value;if(output) output.gain.value=value?0:.32;}};
}
