import {python} from './python-runtime.js';

const callbacks=new FinalizationRegistry(proxy=>proxy.destroy());

function adapt(value){
  if(value?.type==='function'&&typeof value.destroy==='function'){
    const call=(...args)=>adapt(value(...args));
    callbacks.register(call,value);
    return call;
  }
  if(value&&Object.getPrototypeOf(value)===Object.prototype){
    for(const [key,member] of Object.entries(value)) value[key]=adapt(member);
  }
  return value;
}

export function bindVfx(name,dependencies){
  const module=python.open_vfx(name,dependencies);
  return (entry,...args)=>adapt(python.vfx_export(module,entry,args));
}
