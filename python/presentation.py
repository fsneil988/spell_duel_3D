"""Timelines and transform calculations for the locally authored effects."""

from math import atan2, cos, exp, pi, sin, sqrt


def ease(t,start,end):
    if t<=start:
        return 0
    if t>=end:
        return 1
    x=(t-start)/(end-start)
    return x*x*(3-2*x)


def envelope(t,a,b,c,d):
    return ease(t,a,b)*(1-ease(t,c,d))


def cast_windup(kind,steps):
    return {'ward':.065,'bolt':.105}.get(kind,.14)+min(.20,(steps-1)*.054)


def cast_pose(charge_time,windup,release_time,recovery_time,struck_time):
    charge=ease(charge_time,0,windup) if release_time<0 else 0
    thrust=1-ease(release_time,.032,recovery_time) if release_time>=0 else 0
    follow=ease(release_time,.025,.095)*(1-ease(release_time,.10,recovery_time)) if release_time>=0 else 0
    return charge,thrust,follow,1-ease(struck_time,0,.24)


def ceremony_cue(form,t):
    if form=='rift':
        return (0xd33977,envelope(t,.11,.30,2.65,3.52)*.77,
                envelope(t,.43,.49,.53,.72)*.45+envelope(t,2.68,2.76,2.79,3.01)*.38,
                envelope(t,.35,.56,2.55,3.05)*.68,envelope(t,.54,1.1,2.61,3.48)*6.1)
    if form=='sun':
        return (0xff7430,envelope(t,.13,.36,1.44,2.65)*.26,envelope(t,1.43,1.49,1.52,1.78)*.85,
                envelope(t,1.42,1.49,1.61,2.03)*1.1,envelope(t,.37,.66,1.43,2.10)*3.5)
    return (0xff822e,envelope(t,.22,.70,1.45,2.44)*.32,envelope(t,1.38,1.44,1.47,1.69)*.78,
            envelope(t,1.39,1.46,1.58,2)*.97,envelope(t,.42,.94,1.42,1.92)*2.8)


def rift_pose(t,radius,x,z):
    opening=envelope(t,.42,1.13,2.72,3.48)
    size=.04+opening*radius*.92
    return opening,size,2.8+size*.64,atan2(x,z)-.13


def sun_pose(t,radius,x,y,z):
    swell=ease(t,.05,.72)
    flight=ease(t,.69,1.45)
    hold=1-flight
    size=(.11+swell*radius*.46)*(1-ease(t,1.46,1.70))
    position=(x*hold,y*hold+.22*flight+swell*hold*2.24+sin(flight*pi)*2.6,z*hold)
    return (position,size,flight,envelope(t,.04,.17,1.48,1.60),
            envelope(t,.10,.34,1.47,1.75),envelope(t,.68,.88,1.47,1.75)*.73)


def seal_pose(t,radius):
    seals=[]
    for i in range(3):
        gathered=ease(t,i*.26,.35+i*.26)
        y=.31+i*1.43+(1-ease(t,1.25,1.44))*.67*sin(t*2)
        rotation=t*(-1 if i%2 else 1)*(.61+i*.47)
        scale=radius*(.92+i*.16)*(.38+.62*gathered)
        seals.append((y,rotation,scale,gathered*(1-ease(t,1.39,1.60))))
    return seals,envelope(t,.21,1.27,1.45,1.70)*.91


def ceremony_impact(form,t,radius,target_y,column_count,dust_count,rock_count):
    hit={'rift':2.72,'sun':1.45,'seal':1.43}[form]
    age=max(0,t-hit)
    impact=ease(t,hit-.035,hit+.055)
    residue=impact*(1-ease(age,.33,1.20))
    columns=[]
    for i in range(column_count):
        angle=i*2*pi/column_count
        reach=radius*.16+age*3.1 if i else 0
        lift=radius*(.22+min(.61,age*2.8))*(1 if i else 1.52)
        columns.append(((cos(angle)*reach,lift,sin(angle)*reach),
                        (radius*(.60+age*.85),radius*(.92+min(1.26,age*4.3)),1),
                        sin(angle)*(.21+age*.52),impact*exp(-age*(4.6 if i else 3.8))*(.54 if i else .92)))
    clouds=[]
    for i in range(dust_count):
        angle=i*2*pi/dust_count+age*1.3
        distance=radius*min(1.1,age*(.66+i*.155))
        clouds.append(((cos(angle)*distance,.32+age*(.47+i*.36),sin(angle)*distance),
                      radius*(.54+age*.65),angle+age,residue*(.29 if i%2 else .44)))
    rift=form=='rift'
    pull=envelope(t,.6,.91,2.64,3.49)
    rocks=[]
    if (pull>.01 if rift else residue>.015):
        for i in range(rock_count):
            jitter=(i*31%rock_count)/rock_count
            angle=i*2.399963+t*((1.9+1.5*jitter) if rift else .63)
            amount=1-ease(t,.62+jitter*.63,2.8) if rift else min(1.34,age*(1+.65*jitter))
            distance=radius*(.52+jitter*.93)*amount
            lift=target_y*(1-amount)+jitter*1.8 if rift else max(.10,(2.5+jitter*3)*age-age*age*2.8)
            rocks.append(((cos(angle)*distance,lift,sin(angle)*distance),(t*4+i,t*3+jitter,t*7),
                          (.26+jitter*.58)*(pull if rift else residue)))
    flash=(radius*(1+min(age*3.1,2.3)),impact*exp(-age*7.8)*1.14)
    ring=(radius*(.20+min(1.50,age*2.85)),residue*.86)
    return columns,clouds,rocks,flash,ring


