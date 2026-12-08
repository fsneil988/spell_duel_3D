import {spells} from './spells.js';

export const otherworldSpells=Object.fromEntries(Object.entries(spells).filter(([id])=>id.startsWith('ow_')));
