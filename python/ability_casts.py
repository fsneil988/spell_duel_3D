"""Combat choreography for Small Magic and Otherworld spells."""

import json
from collections import deque
from math import atan2, cos, floor, hypot, inf, sin, sqrt

import spell_timing as cue


def rounded(value):
    return floor(value + .5)


def shrine_hits(x, z, radius, wave):
    if x*x + z*z > radius*radius:
        return False
    lanes = [(wave['angle'], offset) for offset in wave['lanes']]
    if 'cross' in wave:
        lanes.extend((wave['cross'], offset) for offset in (0, -.40, .40))
    curve_radius = radius * 1.48
    for angle, offset in lanes:
        across = x*cos(angle) + z*sin(angle)
        along = -x*sin(angle) + z*cos(angle)
        depth = curve_radius - sqrt(max(0, curve_radius**2 - along**2))
        if abs(across - offset*radius - depth) <= wave['width']:
            return True
    return False


class Choreography:
    def __init__(self, spell, aim, time, player, power, api):
        self.spell, self.api = spell, api
        self.time, self.player, self.power = time, player, power
        self.radius, self.form = spell.range, spell.form
        self.clocks = cue.beats.get(self.form, [])
        self.origin, self.center = player.clone(), aim.clone()
        self.direction = self.center.clone().sub(self.origin).setY(0)
        if self.direction.lengthSq() < .01:
            self.direction.set(0, 0, -1)
        self.direction.normalize()
        self.yaw = atan2(-self.direction.x, -self.direction.z)

    @property
    def distance(self):
        return hypot(self.center.x - self.origin.x, self.center.z - self.origin.z)

    def point(self, distance):
        return self.origin.clone().addScaledVector(self.direction, distance)

    def damage(self, foe, fraction):
        self.api.hurt(foe, rounded(self.power * fraction))

    def hit(self, point, radius, fraction, apply=None):
        for foe in self.api.nearby(point, radius):
            if apply:
                apply(foe)
            self.damage(foe, fraction)

    @staticmethod
    def slow(foe, until):
        foe.slow=max(getattr(foe, 'slow', 0) or 0, until)

    @staticmethod
    def freeze(foe, until):
        foe.frozenUntil=max(getattr(foe, 'frozenUntil', 0) or 0, until)

    def nearest(self, point, radius):
        return sorted(self.api.nearby(point, radius), key=lambda foe: foe.body.position.distanceToSquared(point))

    def target_at(self, start, foe, now):
        end = foe.body.position
        direction = end.clone().sub(start)
        length = direction.length()
        distance = self.api.cover(start, direction.normalize(), length)
        if distance < length:
            self.api.trail(start, start.clone().addScaledVector(direction, distance), now, .28)
            return False
        self.api.trail(start, end, now, .28)
        return True

    def sweep(self, origin, direction, length, width, fraction, apply=None):
        for foe in self.api.nearby(origin, length + width):
            offset=foe.body.position.clone().sub(origin).setY(0)
            along=offset.dot(direction)
            if not -.30 <= along <= length or offset.addScaledVector(direction, -along).length() > width:
                continue
            if apply:
                apply(foe)
            self.damage(foe, fraction)

    def schedule(self, position, duration, beats, show=True):
        queue=deque(beats)
        def pulse(now):
            _, action=queue.popleft()
            action(now)
            item.next=self.time+queue[0][0] if queue else inf
        item=self.api.field(position,self.time,duration,pulse,show)
        item.next=self.time+queue[0][0]
        return item

    @staticmethod
    def stages(times, handler):
        return [(at, lambda now, index=index: handler(now,index)) for index,at in enumerate(times)]

    def area(self, duration, beats):
        return self.schedule(self.center,duration,beats)

    def burst(self, at, fraction, apply=None, impact=False):
        def run(_now):
            if impact:
                self.api.impact(self.center)
            self.hit(self.center,self.radius,fraction,apply)
        return at,run

    def metadata(self, item, key, value):
        self.api.metadata(item,key,json.dumps(value))

    def face(self, item, key=None, length=None):
        item.group.rotation.y=self.yaw
        if key:
            self.metadata(item,key,length)

    def run(self):
        handler=getattr(self, 'cast_' + self.form, None)
        if handler:
            handler()

    def cast_eclipse(self):
        self.duel(cue.eclipseTiming, True)

    def cast_kagune(self):
        self.duel(cue.kaguneTiming, False)

    def duel(self, timing, eclipse):
        beats=timing['beats']
        distance=max(.9,min(timing['reach'], self.distance))
        self.center.copy(self.point(distance))
        def strike(now,index):
            last=index==len(beats)-1
            if last:
                self.api.impact(self.center)
            if eclipse:
                reaction=(lambda foe:self.api.push(foe,self.origin,2.2)) if last else (lambda foe:self.slow(foe,now+.11))
                self.sweep(self.origin,self.direction,distance+.36,self.radius,.53 if last else .073,reaction)
            else:
                reaction=(lambda foe:self.api.push(foe,self.origin,2.55)) if last else (lambda foe:self.slow(foe,now+.26))
                self.hit(self.center,self.radius,.73 if last else .32,reaction)
        item=self.schedule(self.origin,timing['end'],self.stages(beats,strike))
        self.face(item,'duelReach',distance)

    def cast_platinum(self):
        timing=cue.standArrowTiming['platinum']
        beats=timing['beats']
        distance=max(1,min(timing['reach'],self.distance))
        point=self.point(distance)
        def strike(now,index):
            last=index==len(beats)-1
            if last:
                self.api.impact(point)
            reaction=(lambda foe:self.api.push(foe,self.origin,2.5)) if last else (lambda foe:self.slow(foe,now+.16))
            self.sweep(self.origin,self.direction,distance+.46,self.radius,.61 if last else .19,reaction)
        self.face(self.schedule(self.origin,timing['end'],self.stages(beats,strike)),'standReach',distance)

    def cast_requiem(self):
        timing=cue.standArrowTiming['requiem']
        self.center.copy(self.point(min(timing['reach'],self.distance)))
        captured,rewound=[],[]
        def capture(_):
            captured.extend((foe,foe.body.position.clone()) for foe in self.api.nearby(self.center,self.radius))
        def reset(now):
            self.api.impact(self.center)
            for foe in self.api.nearby(self.center,self.radius*1.45):
                position=next((point for target,point in captured if target==foe),None)
                if position is None:
                    continue
                if not getattr(foe,'immovable',False):
                    foe.body.position.copy(position)
                if getattr(foe,'plan',None):
                    foe.windup=0
                    foe.attack=max(getattr(foe,'attack',0) or 0,now+.48)
                rewound.append(foe)
                self.freeze(foe,now+.29)
                self.damage(foe,.49)
        def finish(_):
            for foe in rewound:
                self.damage(foe,.97)
        item=self.area(timing['end'],[(timing['capture'],capture),(timing['reset'],reset),(timing['finish'],finish)])
        self.face(item)
        def echoes(*_):
            points=[]
            for _,point in captured[:9]:
                x,z=point.x-self.center.x,point.z-self.center.z
                points.append({'x': -x*self.direction.z+z*self.direction.x,
                               'z': -x*self.direction.x-z*self.direction.z})
            self.metadata(item,'requiemEchoes',points)
        self.api.motion(item,echoes)

    def cast_sagittarius(self):
        timing=cue.standArrowTiming['sagittarius']
        origin=self.origin
        muzzle=origin.clone().setY(self.api.floor(origin.x,origin.z)+1.65)
        length=timing['reach']
        limit=self.api.cover(muzzle,self.direction,length)
        stopped=False
        def strike(now,index):
            nonlocal stopped
            if stopped:
                return
            front=length*(index+1)/14
            nearest,distance=None,min(front,limit)
            for foe in self.api.nearby(muzzle,front+self.radius):
                offset=foe.body.position.clone().sub(muzzle)
                along=offset.dot(self.direction)
                if 0<=along<=distance and offset.addScaledVector(self.direction,-along).length()<=self.radius:
                    nearest,distance=foe,along
            if nearest is not None:
                self.damage(nearest,1.92)
                self.api.push(nearest,origin,2.43)
            if nearest is not None or front>=limit:
                stopped=True
                self.metadata(item,'arrowStop',distance)
                self.metadata(item,'arrowImpact',{'at':now-self.time,'distance':distance})
                self.api.impact(muzzle.clone().addScaledVector(self.direction,distance))
        beats=[timing['launch']+timing['flight']*(i+1)/14 for i in range(14)]
        item=self.schedule(origin,timing['end'],self.stages(beats,strike))
        self.face(item,'arrowStop',limit)

    def cast_cruelSun(self):
        self.ritual(True)

    def cast_guanyin(self):
        self.ritual(False)

    def ritual(self,sun):
        timing=cue.ritualTiming[self.form]
        distance=max(1.6,min(timing['reach'],self.distance))
        self.center.copy(self.point(distance))
        if sun:
            beats=[self.burst(timing['land'],1.32,lambda f:self.api.push(f,self.center,2),True),
                   self.burst(1.57,.27),self.burst(1.95,.19)]
        else:
            beats=[self.burst(at,.35) for at in timing['beats'][:2]]
            beats.append(self.burst(timing['beats'][2],.73,lambda f:self.api.push(f,self.origin,2.1),True))
        self.face(self.schedule(self.origin,timing['end'],beats),'ritualReach',distance)

    def cast_compass(self):
        timing=cue.ritualTiming['compass']
        beats=deque(timing['beats'])
        hits=[]
        countered=[]
        def pulse(now):
            practice=bool(beats and now>=self.time+beats[0])
            if practice:
                beats.popleft()
            for foe in self.api.nearby(self.center,self.radius):
                if getattr(foe,'immovable',False) and practice:
                    hits.append((foe,now-self.time))
                    self.damage(foe,.42)
                plan=getattr(foe,'plan',None)
                if not plan or foe.windup<=now or any(target==foe and previous==plan for target,previous in countered):
                    continue
                countered.append((foe,plan))
                hits.append((foe,now-self.time))
                self.api.impact(foe.body.position)
                self.api.push(foe,self.center,.84)
                self.damage(foe,.78)
            item.next=now+.045
        item=self.api.field(self.center,self.time,timing['end'],pulse,True)
        item.next=self.time+.43
        def targets(*_):
            points=[]
            for foe in list(self.api.nearby(self.center,self.radius))[:8]:
                point=foe.body.position
                last=next((at for target,at in reversed(hits) if target==foe),-5)
                points.append({'x':point.x-self.center.x,'z':point.z-self.center.z,'hit':last})
            self.metadata(item,'compassTargets',points)
        self.api.motion(item,targets)

    def cast_blackCoffin(self):
        timing=cue.coffinTiming
        seal,collapse=timing['seal'],timing['break']
        def inside():
            return [f for f in self.api.nearby(self.center,self.radius*sqrt(2))
                    if abs(f.body.position.x-self.center.x)<=self.radius
                    and abs(f.body.position.z-self.center.z)<=self.radius]
        def crush(_,index):
            if index==2:
                self.api.impact(self.center)
            for foe in inside():
                self.damage(foe,[.23,.46,1.02][index])
        item=self.area(timing['end'],self.stages([seal,timing['crush'],collapse],crush))
        def prison(now,*_):
            if self.time+seal<=now<self.time+collapse:
                for foe in inside():
                    self.freeze(foe,min(self.time+collapse,now+.10))
        self.api.motion(item,prison)

    def cast_mugetsu(self):
        self.traveling_wave(cue.mugetsuTiming,10,'mugetsu')

    def cast_dismantle(self):
        self.traveling_wave(cue.slashTiming['dismantle'],5,'dismantle')

    def cast_excalibur(self):
        self.traveling_wave(cue.excalibur,8,'excalibur')

    def traveling_wave(self,timing,steps,style):
        struck,contacts=[],[]
        length=timing.get('length',timing.get('reach'))
        def strike(now,index):
            if not index and style!='dismantle':
                self.api.impact(self.origin)
            front=length*(index+1)/steps
            back=length*index/steps-.35 if style=='excalibur' else 0
            for foe in self.api.nearby(self.origin,front+self.radius):
                if foe in struck:
                    continue
                offset=foe.body.position.clone().sub(self.origin)
                if style=='mugetsu':
                    offset.setY(0)
                along=offset.dot(self.direction)
                if not back<=along<=front or offset.addScaledVector(self.direction,-along).length()>self.radius:
                    continue
                struck.append(foe)
                if style=='dismantle':
                    contacts.append({'distance':along,'x':-offset.x*self.direction.z+offset.z*self.direction.x,
                                     'time':now-self.time})
                    self.metadata(item,'slashContacts',contacts)
                    self.api.impact(foe.body.position)
                    self.damage(foe,1.26)
                else:
                    self.damage(foe,2.18 if style=='mugetsu' else 1.85)
                    self.api.push(foe,self.origin,3.12 if style=='mugetsu' else 2.65)
        beats=[timing['launch']+timing['travel']*(i+1)/steps for i in range(steps)]
        item=self.schedule(self.origin,timing['end'],self.stages(beats,strike))
        self.face(item)
        if style=='excalibur':
            item.group.position.y=self.origin.y-.20
        if style=='dismantle':
            self.metadata(item,'slashContacts',[])

    def cast_kagura(self):
        self.slash(True)

    def cast_cleave(self):
        self.slash(False)

    def slash(self,fire):
        timing=cue.slashTiming[self.form]
        distance=max(.95,min(timing['reach'],self.distance))
        point=self.point(distance)
        contact=False
        def strike(now,index):
            nonlocal contact
            last=index==2
            if last:
                self.api.impact(point)
            if fire:
                self.sweep(self.origin,self.direction,distance+.48,self.radius,.71 if last else .31,
                           (lambda f:self.api.push(f,self.origin,1.85)) if last else None)
                return
            def apply(foe):
                nonlocal contact
                if not contact:
                    contact=True
                    offset=foe.body.position.clone().sub(self.origin)
                    self.metadata(item,'cleaveContact',{'x':-offset.x*self.direction.z+offset.z*self.direction.x,
                                                       'distance':offset.dot(self.direction)})
                if last:
                    self.api.push(foe,self.origin,1.48)
                else:
                    self.slow(foe,now+.16)
            self.hit(point,self.radius,.74 if last else .27,apply)
        item=self.schedule(self.origin,timing['end'],self.stages(timing['beats'],strike))
        self.face(item,'slashReach',distance)

    def cast_kingKong(self):
        self.anime_strike()

    def cast_rasenshuriken(self):
        self.anime_strike()

    def cast_rasengan(self):
        self.anime_strike()

    def anime_strike(self):
        timing=cue.animeStrikes[self.form]
        length=max(timing['min'],min(timing['reach'],self.distance))
        height=self.origin.y-.32
        target=self.point(length).setY(height)
        if self.form=='kingKong':
            def land(_):
                self.api.impact(target)
                self.sweep(self.origin,self.direction,length+1.2,self.radius*.64,1.56,
                           lambda foe:self.api.push(foe,self.origin,3.05))
            beats=[(timing['land'],land)]
        else:
            wind=self.form=='rasenshuriken'
            times=[timing['land'],1.41,1.63,1.85,2.05] if wind else [timing['land'],.68,.84]
            def strike(now,index):
                if not index:
                    self.api.impact(target)
                last=index==len(times)-1
                strength=(.22 if index else .55) if wind else (.69 if last else .25)
                apply=(lambda f:self.api.push(f,target if wind else self.origin,1.35 if wind else 2.1)) if last else (
                    lambda f:self.slow(f,now+(.27 if wind else .17)))
                self.hit(target,self.radius,strength,apply)
            beats=self.stages(times,strike)
        item=self.schedule(self.origin,timing['end'],beats)
        item.group.position.y=height
        self.face(item,'strikeReach',length)

    def cast_kamehameha(self):
        timing=cue.kamehameha
        length=timing['length']
        muzzle=self.point(.68)
        muzzle.y-=.30
        endpoint=muzzle.clone().addScaledVector(self.direction,length)
        def strike(now,index):
            last=index==len(timing['hits'])-1
            if not index:
                self.api.impact(muzzle)
            if last:
                self.api.impact(endpoint)
            for foe in self.api.nearby(muzzle,length+self.radius):
                offset=foe.body.position.clone().sub(muzzle)
                along=offset.dot(self.direction)
                if not 0<=along<=length or offset.addScaledVector(self.direction,-along).length()>self.radius:
                    continue
                if last:
                    self.api.push(foe,muzzle,1.8)
                else:
                    self.slow(foe,now+.23)
                self.damage(foe,.52 if last else .24)
        beam=self.schedule(muzzle,timing['end'],self.stages(timing['hits'],strike))
        beam.group.position.copy(muzzle)
        self.face(beam)

    def cast_shrine(self):
        waves=cue.shrineWaves
        axis=self.api.vector(0,1,0)
        def strike(now,index):
            wave=waves[index]
            last=index==len(waves)-1
            if last:
                self.api.impact(self.center)
            for foe in self.api.nearby(self.center,self.radius):
                offset=foe.body.position.clone().sub(self.center).applyAxisAngle(axis,-self.yaw)
                if shrine_hits(offset.x,offset.z,self.radius,wave):
                    self.slow(foe,now+(.58 if last else .30))
                    self.damage(foe,wave['power'])
        self.face(self.area(cue.shrineEnd,self.stages([wave['time'] for wave in waves],strike)))

    def cast_infinity(self):
        timing=cue.domainTiming
        def strike(now,index):
            last=index==len(timing['beats'])-1
            if last:
                self.api.impact(self.center)
            self.hit(self.center,self.radius,.62 if last else .17,(lambda f:self.slow(f,now+.55)) if last else None)
        item=self.area(timing['end'],self.stages(timing['beats'],strike))
        self.face(item)
        def freeze(now,*_):
            if timing['open']<=now-self.time<timing['close']:
                for foe in self.api.nearby(self.center,self.radius):
                    self.freeze(foe,now+.13)
        self.api.motion(item,freeze)

    def cast_hollow(self):
        timing=cue.voidTiming
        length=max(2.8,min(timing['reach'],self.distance))
        self.center.copy(self.point(length))
        lead=min(2.7,length*.38)
        touched=[]
        def strike(now,index):
            point=self.point(lead+(length-lead)*(index+1)/7)
            for foe in self.api.nearby(point,self.radius*.72):
                if foe not in touched:
                    touched.append(foe)
                    self.damage(foe,1.05)
            if index==6:
                self.api.impact(self.center)
                self.hit(self.center,self.radius,1.05,lambda f:self.api.push(f,self.center,2))
        times=[timing['launch']+(timing['land']-timing['launch'])*(i+1)/7 for i in range(6)]+[timing['land']]
        self.area(timing['end'],self.stages(times,strike))

    def cast_parallax(self):
        distance=max(3,min(18*1.15,self.distance))
        self.center.copy(self.point(distance))
        self.area(1.46,self.stages(self.clocks,lambda *_:
                  self.sweep(self.origin,self.direction,distance+.55,self.radius,1.07,
                             lambda f:self.api.push(f,self.origin,.65))))

    def cast_fractured(self):
        point=self.point(min(3.3*1.15,self.distance))
        def strike(_, index):
            self.hit(point,self.radius if index else self.radius*.69,.75 if index else .46,
                     (lambda f:self.api.push(f,point,1.25)) if index else None)
        self.schedule(point,1.15,self.stages(self.clocks,strike))

    def cast_silent(self):
        point=self.origin.clone()
        def strike(now,index):
            if index==0:
                for foe in self.api.nearby(point,self.radius):
                    self.freeze(foe,now+1.48)
            else:
                self.hit(point,self.radius,.78,lambda f:self.slow(f,now+.82))
        self.schedule(point,2.48,self.stages(self.clocks,strike))

    def cast_crosscut(self):
        self.area(1.76,[self.burst(at,.42 if i==3 else .26) for i,at in enumerate(self.clocks)])

    def cast_spring(self):
        self.center.copy(self.point(min(8.5*1.15,self.distance)))
        def strike(_,i):
            last=i==4
            self.hit(self.center,self.radius if last else self.radius*.63,.50 if last else .18,
                     (lambda f:self.api.push(f,self.origin,2)) if last else None)
        self.area(1.52,self.stages(self.clocks,strike))

    def cast_triplet(self):
        axis=self.api.vector(0,1,0)
        def strike(_,i):
            direction=self.direction.clone().applyAxisAngle(axis,(i-1)*.22)
            self.sweep(self.origin,direction,(11.2 if i==1 else 8.4)*1.15,self.radius,.58 if i==1 else .33)
        self.area(1.32,self.stages(self.clocks,strike))

    def cast_cloud(self):
        struck=[]
        def strike(now,index):
            if index==0:
                self.hit(self.center,self.radius,.77,lambda f:self.slow(f,now+.72))
                return
            target=next((f for f in self.nearest(self.center,self.radius*1.25) if f not in struck),None)
            if target is None:
                target=next(iter(self.nearest(self.center,self.radius)),None)
            if target is not None:
                sky=target.body.position.clone()
                sky.y+=5.1
                if not self.target_at(sky,target,now):
                    return
                struck.append(target)
                self.damage(target,.31)
        self.area(1.74,self.stages(self.clocks,strike))

    def cast_heel(self):
        def strike(_,i):
            if not i:
                self.hit(self.origin,self.radius,.42)
            else:
                self.sweep(self.origin,self.direction,6.1*1.15,self.radius*.64,.81,
                           lambda f:self.api.push(f,self.origin,1.55))
        self.schedule(self.point(3.8),1.20,self.stages(self.clocks,strike))

    def cast_ember(self):
        self.api.trail(self.origin,self.center,self.time,.35)
        self.area(1.75,[self.burst(at,.12 if i else .83) for i,at in enumerate(self.clocks)])

    def cast_frost(self):
        self.area(1.26,self.stages(self.clocks,lambda now,_:
                  self.hit(self.center,self.radius,.36,lambda foe:self.slow(foe,now+1.5))))

    def cast_wind(self):
        def gust(*_):
            for foe in self.api.nearby(self.origin,self.radius):
                vector=foe.body.position.clone().sub(self.origin).setY(0)
                if vector.lengthSq()>.01 and self.direction.dot(vector.normalize())<.57:
                    continue
                self.api.push(foe,self.origin,2.35)
                self.damage(foe,.79)
        item=self.schedule(self.origin,.85,self.stages(self.clocks,gust))
        item.group.rotation.y=atan2(self.direction.x,self.direction.z)

    def cast_bloom(self):
        def pulse(*_):
            if hypot(self.player.x-self.origin.x,self.player.z-self.origin.z)<=self.radius:
                self.api.heal(5)
        self.schedule(self.origin,3.2,self.stages(self.clocks,pulse))

    def cast_seal(self):
        self.area(2.62,[self.burst(1.43,1.36,impact=True)])

    def cast_well(self):
        self.vortex(False)

    def cast_rift(self):
        self.vortex(True)

    def vortex(self,large):
        times=[.64,.99,1.34,1.69,2.04,2.39] if large else self.clocks[:-1]
        beats=[self.burst(at,.13 if large else .15,
                         lambda f:self.api.push(f,self.center,-.54 if large else -.74)) for at in times]
        beats.append(self.burst(2.72 if large else self.clocks[-1],.60 if large else .45,
                               lambda f:self.api.push(f,self.center,.8 if large else 2.40),large))
        self.area(3.56 if large else 2.05,beats)

    def cast_funnel(self):
        start=self.origin.clone().lerp(self.center,.16)
        position=start.clone()
        item=self.schedule(start,2.45,self.stages(self.clocks,lambda *_:
                           self.hit(position,self.radius,.18,lambda f:self.api.push(f,position,-.42))))
        def move(now,*_):
            position.copy(start).lerp(self.center,min(1,(now-self.time)/1.8))
            item.group.position.set(position.x,self.api.floor(position.x,position.z)+.09,position.z)
        self.api.motion(item,move)

    def cast_clock(self):
        def strike(now,index):
            if index==0:
                for foe in self.api.nearby(self.center,self.radius):
                    self.freeze(foe,now+1.54)
            else:
                self.api.teleport(self.origin)
        self.schedule(self.center,2.03,self.stages(self.clocks,strike))

    def cast_blade(self):
        self.api.trail(self.origin,self.center,self.time,.43)
        length=self.distance
        def strike(*_):
            for foe in self.api.nearby(self.origin,length+self.radius):
                offset=foe.body.position.clone().sub(self.origin).setY(0)
                along=offset.dot(self.direction)
                if -self.radius<=along<=length+self.radius and offset.addScaledVector(self.direction,-along).length()<=self.radius:
                    self.damage(foe,1.16)
        self.area(.88,self.stages(self.clocks,strike))

    def cast_rock(self):
        def gather(*_):
            for foe in self.api.nearby(self.center,self.radius):
                self.api.push(foe,self.center,-.72)
        self.area(2.28,self.stages(self.clocks[:-1],gather)+[self.burst(self.clocks[-1],1.43)])

    def cast_sun(self):
        self.area(2.71,[self.burst(1.45,1.25,impact=True),self.burst(1.92,.35)])

    def cast_dome(self):
        self.area(2.8,self.stages(self.clocks,lambda now,_:
                  self.hit(self.center,self.radius,.23,lambda f:self.slow(f,now+.49))))

    def cast_weight(self):
        self.area(2.24,self.stages(self.clocks,lambda now,_:
                  self.hit(self.center,self.radius,.41,lambda f:self.freeze(f,now+.27))))

    def cast_spear(self):
        self.api.trail(self.origin.clone().add(self.api.vector(0,1.3,0)),self.center,self.time,.36)
        self.area(1.59,[self.burst(self.clocks[0],.30),
                       self.burst(self.clocks[1],1,lambda f:self.slow(f,self.time+2.1))])

    def cast_giant(self):
        self.area(2.23,[self.burst(self.clocks[0],1.55,lambda f:self.api.push(f,self.center,1.9))])

    def cast_ward(self):
        self.api.field(self.center,self.time,2.02,None,True)
        self.api.guard(self.time+self.clocks[1])

    def cast_stars(self):
        self.salvo(True)

    def cast_dart(self):
        self.salvo(False)

    def salvo(self,stars):
        def strike(now,_):
            targets=self.nearest(self.center,self.radius)[:3 if stars else 1]
            start=self.origin.clone().add(self.api.vector(0,.5,0)) if stars else self.origin
            if stars and not targets:
                self.api.trail(start,self.center.clone().add(self.api.vector(0,.65,0)),now,.28)
            for target in targets:
                if not self.target_at(start,target,now):
                    continue
                self.damage(target,.28 if stars else .42)
        self.area(1.68,self.stages(self.clocks,strike))

    def cast_earth(self):
        def strike(now,index):
            point=self.origin.clone().lerp(self.center,(index+1)/5)
            self.api.field(point,now,.68,None,True)
            self.hit(point,self.radius,.42,lambda f:self.api.push(f,point,.55))
        self.schedule(self.center,1.73,self.stages(self.clocks,strike),False)

    def cast_dive(self):
        lift=self.origin.clone()
        lift.y+=6.4
        landing=self.center.clone().setY(self.api.floor(self.center.x,self.center.z)+1.65)
        descent=lift.clone()
        self.api.teleport(lift)
        self.api.trail(lift,landing,self.time+.35,.60)
        def strike(*_):
            self.api.teleport(landing)
            self.hit(self.center,self.radius,1.45,lambda f:self.slow(f,self.time+2.5))
        item=self.area(1.94,self.stages(self.clocks,strike))
        def move(now,*_):
            progress=(now-self.time-.35)/.59
            if 0<progress<1:
                self.api.teleport(descent.copy(lift).lerp(landing,progress**1.6))
        self.api.motion(item,move)

    def cast_bolt(self):
        def strike(now,_):
            first=next(iter(self.nearest(self.center,self.radius)),None)
            if first is None:
                return
            if not self.target_at(self.origin,first,now):
                return
            source=first.body.position.clone()
            self.damage(first,.83)
            for foe in self.nearest(source,self.radius)[:4]:
                if foe!=first and self.target_at(source,foe,now):
                    self.damage(foe,.46)
        self.area(1.1,self.stages(self.clocks,strike))


def cast_choreography(spell,aim,time,player,power,api):
    Choreography(spell,aim,time,player,power,api).run()
