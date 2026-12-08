import {python} from './python-runtime.js';

export const {
  eclipseTiming,
  kaguneTiming,
  standArrowTiming,
  ritualTiming,
  coffinTiming,
  mugetsuTiming,
  slashTiming,
  excalibur,
  animeStrikes,
  kamehameha,
  shrineWaves,
  shrineEnd,
  domainTiming,
  voidTiming,
  beats
}=JSON.parse(python.spell_clocks());
