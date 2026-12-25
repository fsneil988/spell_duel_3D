"""Combat rules for elemental, poison, temporal and spatial abilities."""

from collections import deque
from math import floor, hypot

from ability_casts import rounded
from physics import xyz


def damage_area(foes, position, reach, excluded, terrain, on_hit):
    x, y, z = xyz(position)
    origin = (x, max(y, terrain.height_at(x, z) + .45), z)
    for index, foe in enumerate(foes):
        point = foe.body.position
        if index == excluded or flat_distance(position, point) > reach:
            continue
        if not terrain.blocks_xyz(origin, xyz(point)):
            on_hit(foe)


def flat_distance(a,b):
    return hypot(a.x-b.x,a.z-b.z)


def segment_distance(point,start,end):
    x,z=end.x-start.x,end.z-start.z
    square=x*x+z*z
    t=max(0,min(1,((point.x-start.x)*x+(point.z-start.z)*z)/square)) if square else 0
    return hypot(point.x-(start.x+x*t),point.z-(start.z+z*t))


class AbilitiesState:
    def __init__(self):
        self.clear()

    def clear(self):
        self.history=deque()
        self.haste_until=self.next_sample=0

    def sample(self,time,player,health):
        if time<self.next_sample:
            return
        self.next_sample=time+.10
        self.history.append((time,player.clone(),health))
        while len(self.history)>1 and self.history[0][0]<time-2.18:
            self.history.popleft()

    def rewind(self,time,player,health,teleport):
        _,position,hp=next((sample for sample in self.history if sample[0]>=time-2),(time,player,health))
        teleport(position,hp)

    def speed(self,time):
        return 1.55 if time<self.haste_until else 1


def poison_record(foe,time,duration,strength,drain,source,create):
    previous=getattr(foe,'poison',None)
    if previous and previous.until>time:
        previous.until=max(previous.until,time+duration)
        if strength>=previous.strength and source:
            previous.source=source
        previous.strength=max(previous.strength,strength)
    else:
        previous=create(time+duration,time+.55,strength,source)
        foe.poison=previous
    if drain:
        previous.drainUntil=time+duration


def update_poison(foe,time,hit):
    status=getattr(foe,'poison',None)
    if not status:
        return
    if time>status.until:
        foe.poison=None
    elif time>=status.next:
        status.next=time+.55
        hit(foe,status.strength,status.source,status.drainUntil>time)