def bolt_pose(progress,x,y,z):
    height=sin(progress*pi)*.52
    return (x*progress,y*progress+height,z*progress),(x,y+cos(progress*pi)*pi*.52,z)


def rock_paths(count,spread):
    return tuple((cos(i*2.39996),sin(i*2.39996),spread*(.75+.62*sin(i*4+1)**2),
                  3.2+4.8*sin(i*7+2)**2,.12+.28*sin(i*3+2)**4) for i in range(count))


def rock_frame(paths,time,lifetime):
    falloff=min(1,(lifetime-time)*4)
    frames=[]
    for i,(cx,cz,speed,lift,size) in enumerate(paths):
        travel=speed*time*(1-time*.27)
        frames.append((cx*travel,cz*travel,.09+lift*time-8.5*time*time,size,
                       (time*7+i,time*4+i*.7,time*5),size*falloff))
    return frames


def rain_frame(progress,count,radius):
    frames=[]
    for i in range(count):
        angle=i*2.39996
        distance=sqrt((i+.5)/count)*radius*.84
        phase=(progress*4+i*.173)%1
        frames.append((cos(angle)*distance,4.8*(1-phase*phase),sin(angle)*distance,1+phase*2.8))
    return frames


def enemy_pose(kind,time,moving,windup):
    gait={'blade':(9,.42),'shooter':(8,.37),'brute':(5,.25),'warden':(6,.26)}
    if kind=='oracle':
        return time*.37,sin(time*1.2)*.23,sin(time*2.1)*.06,-windup*1.35,-.15+windup*.31
    speed,stride=gait[kind]
    legs=[sin(time*speed+i*pi)*moving*stride for i in range(2)]
    if kind=='blade':
        return legs,sin(time*9+pi)*moving*.27,-windup*1.10+moving*.13,-.62-windup*.70
    if kind=='shooter':
        return legs,-windup*.13,.59+windup*.15
    if kind=='brute':
        return legs,-windup*1.63+sin(time*4.2)*moving*.14
    return legs,-windup*1.3,-.47-windup*.54,time*.69


def summon_pose(kind,t,kick,moving=False):
    if kind=='wyrm':
        return .23+sin(t*11.7)*.72,kick*.64,sin(t*5)*.39
    if kind=='beetle':
        return -kick*.43,[sin(t*18+i*1.65)*.38 if moving else 0 for i in range(6)]
    if kind=='jelly':
        squeeze=sin(t*7.2)*.1+kick*.16
        arms=[(sin(t*6+i*.9)*.35+kick*.46,cos(t*7+i)*.35) for i in range(8)]
        return (1+squeeze,.72-squeeze,1+squeeze),1+squeeze*.54,.82+kick*.58,arms
    if kind=='knight':
        return (.25-kick*1.7,kick*.84,-.21-kick*.64),sin(t*3)*.085,[sin(t*7+i*pi)*.15 for i in range(2)]
    if kind=='turret':
        return (-.06+kick*.19,)
    if kind=='wolf':
        return sin(t*6)*.53,kick*.48,[sin(t*19+(0 if i in (0,3) else pi))*.72 if moving else 0 for i in range(4)]
    if kind=='familiar':
        return sin(t*12)*.77+kick*.26,-.09+sin(t*6)*.09
    if kind=='guardian':
        return kick*.62,.88+kick*.34,.17+kick*.57+sin(t*3)*.10
    if kind=='healer':
        return t*.65,sin(t*2)*.14,t*1.2,.91+kick*.33,(1+kick*.3,1.52+kick*.5,1+kick*.3)
    if kind=='prism':
        return t*1.45,.84+sin(t*3)*.14,t*1.2,[(t*2,-.31-kick*.17),(-t*2,.31+kick*.17)]
    raise KeyError(kind)


