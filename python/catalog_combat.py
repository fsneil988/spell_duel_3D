"""Combat placement and damage for official 00GameDevs exports."""

from math import hypot

from ability_casts import rounded

AIMED = {'sweep','ice','flame','line','fan','firebolt','blade','beam'}
BOLTS = {'ice','firebolt'}


def place_catalog(spell,origin,aim,facing,terrain):
    direction=aim.clone().sub(origin).setY(0)
    if direction.lengthSq()<.001:
        direction.copy(facing).setY(0)
    if direction.lengthSq()<.001:
        direction.set(0,0,-1)
    direction.normalize()
    source=origin.clone()
    ranged=spell.shape in AIMED
    maximum=10 if spell.shape=='flame' else 11 if spell.shape=='fan' else 26
    length=min(maximum,max(.15,hypot(aim.x-origin.x,aim.z-origin.z)))
    if ranged:
        length=terrain.distanceToCover(source,direction,length)
    point=source.clone().addScaledVector(direction,length) if ranged else aim.clone()
    point.y=terrain.heightAt(point.x,point.z)+.075
    source.y=terrain.heightAt(source.x,source.z)+.075
    return source,point,direction,length,ranged


def advance_catalog(item,dt):
    item.elapsed+=dt
    seconds=item.elapsed*item.spell.rate
    start=item.next
    count=len(item.spell.beats)
    stop=start
    while stop<count and seconds>=item.spell.beats[stop]:
        stop+=1
    item.next=stop
    end_flame=item.spell.shape=='flame' and seconds>1.7 and not item.stopSent
    if end_flame:
        item.stopSent=True
    return start,stop,end_flame,seconds>=32


def catalog_strike(item,index,time,foes,terrain,power,hurt,current_foes):
    spell,point,source,direction=item.spell,item.point,item.origin,item.direction
    shape,reach,length=spell.shape,spell.range,item.length
    count=len(spell.beats)
    fraction=.95 if shape in BOLTS else .92 if count==1 else .58 if count==2 else .33 if count<=4 else .23
    direct=None
    nearest=float('inf')
    sight=(source if shape in AIMED else point).clone()
    sight.y+=.75
    for foe in foes:
        pos=foe.body.position
        dx,dz=pos.x-source.x,pos.z-source.z
        along=dx*direction.x+dz*direction.z
        lateral=hypot(dx-direction.x*along,dz-direction.z*along)
        distance=hypot(pos.x-point.x,pos.z-point.z)
        if shape in BOLTS:
            if 0<=along<=length+.7 and lateral<=reach and along<nearest and not terrain.blocks(sight,pos):
                direct,nearest=foe,along
            continue

        if shape=='fan':
            covered=0<=along<=length+reach and lateral<=reach+along*.47
        elif shape in AIMED:
            covered=0<=along<=length+.5 and lateral<=reach
            if shape in ('sweep','blade'):
                covered=covered and abs(along-length*(index+1)/count)<=max(reach,length/count)
            if shape=='beam' and distance<=reach*1.2:
                covered=True
        else:
            covered=distance<=reach

        if not covered or terrain.blocks(sight,pos):
            continue
        if shape=='vortex' and not getattr(foe,'immovable',False):
            scale=min(.18,.9/max(1,distance))
            pos.x+=(point.x-pos.x)*scale
            pos.z+=(point.z-pos.z)*scale
        hurt(foe,rounded(power*fraction),spell)

    if direct is not None:
        if shape=='ice':
            direct.slow=max(getattr(direct,'slow',0) or 0,time+1.35)
        hurt(direct,rounded(power*fraction),spell)
        if shape=='firebolt':
            for foe in current_foes():
                if foe!=direct and foe.body.position.distanceToSquared(direct.body.position)<4:
                    hurt(foe,rounded(power*.38),spell)
