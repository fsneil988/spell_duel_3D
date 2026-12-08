import {python} from './python-runtime.js';

export function createArenaTerrain(){
  const logic=python.Terrain();
  return {
    logic,
    heightAt:(x,z,ceiling=Infinity)=>logic.height_at(x,z,ceiling),
    supports:(position,feet,radius)=>logic.supports(position,feet,radius),
    move:(position,offset,feet,radius,step=.24)=>logic.move(position,offset,feet,radius,step),
    canOccupy:(position,feet,radius,step=.24)=>logic.can_occupy(position,feet,radius,step),
    clear:()=>logic.clear(),
    add:(box,walkable=false)=>logic.add(box,walkable),
    remove:(box,walkable=false)=>logic.remove(box,walkable),
    steer:(position,direction,distance,feet,radius,side)=>logic.steer(position,direction,distance,feet,radius,side),
    distanceToCover:(origin,heading,limit)=>logic.distance_to_cover(origin,heading,limit),
    blocks:(from,to)=>logic.blocks(from,to),
    groundHit(origin,heading,limit){
      const distance=logic.ground_hit_distance(origin,heading,limit);
      return distance<0?null:origin.clone().addScaledVector(heading,distance);
    }
  };
}
