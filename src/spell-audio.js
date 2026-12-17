import {spells} from './spells.js';

const sounds={
  shield:['sine',540,790,.29,450,840],fire:['sawtooth',175,84,.25,88,39],
  ice:['triangle',1100,1570,.43,840,263],gust:['triangle',590,230,.22,370,93],
  spark:['square',880,139,.17,630,44],nova:['sawtooth',90,55,.49,117,41],
  stone:['triangle',125,46,.30,100,35],snare:['triangle',185,276,.34,345,100],
  meteor:['sawtooth',255,61,.63,85,32],storm:['sine',68,104,.59,55,27],
  sm_detonate:['triangle',290,455,.92,107,27],
  sm_helios:['sawtooth',134,299,1.02,124,34],
  sm_umbra:['sine',114,47,1.18,82,23],
  ow_void:['sine',120,417,1.36,129,25],
  ow_infinity:['sine',246,72,1.50,189,32],
  ow_shrine:['triangle',144,61,1.38,240,28],
  ow_eclipse:['triangle',670,194,.69,560,43],
  ow_kagune:['sawtooth',157,81,.81,187,30],
  ow_star_platinum:['triangle',236,87,.61,163,28],
  ow_requiem:['sine',680,82,1.25,218,29],
  ow_sagittarius:['triangle',460,1260,1.06,433,37],
  ow_cruel_sun:['sawtooth',148,369,1.06,146,26],
  ow_guanyin:['triangle',268,444,.92,143,27],
  ow_compass:['sine',377,754,.84,483,83],
  ow_black_coffin:['sine',141,43,1.25,119,28],
  ow_mugetsu:['triangle',132,54,1.60,119,21],
  ow_kagura:['sawtooth',240,515,.62,170,48],
  ow_dismantle:['triangle',715,165,.27,436,92],
  ow_cleave:['triangle',323,114,.40,379,53],
  ow_excalibur:['triangle',220,898,1.34,205,36],
  ow_kamehameha:['sine',105,620,1.24,178,39],
  ow_king_kong:['triangle',126,48,.80,116,25],
  ow_rasenshuriken:['sawtooth',460,860,.73,377,61],
  ow_rasengan:['sine',255,655,.58,205,58]
};

const categorySounds={
  metal:['triangle',880,340,.26,650,180],
  water:['sine',490,175,.45,290,90],
  fire:['triangle',405,110,.34,166,46],
  earth:['triangle',360,630,.32,480,240],
  wood:['triangle',195,118,.29,145,65],
  time:['sine',520,880,.46,700,260],
  space:['sine',260,130,.36,140,48],
  otherworld:['triangle',560,152,.53,296,43],
  chaos:['triangle',690,164,.4,280,53],
  ultimate:['triangle',515,164,.45,224,48]
};

export function setupSpellAudio() {
  let context,output,noise,muted=false,lastContact=-Infinity;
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
    const [wave,from,to,length,hitFrom,hitTo]=sounds[id]??categorySounds[spells[id].chaosEffect?'chaos':spells[id].category];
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
  function contact(damage){
    if(muted||context?.state!=='running') return;
    const time=context.currentTime;
    if(time-lastContact<.063) return;
    lastContact=time;
    const weight=Math.min(1,Math.sqrt(damage/74));
    const duration=.07+weight*.12;
    const click=context.createBufferSource();
    const filter=context.createBiquadFilter();
    const burst=context.createGain();
    click.buffer=noise;
    filter.type='bandpass';
    filter.frequency.setValueAtTime(850+weight*640,time);
    filter.frequency.exponentialRampToValueAtTime(330,time+duration);
    burst.gain.setValueAtTime(.14+weight*.27,time);
    burst.gain.exponentialRampToValueAtTime(.0001,time+duration);
    click.connect(filter).connect(burst).connect(output);
    click.start(time);
    click.stop(time+duration);
    click.onended=()=>{click.disconnect();filter.disconnect();burst.disconnect();};

    const low=context.createOscillator();
    const resonance=context.createGain();
    low.frequency.setValueAtTime(91+weight*83,time);
    low.frequency.exponentialRampToValueAtTime(34,time+duration);
    resonance.gain.setValueAtTime(weight*.25,time);
    resonance.gain.exponentialRampToValueAtTime(.0001,time+duration);
    low.connect(resonance).connect(output);
    low.start(time);
    low.stop(time+duration);
    low.onended=()=>{low.disconnect();resonance.disconnect();};
  }
  return {unlock,play,contact,setMuted(value){muted=value;if(output) output.gain.value=value?0:.32;}};
}
