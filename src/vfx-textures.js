import * as T from 'three';

const textures=new Map();
const files={spark:'spark_04',twirl:'twirl_02',magic:'magic_03',slash:'slash_02',
  trace:'trace_02',flame:'flame_04',flash:'flare_01',smoke:'smoke_04'};
export function vfxTexture(name) {
  if (typeof document==='undefined') return null;
  if (!textures.has(name)) {
    // Kenney Particle Pack (CC0), https://kenney.nl/assets/particle-pack
    const map=new T.TextureLoader().load('/assets/'+files[name]+'.png');
    map.colorSpace=T.SRGBColorSpace;
    textures.set(name,map);
  }
  return textures.get(name);
}
