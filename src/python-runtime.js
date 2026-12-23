const sources=[
  'physics', 'encounters', 'survival', 'game_state', 'enemies', 'spell_data', 'spell_timing',
  'ability_casts', 'standard_combat', 'enemy_models', 'stage_models', 'model_config', 'summon_combat', 'presentation',
  'effect_swarms', 'ability_frames', 'smallmagic_frames', 'otherworld_frames', 'impact_frames',
  'browser_api', 'vfx_effects', 'vfx_ability_scenes', 'vfx_smallmagic_scenes', 'vfx_anime_rituals', 'vfx_anime_slashes', 'vfx_anime_strikes', 'vfx_bleach_effects',
  'vfx_bridge', 'vfx_chaos_effects', 'vfx_otherworld_accents', 'vfx_otherworld_scenes',
  'vfx_ceremony_effects', 'vfx_spell_objects', 'vfx_eclipse_kagune', 'vfx_energy', 'vfx_excalibur',
  'vfx_infinite_domain', 'vfx_kamehameha', 'vfx_shrine_domain', 'vfx_spell_finish', 'vfx_spell_paths',
  'vfx_spell_scenes', 'vfx_spell_volume', 'vfx_stand_and_arrow', 'vfx_stand_models', 'vfx_terrain_marks',
  'vfx_void_cast'
];
const inNode=typeof process!=='undefined'&&Boolean(process.versions?.node);
const location=new URL('../node_modules/pyodide/',import.meta.url);

async function initialize(){
  const {loadPyodide}=inNode?await import('pyodide'):await import(new URL('pyodide.mjs',location));
  const [runtime,files]=await Promise.all([
    loadPyodide({indexURL:inNode?(await import('node:url')).fileURLToPath(location):location.href}),
    Promise.all(sources.map(async module=>{
      const url=new URL('../python/'+module+'.py',import.meta.url);
      if(inNode) return (await import('node:fs/promises')).readFile(url,'utf8');
      const response=await fetch(url);
      if(!response.ok) throw new Error('Cannot load '+module+'.py ('+response.status+')');
      return response.text();
    }))
  ]);
  for(const [i,module] of sources.entries()) runtime.FS.writeFile('/'+module+'.py',files[i]);
  runtime.runPython("import sys; sys.path.insert(0, '/'); import browser_api");
  return runtime.globals.get('browser_api');
}

export const python=await initialize();

export function pythonTuple(proxy){
  try{return proxy.toJs();}
  finally{proxy.destroy();}
}
