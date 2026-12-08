import {spells} from './spells.js';

export const smallMagicSpells=Object.fromEntries(Object.entries(spells).filter(([id])=>id.startsWith('sm_')));
