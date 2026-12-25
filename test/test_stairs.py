import unittest
from types import SimpleNamespace as Obj
from enemies import step_enemy
from physics import Terrain

def point(x,y,z):
    return Obj(x=x,y=y,z=z)

class Stairs(unittest.TestCase):
    def test_paths(self):
        for stage in (7,8):
            terrain=Terrain()
            def box(x,z,w,d,h):
                terrain.add(Obj(min=point(x-w/2,0,z-d/2),max=point(x+w/2,h,z+d/2)),True)
            if stage==7:
                box(16,-4,8,12,3.2)
                for i in range(16):
                    box(4.25+i*.5,-4,.51,6,.2*(i+1))
                high=(16,-4,3.2)
                low=(16,6,0)
            else:
                box(0,0,11,11,2.1)
                for s in (-1,1):
                    box(17*s,0,7,9,2.1)
                    box(0,17*s,9,7,2.1)
                    box(9.5*s,0,8,3.6,2.1)
                    box(0,9.5*s,3.6,8,2.1)
                    for i in range(10):
                        d=5.75+i*.5
                        box(d*s,3.6,.5,3.2,.21*(10-i))
                        box(-3.6,d*s,3.2,.5,.21*(10-i))
                high=(0,0,2.1)
                low=(8,-7,0)
            for kind in ('blade','brute','shooter','oracle'):
                for (x,z,y),(u,v,h) in [(low,high),(high,low)]:
                    with self.subTest(stage=stage,kind=kind,start=y):
                        p=point(x,y+1,z)
                        foe=Obj(id=kind,body=Obj(position=p),hp=100,side=1,sequence=0,slow=0,windup=0,attack=0,collisionBase=y)
                        for i in range(1300):
                            before=foe.collisionBase
                            action=step_enemy(foe,point(u,h+1.65,v),[foe],terrain,i*.03,.03,False,0)[0]
                            self.assertLessEqual(abs(foe.collisionBase-before),.495)
                            if abs(foe.collisionBase-h)<.01:
                                break
                            self.assertFalse(action)
                        self.assertAlmostEqual(foe.collisionBase,h,msg=str(p))