class StandardCast:
    def __init__(self,state,spell_id,spell,aim,time,player,health,power,api):
        self.id,self.api,self.state=spell_id,api,state
        self.center,self.player,self.health=aim.clone(),player,health
        self.time,self.power=time,power
        self.range,self.duration=spell.range,spell.duration
        self.spell=spell

    def targets(self):
        return self.api.nearby(self.center,self.range)

    def hit(self,foe,fraction):
        self.api.hurt(foe,rounded(self.power*fraction))

    def field(self,center=None,duration=None,pulse=None,interval=0,end=None):
        return self.api.field(self.center if center is None else center,self.time,
                              self.duration if duration is None else duration,pulse,interval,end)

    def run(self):
        if getattr(self.spell,'pulses',None):
            self.cast_elemental()
        else:
            getattr(self,'cast_'+self.id)()

    def cast_elemental(self):
        spell = self.spell
        beats = deque(spell.pulses)
        if spell.effect == 'guard':
            self.api.guard(self.time + 2)

        def pulse(now):
            while beats and now >= self.time + beats[0]:
                beats.popleft()
                for foe in self.targets():
                    if spell.effect == 'pull':
                        distance = flat_distance(foe.body.position, self.center)
                        self.api.push(foe, self.center, -min(distance, 1.25))
                    elif spell.effect == 'repel':
                        self.api.push(foe, self.center, 1.6)
                    elif spell.effect == 'slow':
                        if self.id == 'fault':
                            foe.earthSlow = now + 1.4
                        foe.slow = max(foe.slow, now + 1.4)
                    elif spell.effect == 'stun':
                        if self.id == 'quartz':
                            foe.earthUntil = max(getattr(foe, 'earthUntil', 0) or 0, now + 1.1)
                        else:
                            foe.frozenUntil = max(getattr(foe, 'frozenUntil', 0) or 0, now + 1.1)
                    elif spell.effect == 'pierce':
                        foe.vulnerableUntil = max(getattr(foe, 'vulnerableUntil', 0) or 0, now + 2.5)
                    self.hit(foe, spell.factor)

        self.field(pulse=pulse)

    def cast_tidal(self):
        self.field()
        for foe in self.targets():
            self.api.push(foe,self.center,2.2)
            foe.slow=max(foe.slow,self.time+1.7)
            self.hit(foe,.63)

    def cast_quake(self):
        self.wave(True)

    def cast_aurora(self):
        self.wave(False)

    def wave(self,quake):
        def pulse(now):
            if quake:
                self.api.quake(event.group.position,event.next-self.time,now,self.range*.83)
            for foe in self.targets():
                self.hit(foe,.34 if quake else .37)
                if not quake:
                    foe.slow=max(foe.slow,event.next+.31)
        event=self.field(pulse=pulse,interval=.52 if quake else .43)
        event.next=self.time+.21

    def cast_sporemine(self):
        def pulse(now):
            victims=list(self.targets())
            if victims:
                mine.until=now+.01
                self.api.field(self.center,now,.86,None,0,None)
                for foe in victims:
                    self.api.poison(foe,now,3.6,6)
                    self.hit(foe,.38)
        mine=self.field(pulse=pulse,interval=.16)
        mine.next=self.time+.26

    def cast_siphon(self):
        for foe in self.targets():
            self.api.poison(foe,self.time,self.duration,5,True)
            self.api.trail(foe.body.position,self.player,self.time,.62)

    def cast_plague(self):
        candidates=list(self.targets())
        poisoned=[f for f in candidates if getattr(f,'poison',None) and f.poison.until>self.time]
        seed=min(poisoned or candidates,key=lambda f:flat_distance(self.center,f.body.position),default=None)
        if seed is not None:
            self.api.poison(seed,self.time,self.duration,5)
            self.center.copy(seed.body.position)
        def spread(now):
            if seed is None or not self.api.alive(seed) or not getattr(seed,'poison',None):
                return
            for foe in self.api.nearby(seed.body.position,self.range):
                if foe!=seed:
                    self.api.poison(foe,now,2.25,5)
                    self.api.trail(seed.body.position,foe.body.position,now,.38)
        cloud=self.field(pulse=spread,interval=.69)
        self.api.track(cloud,self.center,seed)

    def cast_venomrain(self):
        def pulse(now):
            for foe in self.targets():
                self.api.poison(foe,now,2.2,5)
                self.hit(foe,.11)
        self.api.rain(self.field(pulse=pulse,interval=.44),self.range)

    def cast_sandfall(self):
        self.field()
        for foe in self.targets():
            foe.windup=0
            foe.attack=max(getattr(foe,'attack',0) or 0,self.time+self.duration)
            self.hit(foe,.36)

    def cast_borrow(self):
        self.field()
        self.api.shorten(self.id,self.time,2)

    def cast_fasttick(self):
        self.field()
        for foe in self.targets():
            status=getattr(foe,'poison',None)
            if not status or status.until<=self.time:
                continue
            ticks=min(4,1+floor((status.until-status.next)/.55))
            if ticks<=0:
                continue
            status.until-=ticks*.55
            self.api.hurt(foe,ticks*status.strength,'periodic')
            if status.drainUntil>self.time:
                self.api.heal(ticks*2)
            if status.until<=self.time:
                foe.poison=None

    def cast_afterimage(self):
        def end():
            if flat_distance(self.player,self.center)<=self.range:
                self.api.heal(18)
                self.api.field(self.center,self.time+self.duration,.55,None,0,None)
        self.field(end=end)

    def cast_swap(self):
        foe=min(self.targets(),key=lambda f:flat_distance(self.center,f.body.position),default=None)
        origin=self.player.clone()
        self.field(origin)
        if foe is not None:
            destination=foe.body.position.clone()
            self.api.teleport(destination.setY(origin.y))
            foe.body.position.set(origin.x,foe.body.position.y,origin.z)
            self.api.trail(origin,destination,self.time,.40)
            self.field(destination)

    def cast_mirror(self):
        self.corridor(False)

    def cast_tunnel(self):
        self.corridor(True)

    def corridor(self,tunnel):
        origin=self.player.clone()
        direction=self.center.clone().sub(origin).setY(0)
        if direction.length()>9:
            direction.setLength(9)
        destination=self.api.clamp(origin.clone().add(direction))
        self.field(origin)
        self.field(destination)
        self.api.trail(origin,destination,self.time,.5)
        for foe in self.api.foes():
            if segment_distance(foe.body.position,origin,destination)<=self.range:
                self.hit(foe,.56 if tunnel else .69)
        if tunnel:
            self.api.teleport(destination)

    def cast_prison(self):
        item=self.field()
        self.api.bind(item,self.center,self.range)
        for foe in self.targets():
            self.hit(foe,.32)

    def cast_venom(self):
        self.envenom()

    def cast_acid(self):
        self.envenom()

    def cast_paralytic(self):
        self.envenom()

    def envenom(self):
        self.field(duration=.85)
        for foe in self.targets():
            if self.id=='acid':
                foe.vulnerableUntil=self.time+self.duration
            if self.id=='paralytic':
                foe.frozenUntil=max(getattr(foe,'frozenUntil',0) or 0,self.time+self.duration)
            self.api.poison(foe,self.time,self.duration or 3,7 if self.id=='venom' else 4)
            self.hit(foe,.28)

    def cast_miasma(self):
        target=min(self.targets(),key=lambda f:flat_distance(self.center,f.body.position),default=None)
        if target is not None:
            self.center.copy(target.body.position)
        def pulse(now):
            for foe in self.targets():
                self.api.poison(foe,now,1.7,4)
        self.api.track(self.field(pulse=pulse,interval=.37),self.center,target)

    def cast_rupture(self):
        self.field(duration=.85)
        for foe in self.targets():
            poison=getattr(foe,'poison',None)
            poisoned=poison and poison.until>self.time
            foe.poison=None
            self.hit(foe,1.25 if poisoned else .30)

    def cast_stasis(self):
        self.field()
        for foe in self.targets():
            foe.frozenUntil=max(getattr(foe,'frozenUntil',0) or 0,self.time+self.duration)

    def cast_rewind(self):
        self.field(duration=.75)
        self.state.rewind(self.time,self.player,self.health,self.api.teleport)
        self.api.trail(self.center,self.player,self.time,.48)
        self.field(self.player,.88)

    def cast_haste(self):
        self.state.haste_until=self.time+self.duration
        self.field()

    def cast_dilation(self):
        def pulse(now):
            for foe in self.targets():
                foe.slow=max(foe.slow,now+.54)
        self.field(pulse=pulse,interval=.30)

    def cast_echo(self):
        def strike():
            for foe in self.targets():
                self.hit(foe,.55)
        def end():
            self.api.field(self.center,self.time+self.duration,.62,None,0,None)
            strike()
        self.field(end=end)
        strike()

    def cast_prophecy(self):
        def end():
            self.api.field(self.center,self.time+self.duration,.72,None,0,None)
            for foe in self.targets():
                self.api.hurt(foe,self.power)
        self.field(end=end)

    def cast_blink(self):
        self.portal(False)

    def cast_gate(self):
        self.portal(True)

    def portal(self,returns):
        origin=self.player.clone()
        displacement=self.center.clone().sub(self.player).setY(0)
        if displacement.length()>8:
            displacement.setLength(8)
        destination=self.api.clamp(self.player.clone().add(displacement))
        def rebound():
            departure=self.player.clone()
            self.api.teleport(origin)
            self.api.trail(departure,origin,self.time+self.duration,.40)
            self.api.field(origin,self.time+self.duration,.7,None,0,None)
            for foe in self.api.nearby(origin,self.range):
                self.hit(foe,.5)
        self.field(origin,self.duration if returns else .65,end=rebound if returns else None)
        self.api.teleport(destination)
        self.api.trail(origin,self.player,self.time,.36)
        self.field(self.player,.68)

    def cast_gravity(self):
        def pulse(_):
            for foe in self.targets():
                pos=foe.body.position
                pull=self.center.clone().sub(pos).setY(0)
                if pull.length()>1:
                    pos.addScaledVector(pull.normalize(),1.18)
                self.hit(foe,.16)
        self.field(pulse=pulse,interval=.49)

    def cast_repulse(self):
        self.field(duration=.9)
        for foe in self.targets():
            position=foe.body.position
            away=position.clone().sub(self.center).setY(0)
            self.api.clamp(position.addScaledVector(away.normalize(),2.8))
            self.hit(foe,.69)


def cast_standard(state,spell_id,spell,aim,time,player,health,power,api):
    StandardCast(state,spell_id,spell,aim,time,player,health,power,api).run()