class AvatarMotion:
    """Animation state for the browser's player skeleton."""

    def __init__(self):
        self.windup=.15
        self.recovery=.33
        self.reset()

    def reset(self):
        self.dodge_age=1
        self.active=''
        self.released_at=2
        self.struck_at=1
        self.gait=0
        self.cast_age=2
        self.tracking=False
        self.sequence=0
        self.gesture='other'
        self.charge=0

    def pose(self,gesture,tracking,steps):
        self.gesture=gesture
        self.tracking=tracking
        self.sequence=steps

    def cast(self,spell_id,duration):
        self.active=spell_id
        self.windup=duration
        self.released_at=-1
        self.cast_age=0

    def release(self,spell_id,kind):
        self.active=spell_id
        self.released_at=0
        self.recovery={'bolt':.29,'ward':.25}.get(kind,.43)

    def update(self,lift,speed,dt,ward,strength):
        from spell_timing import excalibur, kamehameha

        self.cast_age+=dt
        self.dodge_age+=dt
        self.struck_at+=dt
        if self.released_at>=0:
            self.released_at+=dt
        released=self.released_at
        channel=self.active=='ow_kamehameha' and released>=0
        if channel:
            launch=kamehameha['launch']
            charge,thrust,follow,hurt=cast_pose(released,launch,released-launch if released>=launch else -1,
                                                kamehameha['end']-launch,self.struck_at)
            if launch<=released<=kamehameha['fade']:
                thrust=max(.83,thrust)
        else:
            charge,thrust,follow,hurt=cast_pose(self.cast_age,self.windup,released,self.recovery,self.struck_at)

        lean=sin(pi*min(1,self.dodge_age/.30))
        tilt=-lean*.56+charge*.23-thrust*(.10 if ward else .33)+hurt*.29
        turn=-charge*.33+thrust*.26+follow*.17
        self.gait+=dt*speed*2.15
        walk=min(1,speed/3)
        beat=sin(self.gait)
        body_y=abs(beat)*walk*.044-lean*.18-charge*.094-hurt*.10
        legs=(beat*walk*.63-lift*.21,-beat*walk*.63+lift*.14)
        left_x=-beat*walk*.46+charge*.66+thrust*(1.96 if channel else 1.68 if ward else .44)
        left_z=-.13-charge*.44+hurt*.23+(thrust*.29 if channel else 0)
        casting=max(charge*.94,thrust,follow*.32)
        pose_lift={'fist':.58,'pinch':.87,'point':1.4}.get(self.gesture,1.2) if self.tracking else 0
        reach=max(thrust*(1.38 if ward else 2.02),follow*.65,pose_lift*(1-casting))
        right_x=.12+beat*walk*.44*(1-min(1,reach))+reach-charge*.73-hurt*.31
        right_z=.14+reach*.19+charge*.72
        raised=0
        if self.active=='ow_excalibur' and 0<=released<excalibur['end']:
            launch=excalibur['launch']
            swing=ease(released,launch-.035,launch+.17)
            raised=ease(released,.03,.69)*(1-swing)
            finish=swing*(1-ease(released,1.19,1.61))
            tilt*=1-raised
            turn*=1-raised
            left_x=self.sword_arm(left_x,raised,finish)
            right_x=self.sword_arm(right_x,raised,finish)
            left_z+=(.48-left_z)*raised
            right_z+=(-.48-right_z)*raised
        desired=max(casting,min(.71,self.sequence*.31+(.13 if self.tracking else 0)))
        self.charge+=(desired-self.charge)*min(1,dt*13)
        cape=walk*(.10+beat*.036)+lift*.13+lean*.44+follow*.22
        bright=0 if released<0 else exp(-released*26)
        return (
            (tilt,turn,body_y),legs,(left_x,left_z,right_x,right_z),raised,cape,
            (self.charge,.4+self.charge*strength,.48+self.charge*strength,self.cast_age,self.gait),
            (.46+charge*.55,charge*.73,.72+min(1,max(0,released)*10)*.69,bright*.86),
        )

    @staticmethod
    def sword_arm(angle,raised,finish):
        angle+=(2.91-angle)*raised
        return angle+(1.87-angle)*finish
