"""Summon placement, following, targeting and strike rules."""

import json
from math import cos, hypot, pi, sin

from ability_casts import rounded
from physics import flat_limit
from standard_combat import flat_distance

SUMMONS = {
    'turret': dict(interval=.85,scale=1.18),
    'wolf': dict(interval=.65,scale=1.15,follow='hunt'),
    'familiar': dict(interval=1.1,scale=1,follow='float',orbit=0),
    'guardian': dict(interval=2,scale=1.10,follow='escort',orbit=0),
    'healer': dict(interval=1.75,scale=1,follow='float',orbit=pi/2),
    'prism': dict(interval=1.28,scale=1.14,targets=2),
    'wyrm': dict(interval=1.3,scale=1.12,follow='float',orbit=pi,targets=2),
    'beetle': dict(interval=1.15,scale=1.16,follow='hunt'),
    'jelly': dict(interval=1.43,scale=1.08,follow='float',orbit=pi*1.5,targets=3),
    'knight': dict(interval=1.46,scale=1.17,follow='escort',orbit=pi),
}


def summon_catalog():
    return json.dumps(SUMMONS)


def push_from(foe,center,length,arena_radius):
    if getattr(foe,'immovable',False):
        return
    position=foe.body.position
    dx,dz=position.x-center.x,position.z-center.z
    distance=hypot(dx,dz)
    if distance:
        position.x+=dx*length/distance
        position.z+=dz*length/distance
    flat_limit(position,arena_radius)


def constrain_to_circle(point,center,edge,arena_radius):
    dx,dz=point.x-center.x,point.z-center.z
    length=hypot(dx,dz)
    if length>edge:
        point.x=center.x+dx*edge/length
        point.z=center.z+dz*edge/length
        flat_limit(point,arena_radius)


def summon_motion(kind,origin,model,player,foes,now,dt,start,arena_radius,ground,face):
    behavior=SUMMONS[kind]
    follow=behavior.get('follow')
    moving=False
    if follow=='hunt':
        closest=min(foes,key=lambda foe:flat_distance(foe.body.position,origin),default=None)
        if closest is not None:
            aim=closest.body.position.clone().sub(origin).setY(0)
            moving=aim.length()>1.05
            if moving:
                origin.addScaledVector(aim.clone().normalize(),dt*6.5)
            face(aim)
    elif follow in ('escort','float'):
        phase=(now-start)*(1.2 if follow=='escort' else 2.05)+behavior['orbit']
        origin.x=player.x+cos(phase)*1.25
        origin.z=player.z+sin(phase)*1.25
        model.position.y=0 if follow=='escort' else 1.38+sin(now*6)*.19
        moving=True
    flat_limit(origin,arena_radius)
    origin.y=ground(origin.x,origin.z)+.09
    return moving


def summon_pulse(kind,origin,player,time,victims,locked,power,api):
    if kind=='healer':
        api.heal(5)
        api.follow(time,.64)
        return True
    if kind=='guardian':
        api.guard(time+.63)
        api.follow(time,.63)
        return True
    if kind=='knight' and flat_distance(origin,player)<2:
        api.guard(time+.36)
    ranks=sorted(victims,key=lambda f:(f!=locked,flat_distance(f.body.position,origin)))
    targets=ranks[:SUMMONS[kind].get('targets',1)]
    for foe in targets:
        if not locked:
            api.face(foe)
        api.trail(foe,time,.32 if kind in ('wolf','knight','beetle') else .22)
        if kind=='beetle':
            api.push(foe,origin,1.8)
        if kind=='jelly':
            foe.slow=max(foe.slow,time+.82)
        api.hurt(foe,rounded(power*(.36 if kind=='wolf' else .23)))
    return bool(targets)
