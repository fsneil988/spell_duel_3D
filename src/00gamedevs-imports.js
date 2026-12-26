import {createOriginalEffect} from './00gamedevs-effects.js';
import groundFreeze from './00gamedevs-export-ground-freeze-study.js';
import meteorStrike from './00gamedevs-export-meteor-strike.js';

// Keep the standalone presets' quantity and spread overrides.
const defaults = {
  'arc-ray': {quantity: 6},
  'arcane-missile': {quantity: 3, spread: 1},
  'astral-convergence': {quantity: 10},
  'azure-sweep': null,
  'binding-curse': {quantity: 3},
  'burning-ground': null,
  'dust-devil': null,
  'electric-magic-arrow-strike': null,
  'energy-burst': {quantity: 12},
  'fire-explosion': null,
  'fireball': null,
  'flame-surge': {quantity: 5},
  'frost-field': null,
  'frost-lance-rain': {quantity: 9, spread: 1},
  'ground-fog': null,
  'ice-shatter': {quantity: 9},
  'magma-fissure': {quantity: 13},
  'prism-guard': {quantity: 7},
  'prism-parry': {quantity: 4},
  'shockwave': null,
  'smoke-puff': null,
  'soul-siphon': {quantity: 9},
  'spiral-gale': null,
  'steam-jet': null,
  'thorn-crown': {quantity: 4},
  'thunder-strike': null,
  'tidal-surge': null,
  'venom-pool': {quantity: 7},
  'venom-stream': {quantity: 8},
  'wind-vortex': null,
};

export const originalExports = {
  'ground-freeze-study': groundFreeze,
  'meteor-strike': meteorStrike,
  ...Object.fromEntries(Object.entries(defaults).map(([id, preset]) =>
    [id, options => createOriginalEffect(id, preset, options)]))
};
