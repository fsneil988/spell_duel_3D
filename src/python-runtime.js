const sources=['physics','encounters','survival','game_state','enemies','spell_data','spell_timing','ability_casts','standard_combat','model_config','catalog_combat','summon_combat','presentation','effect_swarms','ability_frames','smallmagic_frames','otherworld_frames','impact_frames','browser_api'];
const inNode=typeof process!=='undefined'&&Boolean(process.versions?.node);
const location=new URL('../node_modules/pyodide/',import.meta.url);

async function initialize(){
  const {loadPyodide}=inNode?await import('pyodide'):await import(new URL('pyodide.mjs',location));
  const [runtime,files]=await Promise.all([
    loadPyodide({indexURL:inNode?decodeURIComponent(location.pathname):location.href}),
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
