import {python} from './python-runtime.js';

export const [stages,enemyTypes,enemyAttacks]=JSON.parse(python.encounter_catalog());
