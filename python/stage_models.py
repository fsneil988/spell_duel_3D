"""Local architecture, oriented with positive Z facing the arena."""
import json
from math import cos, sin, pi
from random import Random

from model_config import LAYOUTS


def stage_models(index, edge):
    rng = Random(771 + index)
    batches = {}
    stone, rim, dark, wood, light = [
        (0x887364, 0xd2ae72, 0x39323a, 0x982c27, 0xffac46),
        (0x587389, 0xcceafb, 0x202943, 0x863a32, 0xffbf63),
        (0x52454a, 0xb27442, 0x231f28, 0x782b19, 0xff671b),
        (0x52665d, 0xcfab62, 0x172b31, 0xac3623, 0x9affd4),
    ][index]
    x0 = z0 = yaw = 0

    def part(shape, color, x,y,z, w,h,d, roll=0, pitch=0, turn=0, lit=False):
        key = shape + ('-lit' if lit else '')
        row = [x0+x*cos(yaw)+z*sin(yaw), y, z0-x*sin(yaw)+z*cos(yaw),
               w,h,d, yaw+turn, roll, pitch]
        batches.setdefault(key, []).append([color, *[round(v, 4) for v in row]])

    def box(*args, **kw):
        part('box', *args, **kw)

    def lamp(x,y,z,s):
        box(light,x,y,z,.54*s,.82*s,.54*s,lit=True)
        for sign in (-1,1):
            box(dark,x,y+sign*.44*s,z,.76*s,.12*s,.76*s)
            box(wood,x+sign*.25*s,y,z,.06*s,.84*s,.59*s)
        part('roof',dark,x,y+.62*s,z,s,.29*s,s)

    def arch(x,y,z,r):
        for sign in (-1,1):
            box(stone,x+sign*r,y/2,z,.55,y,.95)
            for level in (.3,y-.2):
                box(rim,x+sign*r,level,z,.86,.36,1.26)
        for i in range(15):
            a = (i+.5)*pi/15
            box(rim if i==7 else stone,x+cos(a)*r,y+sin(a)*r,z,
                .92 if i==7 else .58,r*.216,1.15,a)

    def bastion(x,h):
        part('drum',stone,x,h/2-1,0,5,h+2,5)
        for level in (h*.48,h-.5,h):
            part('drum',dark,x,level,0,5.5,.28,5.5)
        for i in range(10):
            a = i*pi/5
            box(stone,x+2.24*sin(a),h+.5,2.24*cos(a),.86,1,.72,turn=a)
        for j in (-1,0,1):
            box(light,x+j*1.28,h-2.4,2.5-abs(j)*.33,.21,1.54,.18,turn=j*.55,lit=True)
        part('spire',dark,x,h+2.8,0,4.6,6,4.6)
        part('drum',rim,x,h+6.3,0,.12,2,.12)
        box(wood,x+.94,h+6.58,0,1.85,.76,.1,.08)

    def pagoda(x,levels):
        for i in range(levels):
            w,y = 11-i*1.8, 2+i*3.9
            box(dark,x,y-1,0,w,6,w*.64)
            for j in range(-4,5):
                box(light,x+j*w*.10,y+.5,w*.32,.068*w,1.54,.1,lit=True)
                box(wood,x+(j+.5)*w*.10,y,w*.33,.17,3.8,.24)
            box(wood,x,y+.42,w*.34,w,.11,.22)
            for dy,color in ((0,dark),(.25,rim)):
                part('roof',color,x,y+3+dy,0,w+4,2.4,w*.8+3)
            for sign in (-1,1):
                box(dark,x+sign*(w/2+1.2),y+2.15,0,2,.52,w*.8+3,sign*.42)
                box(rim,x+sign*(w/2+1.2),y+2.46,0,2,.18,w*.8+3,sign*.42)
        part('spire',dark,x,levels*3.9+3.8,0,.75,5,.75)

    def furnace(x,h,w):
        part('stack',stone,x,h/2-1,0,w,h+2,w)
        for dy in (.18,.74,.94,1):
            part('drum',dark,x,h*dy,0,w*(1.25-.38*dy),.55,w*(1.25-.38*dy))
        for i in range(8):
            a=i*pi/4
            box(light,x+sin(a)*w*.41,h*.84,cos(a)*w*.41,.36,h*.14,.26,turn=a,lit=True)
        for i in range(7):
            part('spire',light,x+rng.uniform(-.24,.24)*w,h+.4,rng.uniform(-.2,.2)*w,
                 w*.23,rng.uniform(2,6),w*.23,rng.uniform(-.25,.25),lit=True)

    def torii(x,y,s):
        for sign in (-1,1):
            u=x+sign*4*s
            part('drum',wood,u,y+4*s,0,.85*s,9*s,.85*s,sign*.055)
            part('drum',dark,u+sign*.18*s,y+s,0,1.1*s,2*s,1.1*s)
            lamp(u-sign*s,y+5*s,0,s)
        for level,w,h,c in ((6.4,11,.48,wood),(8,12,.54,wood),(8.54,12,.6,dark)):
            box(c,x,y+level*s,0,w*s,h*s,s)
        for sign in (-1,1):
            box(dark,x+sign*6.73*s,y+8.8*s,0,1.96*s,.62*s,s,sign*.32)
        box(rim,x,y+7.25*s,.6*s,1.18*s,1.98*s,.25*s)
        box(dark,x,y+7.25*s,.76*s,.96*s,1.74*s,.18*s)
        for j in range(-8,9):
            box(rim,x+j*.44*s,y+(5.36+j*j*.012)*s,.58*s,.49*s,.09*s,.1*s,j*.054)
            if j%2==0:
                box(0xfff1ca,x+j*.44*s,y+(4.97+j*j*.012)*s,.58*s,.22*s,.72*s,.06*s,.23)

    # Keep tall silhouettes outside the chase camera's orbit.
    for sector in range(12):
        yaw = sector*pi/6
        x0,z0 = -(edge+9)*sin(yaw), -(edge+9)*cos(yaw)
        for i in range(6):
            h=rng.uniform(10,32)
            x,z=rng.uniform(-14,14),-rng.uniform(10,17)
            part('rock',dark,x,-3,z,21,h*1.65,17,rng.uniform(-.36,.36))
            if index==1:
                part('spire',rim,x,h*.56,z,10,h*.39,10)
        if index==0:
            for i in (-1,0,1):
                arch(i*6,7 if sector%3==0 else 4,0,2.98)
            bastion(9, rng.uniform(7,14))
            if sector%3==0:
                bastion(-9,13)
                for sign in (-1,1):
                    box(wood,sign*6,5,1,2,7,.15)
                    box(rim,sign*6,6,1.12,1,1,.13,pi/4)
        elif index==1:
            if sector%3==0:
                pagoda(0,4)
            for i in range(12):
                x=rng.uniform(-11,11)
                if sector%3==0 and abs(x)<7:
                    continue
                h=rng.uniform(5,14)
                part('drum',dark,x,h*.4,0,.54,h,.54)
                for j in range(3):
                    w=h*(.47-j*.09)
                    for dy,c in ((0,0x244352),(.78,rim)):
                        part('spire',c,x,h*(.44+j*.2)+dy,0,w,h*.46,w)
        elif index==2:
            furnace(9,rng.uniform(9,19),6)
            box(dark,0,2,0,19,7,3)
            for i in range(-4,5):
                box(light,i*1.9,3,1.52,1.15,4,.2,lit=True)
            if sector%3==0:
                for r in (5.6,4.7,3.9):
                    part('wheel',light if r==4.7 else rim,0,10,1,2*r,2*r,2*r,lit=r==4.7)
                for i in range(20):
                    a=i*pi/10
                    box(dark,5.95*cos(a),10+5.95*sin(a),1,1.42,.82,1.25,a)
                    if i%4==0:
                        box(rim,2*cos(a),10+2*sin(a),1,4,.54,.74,a)
                part('gem',light,0,10,1.6,2,4,2,lit=True)
            else:
                furnace(0,rng.uniform(7,12),5)
        else:
            if sector%3==0:
                torii(0,0,1.88)
                for side in (-1,1):
                    for k in range(4):
                        x=side*(3+k*2.3)
                        box(wood,x,1.8,0,.22,3.6,.22)
                        lamp(x,3.8,0,1.35)
            for i in range(9):
                x=rng.uniform(-12,12)
                if sector%3==0:
                    continue
                z=rng.uniform(-6,2)
                h=rng.uniform(8,19)
                part('stack',dark,x,h*.44,z,1.6,h,1.6)
                for sign in (-1,1):
                    box(dark,x+sign*1.8,h*.78,z,.58,6,.63,-sign*.76)
                    for j in range(3):
                        part('rock',rng.choice((0x164942,0x38816a,0x557f53)),x+sign*(2+j),h-j,z+j,7,4,7)

    for i in range(48):
        yaw=i*pi/24
        x0,z0=-(edge+.9)*sin(yaw),-(edge+.9)*cos(yaw)
        box(stone,0,-.35,0,4.15,1,1)
        if i%3==0:
            box(dark,0,.54,0,.65,1.1,.65)
            lamp(0,1.48,0,.98)
        if index in (1,3):
            box(wood,0,.64,0,4.13,.15,.22)
            box(wood,0,.34,0,4.13,.1,.19)
            box(wood,1.9,.44,0,.22,.9,.22)

    yaw=0
    for x0,z0,w,d,h in LAYOUTS[index]['steps']:
        box(dark,0,h*.42,0,w,h*.84,d)
        box(rim,0,h-.15,0,w,.06,d)
        for j in range(8):
            box(stone,(j-3.5)*w/8,h-.06,0,w/8-.012,.12,d)
    for x0,z0,w,d,h in LAYOUTS[index]['cover']:
        yaw=0
        box(dark,0,h*.5,0,w*.91,h*.98,d*.91)
        for y in (.09,h-.09):
            box(rim if index==1 else stone,0,y,0,w,.18,d)
        for j in range(4):
            yaw=j*pi/2
            a,b=(w,d) if j%2==0 else (d,w)
            if index==0:
                for k in range(5):
                    for i in (-1,1):
                        box(stone if (k+j)%3 else 0x71615b,i*a*.23,h*(.18+.16*k),b*.462,a*.45,h*.15,.06)
                box(wood,0,h*.61,b*.48,a*.42,h*.65,.04)
                box(rim,0,h*.67,b*.495,.32,.32,.03,pi/4)
            elif index==1:
                box(stone,0,h*.5,b*.46,a*.91,h*.78,.07)
                box(light,0,h*.61,b*.48,a*.47,h*.37,.05,lit=True)
                for i in range(-2,3):
                    box(dark,i*a*.093,h*.61,b*.49,.045,h*.41,.04)
                for y in (.41,.79):
                    box(wood,0,h*y,b*.48,a*.83,.12,.08)
            elif index==2:
                box(light,0,h*.5,b*.46,a*.64,h*.57,.08,lit=True)
                for i in range(-3,4):
                    box(dark,i*a*.096,h*.5,b*.48,.12,h*.61,.1)
                for y in (.18,.82):
                    box(rim,0,h*y,b*.47,a*.96,.22,.15)
                    for i in (-1,1):
                        part('gem',dark,i*a*.38,h*y,b*.499,.18,.18,.1)
            else:
                for i in (-1,1):
                    box(wood,i*a*.37,h*.5,b*.47,.15,h*.91,.08)
                box(rim,0,h*.5,b*.48,.64,.64,.06,pi/4)
                part('gem',light,0,h*.5,b*.5,.48,.86,.14,lit=True)
                for y in (.22,.8):
                    box(wood,0,h*y,b*.48,a*.92,.14,.07)
    return json.dumps(batches, separators=(',',':'))
