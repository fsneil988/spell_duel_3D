"""Sculpted enemy parts in local joint coordinates. +Z faces the player."""

import json
from math import cos, pi, sin

INK, GOLD, BONE = 0x121323, 0xf5b656, 0xffedc9
LIGHT, HOT = 'light', 'hot'
SIDES = (-1, 1)
ZERO = (0, 0, 0)


class Bone:
    def __init__(self, rig, name, at=ZERO, parent='torso'):
        self.parts = []
        rig.append((name, parent, at, self.parts))

    def shape(self, kind, color, at, dimensions, turn=ZERO):
        self.parts.append((kind, color, at, turn, dimensions))

    def plate(self, color, at, outline, depth=.035, turn=ZERO, bevel=.006, side=1):
        self.shape('plate', color, at, ([(x*side, y) for x, y in outline], depth, bevel), turn)

    def hull(self, color, at, sections, sides=12, turn=ZERO):
        self.shape('loft', color, at, (sections, sides), turn)

    def ring(self, color, at, radius, thickness, turn=ZERO, arc=2*pi):
        self.shape('ring', color, at, (radius, thickness, arc), turn)

    def jewel(self, color, at, width, height, depth, angle=0):
        self.shape('gem', color, at, (width, height, depth), (0, 0, angle))

    def oval(self, color, at, radii, turn=ZERO):
        self.shape('oval', color, at, radii, turn)

    def rod(self, color, start, end, radius, tip=None, sides=8):
        self.shape('rod', color, start, (end, radius, radius if tip is None else tip, sides))

    def chain(self, color, points, sides=8):
        for a, b in zip(points, points[1:]):
            self.rod(color, a[:3], b[:3], a[3], b[3], sides)

    def cape(self, color, width, length, trail):
        self.shape('cloth', color, ZERO, (width, length, trail))


def mask_eyes(head, x, y, z, size, tilt=.26):
    for s in SIDES:
        head.oval(LIGHT, (s*x, y, z), (size, size*.29, .018), (0, s*.32, s*tilt))


def gauntlet(arm, at, side, metal, trim):
    x,y,z=at
    arm.oval(INK,at,(.093,.095,.084))
    for i in range(4):
        a=y+.051-i*.033
        arm.rod(metal,(x-side*.046,a,z+.067),(x+side*.046,a,z+.069),.019)
    arm.oval(trim,(x-side*.063,y+.014,z+.059),(.022,.052,.028),(0,0,side*.31))


def leg_ornaments(width, length, metal, trim):
    # The knee shield sits in front of the shin, with a separate raised ridge.
    shin=Bone([], 'shin')
    front=width*.7+.036
    h=min(width*(1.2+length),length*.36)
    shin.jewel(metal,(0,-length*.08,front),width*.52,h*.84,.026)
    shin.jewel(trim,(0,-length*.038,front+.021),width*.16,h*.42,.014)
    for s in SIDES:
        shin.rod(trim,(s*.42*width,-.047,front),(0,-.103,front+.016),.009)
    shoe=Bone([], 'shoe')
    shoe.hull(trim,(0,0,width*.82),[(-.023,width*.78,width*1.43),
                                    (-.006,width*.754,width*1.417)],10)
    return {'knee':shin.parts, 'ankle':shoe.parts}


def blade(rig, body):
    """Lacquered lamellar cuirass, crescent kabuto and a single edged sabre."""
    red, vermilion, brass = 0x952036, 0xe64334, 0xf7ad54
    body.hull(INK, ZERO, [(-.25,.25,.18),(-.04,.21,.16),(.26,.34,.21),(.41,.30,.16)])
    body.hull(red, ZERO, [(.08,.25,.20),(.22,.33,.24),(.36,.36,.21),(.41,.21,.17)])
    for row in range(4):
        y=.12-row*.068
        body.plate(red if row<3 else INK, (0,y,.197), [(-.24,.042),(0,.004),(.24,.042),(.215,-.016),(0,-.065),(-.215,-.016)],.052)
        for s in SIDES:
            body.rod(brass,(0,y-.058,.233),(s*.21,y-.014,.233),.008)
    body.jewel(brass,(0,.244,.252),.1,.125,.042)
    body.jewel(LIGHT,(0,.244,.285),.043,.067,.022)
    body.ring(brass,(0,-.09,0),.225,.021,(pi/2,0,0))
    Bone(rig,'mantle',(0,.37,-.214)).cape(0x641630,.27,.9,-.22)
    head=Bone(rig,'helm',(0,.57,.018))
    head.hull(INK,ZERO,[(-.17,.115,.13,.04),(-.076,.18,.18,.02),(.115,.185,.18),(.18,.11,.12)])
    head.hull(red,ZERO,[(.046,.273,.247),(.084,.224,.206),(.168,.17,.168),(.215,.072,.085),(.22,.02,.022)])
    head.hull(brass,ZERO,[(.04,.276,.25),(.057,.272,.248)])
    head.plate(vermilion,(0,-.093,.199),[(-.146,.043),(-.06,.03),(0,.06),(.06,.03),(.146,.043),(.099,-.054),(0,-.09),(-.099,-.054)],.032)
    mask_eyes(head,.078,-.006,.196,.058)
    for s in SIDES:
        head.chain(brass,[(s*.012,.075,.247,.038),(s*.137,.108,.249,.044),(s*.238,.18,.205,.032),(s*.326,.31,.13,.002)])
        head.rod(BONE,(s*.089,-.114,.221),(s*.105,-.041,.235),.02,.002)
        for i in range(3):
            head.plate(red,(s*(.185+i*.015),-.015-i*.053,.036),
                       [(-.028,.075),(.033,.047),(.071,-.041),(-.024,-.021)],.245,side=s)
        for i in range(3):
            body.plate(red,(s*.143,-.175-i*.076,.175+i*.018),
                       [(-.111,.052),(.11,.052),(.135,-.037),(-.112,-.049)],.043,(0,s*.29,-s*.14),side=s)
            for j in range(3):
                body.oval(brass,(s*(.085+j*.061),-.17-i*.076,.216+i*.018-(j-1)*.018),(.01,.013,.009))
        for row in range(3):
            body.rod(INK,(s*.08,.18+row*.046,.246),(s*.249,.242+row*.046,.159),.009)
        head.rod(brass,(s*.012,.206,.063),(s*.158,.074,.17),.011)
        arm=Bone(rig,'arm'+str(s),(s*.342,.305,0))
        arm.chain(INK,[(0,0,0,.094),(s*.087,-.24,0,.08),(s*.10,-.43,.17,.067)])
        for i in range(4):
            y=.067-i*.067
            arm.plate(red if i%2 else vermilion,(s*i*.019,y,0),
                      [(-.07,.057),(.104,.09),(.163,.067),(.206,-.018),(.014,-.037)],.29,side=s)
            arm.rod(brass,(s*.015,y-.037,.153),(s*.204,y-.018,.153),.009)
            for x in (.049,.133):
                arm.oval(INK,(s*x,y+.012,.153),(.012,.021,.009))
        arm.rod(red,(s*.09,-.26,.026),(s*.10,-.412,.155),.115,.085)
        gauntlet(arm,(s*.10,-.448,.18),s,red,brass)
    head.jewel(LIGHT,(0,.09,.272),.029,.066,.022)
    sword=Bone(rig,'katana',( .10,-.448,.18),'arm1')
    sword.rod(INK,(0,-.208,0),(0,.143,0),.033)
    for i in range(6):
        sword.rod(brass,(0,-.19+i*.054,0),(0,-.175+i*.054,0),.036)
    sword.oval(brass,(0,.133,0),(.128,.022,.098))
    sword.plate(0xffbf9f,ZERO,[(-.042,.145),(-.035,.63),(-.002,.956),(.054,1.12),(.082,.926),(.051,.57),(.042,.145)],.032)
    sword.plate(LIGHT,(0,0,.022),[(-.04,.145),(-.032,.63),(0,.956),(.052,1.11),(.013,.915),(-.014,.62),(-.019,.145)],.008,bevel=.002)
    return (.158,.128,.77,red,brass),(.0,.25,.313),0xff4838,0xffceb3


def shooter(rig, body):
    """Owl mask, swept feather mantle and a tensioned recurved crossbow."""
    teal, blue, silver = 0x138d96, 0x173552, 0xa7deef
    body.hull(blue,ZERO,[(-.3,.298,.209),(-.058,.178,.138),(.21,.246,.175),(.35,.23,.165)])
    body.hull(teal,ZERO,[(.24,.26,.197),(.34,.343,.23),(.431,.265,.21)])
    body.hull(INK,ZERO,[(-.13,.227,.173),(-.036,.204,.163)])
    head=Bone(rig,'owl',(0,.551,.038))
    head.hull(blue,ZERO,[(-.171,.18,.167),(-.076,.229,.225),(.099,.21,.21,-.033),(.202,.158,.138,-.1),(.26,.031,.037,-.22)])
    head.jewel(GOLD,(0,-.054,.238),.055,.125,.081)
    for s in SIDES:
        head.plate(teal,(0,0,.16),[(.012,.061),(.134,.109),(.286,.21),(.214,.011),(.122,-.128),(.025,-.094)],.065,side=s)
        head.oval(INK,(s*.093,.01,.205),(.091,.089,.033))
        head.ring(silver,(s*.093,.01,.232),.072,.012)
        head.oval(LIGHT,(s*.094,.01,.243),(.032,.049,.013))
        head.plate(silver,(0,0,.258),[(0,.035),(.135,.091),(.234,.155),(.167,.073),(.029,.008)],.015,side=s)
        wing=Bone(rig,'feathers'+str(s),(s*.197,.33,-.077))
        for i in range(5):
            x=s*(.04+i*.06)
            wing.plate([blue,teal,0x225788][i%3],(x,.06-i*.029,-.15+i*.052),
                       [(-.068,0),(.02,.028),(.11,-.133),(.13,-.86+i*.106),(.004,-.64+i*.085),(-.082,-.277)],
                       .056,(-.47,0,s*.17),side=s)
            wing.rod(silver,(x,-.01-i*.029,-.08+i*.052),(x+s*.089,-.18-i*.029,.018+i*.052),.017,.004)
        for row in range(3):
            body.rod(silver,(s*.035,.25+row*.042,.201),(s*.227,.299+row*.042,.146),.012)
        body.chain(blue,[(s*.225,.255,.016,.091),(s*.337,.018,.119,.079),(s*.164,.112,.43,.07)])
        body.rod(teal,(s*.303,.037,.174),(s*.194,.094,.367),.098,.064)
        body.oval(INK,(s*.155,.106,.414),(.082,.071,.069))
        body.plate(teal,(s*.082,-.13,.145),[(0,0),(.121,-.021),(.189,-.23),(.031,-.457)],.032,(0,0,s*.13),side=s)
    body.jewel(GOLD,(0,.31,.227),.05,.079,.031)
    bow=Bone(rig,'crossbow',(0,.106,.436))
    bow.rod(blue,(0,0,-.273),(0,0,.28),.077,.057)
    bow.ring(GOLD,(0,.10,.188),.058,.012)
    bow.ring(LIGHT,(0,0,.284),.043,.009)
    for s in SIDES:
        bow.plate(silver,ZERO,[(0,-.022),(.221,-.155),(.36,-.158),(.552,.018),(.611,-.023),(.562,.108),(.33,-.054),(.1,.052)],.065,(pi/2,0,0),side=s)
        bow.rod(teal,(s*.015,.045,-.016),(s*.27,.045,.11),.032,.051)
        bow.jewel(GOLD,(s*.35,.042,.101),.044,.044,.076)
        bow.rod(LIGHT,(s*.546,.053,-.061),(0,.053,-.245),.006)
    bow.rod(LIGHT,(0,.064,-.241),(0,.064,.324),.012)
    bow.rod(HOT,(0,.064,.261),(0,.064,.399),.042,.001,4)
    return (.14,.108,.91,blue,silver),(0,.32,.25),0x42edff,0xe2ffff


def brute(rig, body):
    """Bellows chest surrounded by basalt scales and piston fists."""
    rock, rust, bronze = 0x383041, 0x883c29, 0xcb7a34
    body.hull(rock,ZERO,[(-.32,.31,.22),(-.15,.414,.347),(.211,.552,.396),(.441,.528,.346),(.56,.37,.257)],9)
    body.hull(bronze,ZERO,[(-.192,.412,.345),(-.148,.429,.36)],10)
    core=Bone(rig,'furnace',(0,.102,.384))
    core.oval(INK,ZERO,(.263,.263,.085))
    core.ring(bronze,(0,0,.057),.247,.034)
    core.ring(LIGHT,(0,0,.082),.177,.021)
    core.oval(HOT,(0,0,.08),(.121,.121,.042))
    for i in range(9):
        a=2*pi*i/9
        core.jewel(rust,(sin(a)*.224,cos(a)*.224,.099),.064,.092,.03,-a+.34)
    head=Bone(rig,'bull',(0,.493,.186))
    head.hull(rust,ZERO,[(-.164,.178,.153,.08),(-.036,.241,.202,.053),(.145,.25,.212),(.214,.163,.145)],8)
    head.plate(INK,(0,.009,.244),[(-.24,.089),(0,.028),(.24,.089),(.15,-.067),(0,-.106),(-.15,-.067)],.045)
    mask_eyes(head,.107,.001,.272,.081)
    head.oval(rock,(0,-.097,.295),(.159,.08,.095))
    head.ring(bronze,(0,-.15,.369),.058,.012)
    for s in SIDES:
        head.chain(BONE,[(s*.177,.074,.014,.089),(s*.317,.081,.024,.069),(s*.391,.177,.045,.046),(s*.4,.319,.098,.003)])
        head.oval(INK,(s*.073,-.09,.378),(.033,.023,.014))
        for row in range(3):
            body.plate(rust if row==0 else rock,(s*.255,.312-row*.136,.233),
                       [(0,.087),(.181,.123),(.253,.012),(.163,-.089),(.029,-.07)],.185,(0,s*.46,0),.022,s)
            body.rod(LIGHT,(s*.261,.258-row*.136,.344),(s*.429,.295-row*.136,.261),.011)
        arm=Bone(rig,'hammer'+str(s),(s*.489,.352,0))
        arm.hull(rock,(s*.059,0,0),[(-.25,.132,.171),(-.07,.294,.305),(.119,.304,.294),(.236,.198,.19)],7)
        arm.hull(rust,(s*.059,0,0),[(.046,.322,.325),(.107,.304,.324),(.21,.239,.251),(.256,.113,.17)],8)
        arm.rod(bronze,(s*.059,.044,0),(s*.059,.079,0),.334,sides=8)
        for j in range(3):
            arm.jewel(bronze,(s*.059+(j-1)*.146,-.007,.291-abs(j-1)*.05),.029,.046,.03)
        for i in range(3):
            arm.rod(bronze,(s*(.029+i*.069),.169,-.174+i*.133),
                    (s*(.067+i*.096),.423-i*.054,-.224+i*.125),.081,.003,6)
        arm.rod(INK,(s*.094,-.156,.026),(s*.13,-.503,.113),.157)
        for d in SIDES:
            arm.rod(bronze,(s*.14,-.1,d*.123),(s*.164,-.435,.1+d*.123),.046)
        fist=(s*.135,-.518,.14)
        arm.hull(rock,fist,[(-.294,.188,.218),(-.21,.242,.25),(.095,.234,.25),(.19,.187,.204)],8)
        for y,c in ((-.36,bronze),(-.408,LIGHT),(-.448,rust),(-.686,bronze)):
            arm.rod(c,(s*.135,y,.14),(s*.135,y+.034,.14),.257,sides=10)
        for i in range(3):
            arm.hull(rust,(s*.135+(i-1)*.12,-.57,.346),[(-.13,.049,.034),(-.056,.067,.091),(.082,.058,.068)],6)
        arm.rod(HOT,(s*.135,-.80,.14),(s*.135,-.819,.14),.142)
    return (.237,.206,.768,rock,bronze),(0,.102,.54),0xff770b,0xffed83


def oracle(rig, body):
    """A veiled figure suspended inside a rotating celestial instrument."""
    white, silk, iris = 0xf4eee8, 0x372058, 0x9352bb
    body.hull(white,ZERO,[(-.32,.244,.164),(-.043,.137,.11),(.189,.22,.159),(.317,.26,.123),(.38,.1,.113)],18)
    body.hull(GOLD,ZERO,[(-.098,.17,.141),(-.048,.151,.121),(.016,.18,.136)])
    body.jewel(iris,(0,.168,.15),.104,.218,.066)
    body.jewel(HOT,(0,.168,.207),.04,.094,.026)
    veil=Bone(rig,'veil',(0,.545,0))
    veil.oval(silk,ZERO,(.154,.214,.154))
    veil.hull(white,ZERO,[(-.118,.095,.068,.106),(.066,.153,.093,.09),(.162,.12,.09,.054),(.22,.04,.07)])
    veil.jewel(GOLD,(0,.088,.185),.057,.158,.032)
    veil.jewel(LIGHT,(0,.072,.21),.023,.081,.022)
    skirt=Bone(rig,'petals',(0,-.08,0))
    skirt.hull(silk,ZERO,[(-.906,.104,.10),(-.633,.264,.264),(-.471,.315,.315),(-.07,.165,.165),(.032,.15,.15)],18)
    skirt.jewel(LIGHT,(0,-.911,0),.08,.147,.08)
    for i in range(10):
        a=i*pi/5
        length=.66 if i%2 else .873
        skirt.plate(iris if i%2 else white,(sin(a)*.182,0,cos(a)*.182),
                    [(-.053,0),(.053,0),(.117,-.389),(.088,-.533),(0,-length),(-.088,-.533),(-.117,-.389)],
                    .039,(-.283,a,0))
        skirt.rod(GOLD,(sin(a)*.186,-.018,cos(a)*.186),(sin(a)*.324,-.453,cos(a)*.324),.009)
        skirt.jewel(iris if i%2 else GOLD,(sin(a)*.313,-.576,cos(a)*.313),.048,.153,.05)
        skirt.jewel(GOLD,(sin(a)*.35,-.58,cos(a)*.35),.044,.117,.044)
        skirt.jewel(LIGHT,(sin(a)*.367,-.58,cos(a)*.367),.021,.071,.022)
        skirt.rod(GOLD,(sin(a)*.22,-.096,cos(a)*.22),(sin(a)*.35,-.501,cos(a)*.35),.011)
    halo=Bone(rig,'astrolabe',(0,.526,-.212))
    halo.ring(GOLD,ZERO,.435,.022)
    halo.ring(LIGHT,ZERO,.484,.009)
    halo.ring(GOLD,ZERO,.342,.011)
    for i in range(12):
        a=pi*i/6
        halo.jewel(GOLD,(.433*sin(a),.433*cos(a),.001),.049,.152 if i%3==0 else .081,.032,-a)
        halo.jewel(HOT,(.433*sin(a),.433*cos(a),.036),.024,.041,.018,-a)
    for s in SIDES:
        veil.plate(GOLD,(0,0,.192),[(.014,.024),(.135,.092),(.083,.021),(.023,-.015)],.018,side=s)
        veil.rod(INK,(s*.035,-.01,.204),(s*.106,.018,.188),.008)
        veil.rod(GOLD,(s*.153,.039,.036),(s*.181,-.239,.045),.008)
        veil.jewel(LIGHT,(s*.183,-.266,.045),.025,.069,.028)
        veil.plate(GOLD,(s*.117,.046,.03),[(0,0),(.072,.051),(.124,.284),(.031,.175)],.051,side=s)
        arm=Bone(rig,'sleeve'+str(s),(s*.197,.296,0))
        arm.hull(iris,(s*.098,-.194,.031),[(-.436,.028,.047,-.078),(-.182,.139,.164),(.041,.108,.121),(.236,.067,.078)],10,(.17,0,s*.381))
        arm.rod(white,(s*.134,-.264,.093),(s*.244,-.117,.266),.077,.04)
        arm.oval(GOLD,(s*.243,-.119,.259),(.069,.041,.075))
        arm.plate(white,(0,0,.096),[(-.106,.002),(.032,.023),(.236,.145),(.19,-.024),(.088,-.136)],.061,side=s)
        arm.rod(GOLD,(s*.184,-.328,.149),(s*.125,-.154,.153),.016,.008)
        arm.rod(GOLD,(s*.232,-.142,.244),(s*.246,-.123,.264),.069)
        for j in range(3):
            arm.rod(white,(s*(.215+j*.029),-.111,.263),(s*(.24+j*.032),-.061,.28),.014,.008)
        arm.jewel(GOLD,(s*.094,.002,.139),.025,.068,.024)
        orb=Bone(rig,'star'+str(s),(s*.244,.032,.271),'sleeve'+str(s))
        orb.ring(GOLD,ZERO,.127,.011)
        orb.ring(LIGHT,ZERO,.098,.006,(0,1.12,0))
        orb.jewel(HOT,ZERO,.051,.085,.051)
    return None,(0,.17,.253),0xc073ff,0xffefff


def warden(rig, body):
    """Winged sovereign with a fluted cuirass, crown and split moon glaive."""
    steel, plum, gold = 0x30243f, 0x791b49, 0xe5ae76
    body.hull(steel,ZERO,[(-.29,.281,.186),(-.062,.229,.173),(.24,.393,.231),(.424,.389,.19),(.511,.156,.126)],12)
    body.hull(plum,ZERO,[(-.19,.289,.201),(-.123,.265,.204),(-.082,.236,.19)])
    body.jewel(gold,(0,.221,.248),.134,.249,.065)
    body.jewel(INK,(0,.221,.299),.098,.183,.042)
    body.jewel(LIGHT,(0,.221,.33),.067,.142,.039)
    body.jewel(HOT,(0,.221,.365),.019,.098,.015)
    Bone(rig,'mantle',(0,.384,-.218)).cape(plum,.404,1.143,-.381)
    head=Bone(rig,'crown',(0,.632,.019))
    head.hull(INK,ZERO,[(-.186,.073,.09,.073),(-.084,.168,.141,.036),(.131,.179,.16),(.213,.094,.097)],10)
    head.jewel(gold,(0,.098,.174),.051,.246,.05)
    head.jewel(LIGHT,(0,.157,.219),.023,.119,.024)
    mask_eyes(head,.079,-.01,.158,.058)
    eclipse=Bone(rig,'eclipse',(0,.531,-.299))
    eclipse.ring(LIGHT,ZERO,.488,.011)
    for s in SIDES:
        eclipse.ring(gold,ZERO,.525,.018,(0,0,pi/2+.12 if s<0 else -pi/2+.12),pi-.24)
        for i in range(3):
            y=.313-i*.114
            body.plate(gold,(0,y,.227),[(.048,-.085),(.249,.032),(.337,.123),(.226,.087),(.109,.042)],.037,(0,s*.207,0),side=s)
        body.plate(steel,(s*.15,-.104,.052),[(.008,0),(.163,.08),(.319,-.203),(.27,-.493),(.053,-.26)],.183,side=s)
        body.plate(plum,(s*.039,-.167,.212),[(0,0),(.099,.019),(.133,-.421),(.051,-.574)],.027,(0,0,s*.13),side=s)
        head.plate(steel,(0,0,.147),[(.013,.036),(.165,.124),(.228,.31),(.226,-.039),(.12,-.173),(.071,-.081),(.153,.036)],.084,side=s)
        head.chain(gold,[(s*.129,.106,.087,.058),(s*.201,.173,.01,.061),(s*.246,.268,-.042,.038),(s*.205,.422,-.037,.001)])
        for row in range(3):
            body.rod(gold,(s*.25,-.23-row*.069,.17),(s*.406,-.151-row*.069,.168),.012)
        body.rod(gold,(s*.139,-.247,.234),(s*.162,-.594,.23),.01,.003)
        head.jewel(gold,(s*.144,.07,.206),.025,.082,.019,-s*.72)
        wing=Bone(rig,'wing'+str(s),(s*.264,.273,-.231))
        for i in range(4):
            x=.676-i*.046
            y=.838-i*.284
            wing.plate(steel,(0,0,-.038*i),[(0,.006),(.343,y*.57+.042),(x,y),(.51,y*.81-.178),(.331,y*.46-.186),(.102,-.136)],.074,side=s)
            wing.plate(plum,(0,0,.044-i*.038),[(.184,y*.18),(.437,y*.6),(x-.029,y-.046),(.475,y*.719-.14)],.014,side=s)
            wing.rod(LIGHT,(s*.35,y*.51-.032,.068-i*.038),(s*(x-.022),y-.039,.068-i*.038),.011,.001)
        arm=Bone(rig,'arm'+str(s),(s*.396,.311,0))
        arm.chain(INK,[(0,.015,0,.128),(s*.098,-.287,0,.093),(s*.163,-.49,.207,.078)])
        arm.rod(steel,(s*.088,-.249,-.02),(s*.162,-.463,.182),.135,.083)
        gauntlet(arm,(s*.161,-.493,.211),s,steel,gold)
        for i in range(3):
            arm.plate(steel,(s*.038,.1-i*.086,.043),
                      [(-.131,.019),(.058,.124),(.244,.025),(.246,-.093),(.041,-.039)],.284,side=s)
            arm.rod(gold,(s*.078,.214-i*.086,.188),(s*.287,.125-i*.086,.188),.019,.009)
        arm.jewel(LIGHT,(s*.092,.036,.211),.042,.095,.021)
    guard=Bone(rig,'sigil',(-.148,-.408,.26),'arm-1')
    guard.ring(gold,ZERO,.169,.021)
    guard.jewel(steel,ZERO,.198,.311,.066)
    guard.jewel(LIGHT,(0,0,.079),.054,.138,.031)
    spear=Bone(rig,'glaive',(.161,-.493,.211),'arm1')
    spear.rod(gold,(0,-.641,0),(0,.915,0),.03)
    spear.rod(INK,(0,-.411,0),(0,.491,0),.035)
    spear.jewel(LIGHT,(0,-.623,0),.056,.104,.05)
    spear.ring(gold,(0,.767,0),.167,.023)
    spear.jewel(HOT,(0,.767,0),.059,.142,.062)
    for s in SIDES:
        spear.plate(gold,(0,0,0),[(.012,.472),(.209,.687),(.259,1.031),(.036,1.369),(.142,1.011),(.112,.876),(.119,.723)],.049,side=s)
        spear.plate(LIGHT,(0,0,.032),[(.19,.743),(.232,1.009),(.062,1.312),(.173,1.002)],.012,side=s)
    return (.182,.156,.846,steel,gold),(0,.217,.412),0xff2679,0xffefdc


def reaper(rig, body):
    """Winged sallet, chased bronze harness and torn twin pennants."""
    bronze, antique, rim = 0x96633b, 0x584338, 0xe2ba77
    iron, silver, edge = 0x403c39, 0x9b9da3, 0xf4eddf
    crimson, wine = 0xac3522, 0x541819
    body.hull(iron,ZERO,[(-.24,.19,.136),(-.06,.155,.127),(.26,.23,.15),(.41,.18,.123)],20)
    body.hull(bronze,ZERO,[(.007,.16,.13),(.096,.194,.164),(.25,.254,.191),(.343,.254,.16),(.41,.151,.121)],24)
    for i in range(4):
        y=-.153+i*.055
        w=.212-.013*i
        body.hull(antique if i<3 else iron,ZERO,[(y,w,.157),(y+.053,w-.01,.145)],20)
        body.hull(rim,ZERO,[(y,w+.002,.16),(y+.009,w,.159)],20)
    for s in SIDES:
        body.plate(antique,(s*.119,-.138,.135),[(-.084,.003),(.079,.008),(.117,-.155),
                   (.035,-.209),(-.07,-.157)],.027,(0,s*.35,0),side=s)
        body.jewel(bronze,(s*.123,-.235,.156),.062,.088,.018)
        body.jewel(rim,(s*.123,-.235,.172),.023,.057,.009)
    body.jewel(rim,(0,.007,.166),.039,.046,.009)
    for i in range(3):
        y=.32+.04*i
        body.hull(antique,ZERO,[(y,.248-i*.052,.201-i*.033),(y+.05,.184-i*.045,.16-i*.025)],24)
        body.hull(rim,ZERO,[(y,.25-i*.052,.203-i*.033),(y+.009,.24-i*.052,.2-i*.033)],24)
    body.chain(rim,[(0,.02,.14,.005),(0,.123,.176,.011),(0,.255,.194,.009),(0,.327,.178,.004)])
    head=Bone(rig,'helm',(0,.439,0))
    head.hull(antique,ZERO,[(0,.085,.095),(.065,.104,.109),(.164,.108,.117),
                         (.213,.083,.087),(.249,.042,.046),(.28,.016,.021)],24)
    head.oval(INK,(0,.116,.083),(.08,.081,.051))
    head.ring(bronze,(0,.118,.107),.079,.01)
    head.ring(rim,(0,.118,.114),.072,.004)
    for i in range(-2,3):
        h=.065-.008*i*i
        head.rod(bronze,(i*.025,.117-h,.133),(i*.025,.117+h,.133),.005)
    for y,r in [(.023,.099),(.19,.098),(.251,.043)]:
        head.hull(rim,ZERO,[(y,r,r+.009),(y+.008,r-.003,r+.006)],24)
    head.jewel(rim,(0,.282,0),.023,.045,.026)
    for s in SIDES:
        eye=s*.036
        head.oval(LIGHT,(eye,.127,.132),(.016,.005,.004),(0,0,s*.21))
        for i in range(4):
            head.plate([silver,edge,silver,0xc6b99f][i],(s*.091,.066+i*.022,0),
                       [(0,0),(.054,.025),(.096-i*.008,.074+i*.031),
                        (.046,.057+i*.018),(.003,.039)],.013,(0,s*.35,0),.002,s)
        for i in range(3):
            head.chain(rim,[(s*(.031+i*.028),.194,.094-.016*i,.004),
                            (s*(.022+i*.018),.231,.061-.009*i,.005),(0,.278,.014,.002)])
        for i in range(3):
            y=.09+i*.042
            body.chain(rim,[(s*.014,y,.174+i*.009,.004),(s*.079,y+.046,.158+i*.007,.007),
                            (s*.146,y+.058,.131+i*.006,.004),(s*.181,y+.103,.11,.002)])
        arm=Bone(rig,'arm'+str(s),(s*.255,.304,0))
        arm.hull(iron,ZERO,[(-.566,.052,.061),(-.38,.079,.078),(-.26,.071,.077),(-.08,.093,.1),(.04,.084,.084)])
        for i in range(4):
            y=-.138+.054*i
            r=.109+.009*i
            arm.hull(bronze if i%2 else antique,ZERO,[(y,r,r),(y+.044,r-.008,r-.008),
                      (y+.104,.045,.042),(y+.108,.001,.001)],18)
            arm.hull(rim,ZERO,[(y,r+.002,r+.002),(y+.009,r,r)],18)
            for j in range(-1,2):
                arm.oval(rim,(j*.051,y+.023,r-.012*j*j),(.007,.007,.006))
        arm.oval(bronze,(0,-.271,0),(.088,.087,.094))
        arm.hull(bronze,ZERO,[(-.545,.061,.066),(-.36,.089,.088),(-.33,.077,.08)])
        for y,r in [(-.55,.072),(-.505,.07),(-.366,.093),(-.233,.086)]:
            arm.hull(rim,ZERO,[(y,r,r),(y+.012,r,r)])
        arm.jewel(rim,(0,-.414,.078),.027,.084,.014)
        gauntlet(arm,(0,-.592,0),s,antique,rim)
        cape=Bone(rig,'train'+str(s),(s*.114,.394,-.134))
        cape.cape(wine,.147,1.27,-.193)
        cape.cape(crimson,.134,1.088,-.253)
        for j in range(11):
            x=(j-5)*.027
            length=.23+.11*sin(j*13.7)
            cape.plate([wine,crimson,0x8c2418,0xbc4728][j%4],(x,-.847,-.20-.034*cos(j)),
                       [(-.017,0),(.018,.011),(.024,-.103),(.018*sin(j),-length),
                        (-.018,-.118)],.006,(.34,.1*j,.21*sin(j)),.001)
        body.oval(wine,(s*.149,.396,-.118),(.144,.055,.09),(0,0,-s*.21))
        for j in range(5):
            body.jewel(crimson,(s*(.13+.033*j),.421-.006*j,-.135),.035,.066,.034,-s*(.4+j*.23))
    sword=Bone(rig,'rapier',(0,-.59,.033),'arm-1')
    sword.rod(antique,(0,-.12,0),(0,.134,0),.021)
    sword.rod(rim,(-.104,.116,0),(.104,.116,0),.013)
    sword.plate(silver,ZERO,[(-.02,.13),(.02,.13),(.009,.971),(0,1.082),(-.011,.962)],.009,bevel=.003)
    sword.rod(edge,(0,.136,.009),(0,1.068,.006),.005,.001)
    pole=Bone(rig,'scythe',(0,-.59,.044),'arm1')
    pole.rod(0x362323,(-1.69,0,0),(.373,0,0),.023,.018)
    for x,r in [(-1.69,.042),(-1.405,.053),(-1.216,.042),(-1.022,.035),(.36,.032)]:
        pole.rod(antique,(x-.083,0,0),(x+.076,0,0),r,r*.79,12)
        for dx in [-.063,-.04,.052]:
            pole.rod(rim,(x+dx,0,0),(x+dx+.012,0,0),r+.004)
    # Elliptical cutting edge tapers into two points, with a separate polished bevel.
    def arc(t, inset=0):
        a=-1.78+3.68*t
        w=inset*sin(pi*t)**.8
        return (-1.261-(.403-w)*cos(a),-.233+(.635-w)*sin(a))
    for depth,tint,width in [(.028,edge,.084),(.033,silver,.067),(.037,iron,.016)]:
        outline=[arc(i/36) for i in range(37)]+[arc(i/36,width) for i in range(35,0,-1)]
        pole.plate(tint,ZERO,outline,depth,bevel=0)
    return (.117,.142,.866,iron,bronze),(0,.236,.208),0xffbc47,0xffeed2


def reaper_pose(stride, moving, windup, elapsed, breath):
    # Sweep the blade across the front of the breastplate, then recover.
    if elapsed<.09:
        sweep=.62+.38*elapsed/.09
        windup=1-sweep
        cut=sweep
    else:
        sweep=max(0,(windup-.8)/.2)*.62
        windup-=sweep
        cut=sweep+max(0,1-(elapsed-.09)/.32)**2
    turn=-.38*windup+.61*cut
    left=-.66+.18*stride-.56*windup-.43*cut
    right=-.29-.37*stride-.38*cut
    pose=[('torso',.025*breath+.065*moving,turn+.14*stride,0),
          ('helm',-.035,-turn*.76-.13*stride,0),
          ('arm1',left,0,.105),('arm-1',right,0,-.168),
          ('scythe',-left,.16+.17*windup+1.24*cut,-.42-.48*windup+.09*cut),
          ('rapier',2.08-right,.06,.41)]
    for s in SIDES:
        pose.append(('train'+str(s),.139+.27*moving+.04*breath+s*.12*stride,
                     -.1*s,.11*s+.061*stride))
    return stride,pose


def ronin(rig, body):
    """Open black haori, tied hair and a shoulder-carried hooked spear."""
    black, silk, lining = 0x101016, 0x25252d, 0x38373c
    skin, shade, hair = 0xb37a56, 0x845239, 0x191719
    brass, steel, ivory = 0xb28b4d, 0x879099, 0xeadabb
    body.hull(skin,ZERO,[(-.1,.148,.103),(.085,.144,.105),(.27,.215,.135),
                         (.362,.22,.112),(.407,.117,.087),(.445,.067,.068),(.516,.062,.057)],24)
    for s in SIDES:
        body.oval(skin,(s*.092,.288,.104),(.109,.065,.045),(0,0,s*.09))
        for i in range(3):
            body.oval(skin,(s*.042,.09+i*.049,.107+i*.007),(.043,.029,.013))
        body.rod(shade,(0,.34,.122),(s*.139,.353,.089),.004,.008)
        # Folded lapels leave the chest open.
        lapel=[(.064,.415,.054,.035),(.142,.349,.13,.052),(.169,.263,.122,.054),
               (.13,.176,.14,.042),(.067,.148,.148,.009)]
        for color,offset,r in [(black,0,1),(lining,.043,.19)]:
            body.chain(color,[(s*x,y,z+offset,w*r) for x,y,z,w in lapel],12)
        body.oval(black,(s*.193,.337,-.022),(.102,.093,.145),(0,0,-s*.4))
        coat=Bone(rig,'haori'+str(s),(s*.123,.373,-.095))
        coat.cape(black,.178,.731,-.127)
        coat.shape('cloth',silk,(s*.106,-.018,.026),(.102,.601,-.125),(0,-s*.52,s*.135))
        for j in range(4):
            coat.plate(black,(s*(.055*j-.02),-.556,-.115),
                       [(-.045,0),(.042,.025),(.031,-.146),(-.031,-.199+.022*j)],.009,bevel=.001)
    for s in SIDES:
        body.chain(brass,[(s*.089,.405,.092,.004),(s*.167,.348,.164,.005),
                          (s*.192,.264,.155,.005),(s*.143,.177,.177,.004)])
    body.hull(black,ZERO,[(-.144,.222,.151),(-.045,.183,.136),(.061,.157,.121)],24)
    for i in range(3):
        y=-.026+.023*i
        body.hull(ivory if i!=1 else 0xc9ae88,ZERO,[(y,.188,.143),(y+.028,.184,.14)],24,(0,0,.044*(i-1)))
    body.oval(ivory,(0,.004,.148),(.042,.032,.022))
    head=Bone(rig,'face',(0,.435,.016))
    head.hull(skin,ZERO,[(.003,.034,.036,.05),(.025,.061,.055,.038),(.086,.086,.081,.013),
                     (.153,.089,.092),(.196,.075,.079),(.222,.041,.05)],24)
    head.oval(hair,(0,.15,-.035),(.098,.092,.092))
    head.oval(hair,(0,.202,-.009),(.093,.051,.095))
    for s in SIDES:
        head.oval(skin,(s*.087,.083,0),(.013,.025,.016))
        head.oval(shade,(s*.036,.101,.084),(.032,.011,.009),(0,0,s*.18))
        head.oval(ivory,(s*.035,.103,.091),(.018,.004,.004),(0,0,s*.17))
        head.oval(hair,(s*.033,.104,.095),(.004,.004,.003))
        head.rod(hair,(s*.009,.111,.094),(s*.068,.128,.065),.008,.003)
        head.rod(shade,(s*.018,.069,.093),(s*.039,.04,.083),.003,.001)
        head.rod(0x4a3e36,(0,.05,.096),(s*.033,.042,.085),.005,.002)
        head.chain(hair,[(s*.056,.185,.063,.019),(s*.083,.143,.033,.014),(s*.079,.074,.039,.003)])
        for i in range(6):
            x=.012+i*.011
            head.chain(0x292427,[(s*x,.18,.08-i*.006,.009),(s*x,.214,.046,.015),
                                 (s*x*.84,.235,-.019,.012),(s*.018,.236,-.077,.007)])
    head.chain(skin,[(0,.119,.086,.009),(0,.073,.11,.013),(0,.066,.094,.011)])
    head.rod(0x533128,(-.022,.039,.09),(.022,.039,.09),.003)
    head.chain(0x453e39,[(0,.024,.082,.022),(0,-.004,.093,.016),(0,-.056,.114,.001)])
    head.rod(hair,(0,.218,-.055),(0,.275,-.079),.029,.027)
    head.rod(brass,(0,.244,-.064),(0,.259,-.071),.03)
    head.oval(hair,(0,.282,-.052),(.042,.036,.085),(.24,0,0))
    head.rod(hair,(0,.282,-.063),(0,.301,.093),.031,.024)

    for s in SIDES:
        arm=Bone(rig,'sleeve'+str(s),(s*.208,.327,0))
        elbow=(s*.119,-.229,.007)
        arm.chain(skin,[(0,0,0,.066),(s*.075,-.121,.004,.062),(*elbow,.041)],12)
        arm.oval(skin,elbow,(.043,.043,.044))
        fore=Bone(rig,'forearm'+str(s),elbow,'sleeve'+str(s))
        grip=(.067,.326,-.16) if s>0 else (-.034,-.284,.054)
        fore.chain(skin,[(0,0,0,.043),(*(v*.32 for v in grip),.052),(*grip,.029)],12)
        hand=Bone(rig,'grip'+str(s),grip,'forearm'+str(s))
        hand.oval(skin,ZERO,(.047,.042,.047))
        for j in range(4):
            hand.oval(skin,((j-1.5)*.021,.026,.023),(.012,.023,.022))
    pole=Bone(rig,'jumonji',ZERO,'grip1')
    pole.rod(0x352c2a,(-.926,0,0),(1.15,0,0),.023,.019,14)
    for x in [-.879,-.72,.303,.606,.711,.794,1.102,1.156]:
        pole.rod(brass,(x-.008,0,0),(x+.008,0,0),.029,.029,14)
    for x in [-.864,.816]:
        pole.rod(0x835827,(x,0,0),(x+.144,0,0),.026)
        for j in range(8):
            pole.rod(brass,(x+j*.018,0,0),(x+j*.018+.006,0,0),.027)
    pole.plate(steel,ZERO,[(-.891,-.016),(-1.275,-.023),(-1.368,0),(-1.275,.024),(-.891,.016)],.017)
    pole.rod(0xe3dfd6,(-.91,0,.014),(-1.35,0,.014),.006,.001)
    pole.plate(steel,(-.937,0,0),[(.022,.003),(-.031,-.112),(-.119,-.223),(-.243,-.293),
               (-.16,-.208),(-.075,-.099),(-.025,.004),(-.03,.09),(-.011,.129),(.014,.08)],.014)
    pole.oval(brass,(-.937,0,0),(.031,.036,.028))
    fan=Bone(rig,'warFan',ZERO,'grip-1')
    for i in range(5):
        fan.rod(brass if i in (0,4) else black,(0,.056,0),((i-2)*.014,-.281,0),.008,.012)
    fan.rod(brass,(-.024,-.039,0),(.024,-.039,0),.009)
    gun=Bone(rig,'pistol',ZERO,'grip-1')
    gun.rod(0x4a2f1d,(0,.02,-.02),(0,-.04,-.13),.026,.022,8)
    gun.rod(black,(0,.02,0),(0,-.18,0),.032,.030,10)
    gun.rod(steel,(0,-.16,0),(0,-.43,0),.021,.018,10)
    for y in (-.10,-.26,-.40):
        gun.rod(brass,(0,y-.012,0),(0,y+.012,0),.028,.028,10)
    gun.rod(brass,(0,-.43,0),(0,-.445,0),.014,.014,8)
    gun.oval(brass,(0,-.06,.032),(.013,.028,.02))
    return (.132,.137,.907,skin,black),(0,.007,.156),0xffedaf,0xc49457


def hakama():
    """Split wide trousers at the knees so each section follows its own leg."""
    upper,lower=Bone([], 'thigh'),Bone([], 'shin')
    for part,rows in [(upper,[(-.5,.13,.16),(-.23,.127,.145),(.015,.119,.137),(.137,.096,.115)]),
                      (lower,[(-.365,.157,.191),(-.301,.151,.182),(-.08,.132,.16),(.059,.125,.15)])]:
        part.hull(0x14141b,ZERO,rows,32)
        for i in range(12):
            a=i*pi/6
            part.chain(0x23232c,[(w*cos(a),y,d*sin(a),.006) for y,w,d in rows])
    lower.hull(0x23232b,ZERO,[(-.358,.159,.193),(-.345,.158,.192)],32)
    return {'hip':upper.parts,'knee':lower.parts}


def ronin_pose(stride,moving,windup,elapsed,breath):
    # Tilt the spear above the topknot before bringing its tip forward.
    # Return along the same arc after the thrust.
    if elapsed < .13:
        strike=.45+.55*elapsed/.13
        windup=1-strike
    else:
        strike=max(0,1-(elapsed-.13)/.48)**2
        transition=.45*max(0,(windup-.8)/.2)
        windup-=transition
        strike+=transition
    reach=windup*.72+strike*1.36
    lift=min(1,reach/.085,max(0,(.68-reach)/.28))
    pose=[('torso',.019*breath+.044*moving+.14*strike,.15*stride-.29*windup+.32*strike,0),
          ('face',-.019,-.15*stride+.25*windup-.28*strike,0),
          ('sleeve1',-.42*reach,0,.028*stride),('forearm1',reach,0,0),
          ('jumonji',-.58*reach+.73*strike**2,1.17*max(0,reach-.12),.041-1.03*lift-.14*windup+.127*strike),
          ('sleeve-1',-.112+.54*stride-.78*windup-.46*strike,0,-.066),
          ('warFan',-.48,.11,.1)]
    for s in SIDES:
        pose.append(('haori'+str(s),.16+.38*moving+s*.16*stride+.036*breath,0,s*.05))
    return stride,pose


def ashigaru(rig, body, ranged=False):
    """Outpost foot soldiers share a laced cuirass and striped field trousers."""
    ochre, rust = 0xd8a153, 0x964337
    iron, lacquer, cord = 0x3c3434, 0x542a23, 0xf2cd8d
    skin, hair = 0xb07653, 0x2c201d
    body.hull(ochre,ZERO,[(-.21,.208,.156),(.06,.19,.152),(.313,.258,.169),
                           (.382,.226,.142),(.414,.118,.101)],20)
    body.hull(skin,ZERO,[(.326,.102,.101,.079),(.421,.079,.078,.029),(.513,.072,.069)],20)
    head=Bone(rig,'soldier',(0,.426,.034))
    head.hull(skin,ZERO,[(0,.046,.049,.048),(.042,.077,.077,.028),(.116,.102,.102,.006),
                         (.161,.099,.103),(.205,.091,.094),(.237,.067,.07),(.253,.033,.035),
                         (.256,.002,.002)],24)
    head.chain(skin,[(0,.135,.106,.011),(0,.079,.129,.016),(0,.074,.108,.015)])
    head.oval(hair,(0,.008,.069),(.053,.022,.039))
    head.rod(0x62372a,(-.029,.046,.105),(.029,.046,.105),.003)
    for i in range(2):
        head.rod(0x885539,(-.039,.152+i*.012,.098),(.039,.152+i*.012,.098),.0017)
    for s in SIDES:
        head.oval(skin,(s*.097,.091,0),(.015,.028,.016))
        head.oval(hair,(s*.087,.138,-.039),(.021,.064,.052))
        head.oval(0x583328,(s*.041,.11,.098),(.032,.012,.007),(0,s*.31,s*.13))
        head.oval(0xffe5be,(s*.039,.111,.104),(.016,.004,.004),(0,s*.27,s*.14))
        head.oval(hair,(s*.037,.111,.109),(.004,.005,.003))
        head.rod(hair,(s*.009,.121,.11),(s*.073,.139,.073),.009,.004)
        head.rod(hair,(s*.011,.062,.109),(s*.041,.051,.094),.006,.003)
        head.chain(hair,[(s*.09,.094,.033,.009),(s*.074,.042,.051,.014),(s*.043,.009,.076,.018)])
        body.chain(lacquer,[(s*.108,.282,.181,.024),(s*.139,.421,.11,.024),
                            (s*.141,.412,-.069,.025),(s*.11,.279,-.157,.026)])
        body.rod(cord,(s*.101,.346,.173),(s*.149,.346,.173),.008)
    for i in range(6):
        y=.008+i*.047
        w=.209+.009*min(i,3)
        body.hull(lacquer if i%2 else 0x45251e,ZERO,[(y,w,.181),(y+.052,w-.006,.174)],24)
        body.hull(0x99704a,ZERO,[(y,w+.002,.183),(y+.006,w,.182)],24)
        for j in range(-3,4):
            a=j*.27
            x,z=w*sin(a),.182*cos(a)
            body.rod(cord,(x-.005,y+.011,z),(x+.004,y+.035,z),.005,sides=5)
            body.rod(cord,(x+.009,y+.011,z),(x+.006,y+.035,z),.004,sides=5)
    body.hull(iron,ZERO,[(-.108,.218,.17),(-.002,.208,.167)],20)
    body.hull(0xb47c49,ZERO,[(-.084,.222,.179),(-.048,.221,.177)],20,(0,0,-.047))
    body.ring(0xcd984f,(0,-.068,.185),.043,.009)
    for j in range(-2,3):
        a=j*.684
        panel=Bone(rig,'kusazuri'+str(j),(.211*sin(a),-.115,.165*cos(a)))
        for i in range(4):
            y=-.031-i*.06
            panel.plate(lacquer,(0,y,0),[(-.066,.027),(.066,.027),(.071,-.029),(-.071,-.029)],.019,bevel=.002)
            panel.rod(iron,(-.069,y-.027,.011),(.069,y-.027,.011),.005)
            for x in [-.046,-.016,.016,.046]:
                panel.rod(cord,(x,y-.014,.013),(x,y+.017,.013),.006,sides=5)
    for s in SIDES:
        arm=Bone(rig,'arm'+str(s),(s*.235,.313,0))
        sleeve=ochre if s<0 else iron
        arm.hull(sleeve,ZERO,[(-.239,.096,.098),(-.203,.106,.111),(-.129,.086,.092),
                              (-.053,.099,.105),(.031,.084,.078),(.063,.042,.048)],16,(0,0,s*.19))
        arm.oval(0xa17d54,(0,.05,0),(.094,.033,.107),(0,0,-s*.23))
        for i in range(3):
            arm.rod(cord,(s*(.011+i*.025),.073-i*.006,-.066),(s*(.011+i*.025),.073-i*.006,.066),.006)
        wrist=(-s*.137,-.223,.378) if ranged else (s*.059,-.556,.091)
        elbow=(s*.059,-.256,.062 if ranged else 0)
        arm.oval(sleeve,elbow,(.064,.071,.069))
        arm.rod(skin if s<0 else iron,elbow,wrist,.063,.041,12)
        def point(t):
            return tuple(x+(y-x)*t for x,y in zip(elbow,wrist))
        for k in range(5):
            t=.17+k*.135
            arm.rod(cord if s<0 else (rust if k==0 else 0x625451),point(t),point(t+.117),.069-k*.004)
        arm.oval(skin if s<0 else iron,wrist,(.047,.064,.049))
        for i in range(4):
            arm.oval(skin if s<0 else 0x514541,(wrist[0],wrist[1]-.035+i*.019,wrist[2]+.038),(.039,.012,.022))
    body.rod(lacquer,(.175,-.066,.169),(.289,-.135,-.442),.033,.024)
    body.rod(cord,(.116,-.038,.31),(.175,-.066,.169),.019)
    if ranged:
        bow=Bone(rig,'crossbow',(0,.094,.39))
        bow.rod(lacquer,(0,0,-.211),(0,0,.243),.047,.036)
        for s in SIDES:
            bow.chain(iron,[(0,0,.182,.032),(s*.187,0,.193,.039),
                            (s*.364,0,.113,.021),(s*.434,0,.041,.009)])
            bow.rod(cord,(s*.434,0,.041),(0,.044,-.192),.004)
            bow.rod(0xb88844,(s*.12,0,.188),(s*.165,0,.189),.041)
        bow.rod(0xc69865,(0,.046,-.195),(0,.046,.321),.009)
        bow.rod(LIGHT,(0,.046,.28),(0,.046,.374),.027,.001,4)
    else:
        blade=Bone(rig,'katana',(-.059,-.556,.091),'arm-1')
        blade.rod(hair,(0,-.155,0),(0,.112,0),.021)
        for i in range(8):
            blade.rod(cord,(0,-.141+i*.032,0),(0,-.127+i*.032,0),.023)
        blade.oval(0xb78443,(0,.109,0),(.076,.012,.068))
        blade.plate(0xaeb7c5,ZERO,[(-.024,.12),(-.034,.58),(-.09,.983),(-.046,.93),(.016,.598),(.024,.12)],.012,bevel=.002)
        blade.chain(0xf4f0da,[(.023,.12,.006,.004),(.015,.596,.006,.004),(-.046,.93,.006,.003),(-.09,.982,.006,.001)])
    return (.139,.131,.86,iron,0x926e4c),(0,.194,.198),0x87eaff,0xffdfb1


def field_armor():
    leg,shin=Bone([], 'leg'),Bone([], 'shin')
    rows=[(-.449,.087,.105),(-.384,.139,.151),(-.326,.136,.155),
          (-.254,.132,.154),(-.194,.127,.15),(-.051,.114,.133),(.043,.099,.106)]
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        leg.hull(0x9b5042 if i in (1,3) else 0xc38a50,ZERO,[a,b],16)
    shin.jewel(0x453731,(0,-.071,.124),.078,.134,.021)
    shin.jewel(0xbb8859,(0,-.071,.144),.029,.057,.012)
    for j in range(-2,3):
        a=j*.48
        shin.rod(0x806550,(.086*sin(a),-.28,.085*cos(a)),(.101*sin(a),-.051,.11*cos(a)),.009)
    for y,r in [(-.276,.093),(-.104,.117)]:
        shin.hull(0x77533c,ZERO,[(y,r,r),(y+.023,r,r)])
    return {'hip':leg.parts,'knee':shin.parts}


def raider(rig, body):
    """Tattooed dagger fighter. The textured skin follows the named joints."""
    hair, braid, skin = 0x4b3124, 0x724d33, 0x99684c
    leather, brass, hide = 0x54271c, 0xb99558, 0x8e7050
    head=Bone(rig,'skull',(0,.424,.027))
    head.oval(hair,(0,.016,.057),(.063,.044,.051))
    head.oval(hair,(0,.233,-.019),(.072,.03,.079))
    for s in SIDES:
        head.oval(skin,(s*.087,.113,0),(.014,.029,.016))
        head.oval(0x573827,(s*.061,.049,.053),(.023,.045,.032),(0,0,-s*.36))
        head.chain(braid,[(s*.009,.062,.118,.006),(s*.041,.052,.117,.009),(s*.064,.017,.096,.003)])
        head.oval(LIGHT,(s*.034,.139,.09),(.006,.003,.004))
    for i in range(-3,4):
        x=.015*i
        head.chain(hair if i%2 else braid,[(x,.232,.041,.009),(x,.26-.003*abs(i),-.018,.012),
                       (x,.237,-.07,.012),(x*.7,.169,-.105,.006)])
        head.chain(braid if i%2 else hair,[(x,.038,.102,.013),(x*.8,.004,.107,.011),
                   (x*.82,-.056+.006*abs(i),.119,.003)])
        if i%2:
            head.oval(brass,(x*.81,-.019,.111),(.009,.006,.009))
    tail=Bone(rig,'braids',(0,.167,-.094),'skull')
    for i in range(-2,3):
        x=.022*i
        tail.chain(braid if i%2 else hair,[(x,0,0,.016),(x*.82,-.075,-.025,.018),
                     (x,-.147,-.034,.011),(x*.6,-.24+abs(i)*.031,-.045,.001)])
        tail.oval(brass,(x*.82,-.075,-.025),(.019,.007,.019))
    for s in SIDES:
        arm=Bone(rig,'arm'+str(s),(s*.233,.302,0))
        arm.oval(skin,(0,-.589,.004),(.052,.062,.051))
        for i in range(4):
            arm.oval(skin,(0,-.616+i*.019,.037),(.047,.013,.024))
        arm.oval(skin,(-s*.04,-.573,.037),(.019,.039,.021),(0,0,-s*.41))
    knife=Bone(rig,'dagger',(0,-.592,.023),'arm-1')
    knife.rod(leather,(0,-.131,0),(0,.096,0),.021)
    for i in range(9):
        y=-.122+i*.024
        knife.rod(brass,(0,y,0),(0,y+.005,0),.023)
    knife.oval(brass,(0,-.139,0),(.031,.026,.031))
    knife.plate(brass,ZERO,[(-.099,.14),(-.075,.084),(.08,.084),(.102,.059),
                             (.095,.108),(-.067,.119)],.03,bevel=.004)
    knife.plate(0xcbdcea,ZERO,[(-.039,.114),(-.042,.343),(-.015,.554),
                              (.039,.375),(.047,.114)],.016,bevel=.004)
    for s in SIDES:
        knife.plate(0x465d69,(0,0,s*.011),[(-.028,.12),(-.025,.324),(-.015,.521),
                               (.009,.33),(.019,.12)],.003,bevel=.001)
        knife.rod(0xe9faff,(0,.127,s*.014),(-.015,.504,s*.014),.004,.001)
        for i in range(4):
            knife.jewel(LIGHT,(-.005,.16+i*.041,s*.015),.005,.013,.002)
    body.hull(0x31292a,ZERO,[(-.244,.219,.151),(-.108,.19,.141),(.023,.164,.134)],24)
    for i,tint in enumerate([leather,0x665042,0x4e4037,0x322c29]):
        y=-.14+i*.04
        body.hull(tint,ZERO,[(y,.203,.151),(y+.022,.211,.154),(y+.052,.19,.143)],24,(0,0,.081*(-1)**i))
    body.ring(brass,(0,-.113,.161),.033,.007)
    body.jewel(brass,(0,-.114,.163),.014,.026,.009)
    for s in SIDES:
        for i in range(4):
            x=s*(.165+.01*i)
            body.ring(brass,(x,-.137-.027*i,.106),.015,.003,(0,.67*i,0))
        body.jewel(brass,(s*.196,-.258,.107),.021,.036,.008)
    Bone(rig,'pelt',(-.078,-.124,.179))
    sash=Bone(rig,'sash',(.116,-.115,.15))
    sash.cape(0x715447,.091,.465,.028)
    rear=Bone(rig,'rearHide',(0,-.1,-.142))
    rear.cape(hide,.18,.457,-.105)
    rear.plate(0xa04923,(.107,-.18,-.094),[(-.038,.188),(.032,.188),(.074,-.278),(-.029,-.293)],.013,(.25,0,0))
    return (.142,.135,.863,0x30292a,leather),(0,-.112,.18),0xa6eeff,0xfaffff


def raider_legs():
    thigh,shin=Bone([],'thigh'),Bone([],'shin')
    thigh.hull(0x363034,ZERO,[(-.426,.094,.108),(-.375,.142,.14),(-.29,.14,.152),(.02,.102,.128)],18)
    shin.hull(0x352b28,ZERO,[(-.32,.083,.088),(-.158,.105,.106),(.019,.11,.109)],16)
    for i in range(5):
        y=-.288+i*.059
        r=.088+min(i,3)*.008
        shin.hull(0x995438,ZERO,[(y,r,r+.005),(y+.019,r+.002,r+.006)],16)
        if i<4:
            shin.rod(0x995438,(-.073,y,.075),(.073,y+.063,.088),.011)
    return {'hip':thigh.parts,'knee':shin.parts}


def raider_pose(stride,moving,windup,age,breath,phase):
    # Carry the last part of the windup through contact, then retract.
    if age<.085:
        cut=.57+.43*age/.085
        windup=1-cut
    else:
        lead=.57*max(0,(windup-.78)/.22)
        windup-=lead
        cut=lead+max(0,1-(age-.085)/.37)**2
    twist=.51*windup-.54*cut+.15*stride
    slash=phase==2
    return stride,[('torso',.04+.018*breath+.083*moving-.135*windup+.26*cut,twist,0),
             ('skull',-.048-.12*cut,-twist*.74,0),('braids',.17+.33*moving+.57*cut,0,stride*.35),
             ('arm-1',-.39+.41*stride-1.56*windup-1.13*cut,0,-.16-.57*windup+.38*cut),
             ('arm1',-.32-.51*stride-.61*windup+.39*cut,0,.18+.17*cut),
             ('dagger',1.47+.23*windup+1.46*cut,.04,.83-.29*windup-(1.55 if slash else .84)*cut),
             ('pelt',-.24-1.06*max(0,-stride)-.55*cut,0,-.1),
             ('sash',-.28-1.04*max(0,stride)-.55*cut,0,.087),
             ('rearHide',.16+.36*moving+.23*cut,0,stride*.29)]


NORTH_GUARD = {'northAxe': (9,.43), 'northMaul': (5,.27), 'northBow': (8,.38)}


def north_guard(rig, body, kind):
    """Horned footmen with a fur mantle and offset enamel apron."""
    heavy, bow = kind=='northMaul', kind=='northBow'
    bronze, steel, bright = 0xad8050, 0x53606c, 0xd4dce0
    fur, leather, navy = 0xd1b997, 0x56342b, 0x20395d
    skin, beard, ink = 0xc28c71, 0x603d30, 0x29383c
    w=.264 if heavy else .224
    body.hull(skin,ZERO,[(-.145,.189,.137),(.056,.183,.137),(.21,w,.17),
                        (.325,w,.154),(.381,.182,.112),(.414,.091,.085),(.49,.08,.082)],24)
    body.hull(leather,ZERO,[(-.15,.215,.148),(-.026,.203,.153),(.041,.194,.142)],20)
    for y in [-.12,-.016,.026]:
        body.hull(bronze,ZERO,[(y,.212,.156),(y+.013,.212,.155)],20)
    body.ring(bronze,(0,-.063,.16),.041,.01)
    body.jewel(bright,(0,-.063,.167),.017,.036,.009)
    for s in SIDES:
        body.oval(skin,(s*.112,.266,.122),(.132,.083,.059))
        body.chain(leather,[(s*.192,.385,.066,.051),(s*.112,.316,.171,.043),
                     (0,.246,.196,.04),(-s*.111,.171,.153,.036),(-s*.204,.112,.063,.027)])
        body.chain(bronze,[(s*.192,.402,.093,.007),(s*.115,.334,.207,.006),
                     (0,.246,.236,.006),(-s*.111,.154,.183,.006),(-s*.204,.099,.086,.004)])
        for j in range(3):
            body.oval(bright,(s*(.047+j*.047),.214-j*.034,.222-j*.02),(.008,.008,.006))
        body.ring(ink,(s*.046,.086,.143),.032,.004,(0,s*.22,0),pi*1.66)
        # Layers overlap the arm socket while leaving it free to rotate.
        x=s*w
        for i in range(7):
            a=i*pi/6
            body.jewel(fur,(x+s*.137*sin(a),.299,.144*cos(a)),.033,.073,.035,s*.44)
        body.oval(fur,(x,.338,0),(.166,.068,.178),(0,0,-s*.36))
        body.oval(navy if bow else leather,(x,.358,0),(.165,.064,.174),(0,0,-s*.36))
        if heavy:
            body.oval(steel,(x,.393,0),(.149,.061,.153),(0,0,-s*.36))
            for j in range(3):
                body.rod(bronze,(x+s*(.04*j),.428,.03),(x+s*(.05+.06*j),.526-j*.026,.026),.024,.001)
        body.oval(steel,(s*.165,.39,.135),(.056,.052,.023))
        body.ring(bronze,(s*.165,.39,.152),.047,.007)
        body.jewel(bright,(s*.165,.39,.16),.023,.037,.01)
    iron=0x28262b
    body.oval(iron,(0,.246,.229),(.052,.052,.022))
    body.ring(bronze,(0,.246,.244),.05,.008)
    body.jewel(bronze,(0,.246,.252),.023,.032,.008)

    head=Bone(rig,'hornHelm',(0,.425,.012))
    head.hull(skin,ZERO,[(0,.052,.051,.039),(.106,.099,.102),(.183,.089,.093)],20)
    head.oval(beard,(0,.021,.046),(.098,.083,.085))
    head.hull(steel,ZERO,[(.117,.123,.124),(.17,.117,.12),(.213,.089,.093),
                          (.247,.042,.061),(.255,.003,.006)],24)
    head.hull(bronze,ZERO,[(.125,.126,.127),(.143,.125,.128)],24)
    head.chain(bronze,[(0,.03,.143,.017),(0,.14,.135,.017),(0,.22,.092,.015),
                       (0,.26,.006,.011),(0,.22,-.088,.011),(0,.13,-.124,.012)])
    for s in SIDES:
        head.oval(iron,(s*.053,.104,.101),(.056,.034,.021),(0,s*.37,s*.28))
        head.oval(LIGHT,(s*.048,.105,.122),(.027,.005,.006),(0,s*.3,s*.2))
        head.chain(bright,[(s*.013,.078,.129,.006),(s*.084,.097,.107,.008),(s*.11,.133,.055,.009)])
        head.plate(steel,(s*.097,.085,.042),[(-.022,.062),(.017,.057),(.029,-.078),(-.008,-.097)],.046,(0,s*.51,0),side=s)
        reach=.267 if heavy else .221
        head.chain(iron,[(s*.099,.159,0,.047),(s*.162,.154,0,.029),(s*reach,.105,-.042,.001)])
        for i in range(3):
            x=s*(.113+i*.019)
            head.rod(bronze if i!=1 else bright,(x,.156,0),(x+s*.009,.156,0),.049-.006*i)
        head.chain(0x93614a,[(s*.008,.054,.135,.012),(s*.043,.026,.132,.017),(s*.064,-.037,.119,.004)])
    for i in range(7):
        head.oval(beard if i%2 else 0x885641,((-.009 if i%2 else .009),.013-i*.019,.124),(.024-i*.0017,.022,.02),(0,0,(-1)**i*.45))
    head.rod(bronze,(0,-.109,.122),(0,-.124,.122),.017)
    for s in SIDES:
        skirt=Bone(rig,'tabard'+str(s),(s*.117,-.112,.153))
        skirt.cape(navy if s>0 else 0x353339,.137,.598 if s>0 else .419,.026)
        if s>0:
            for i in range(5):
                for j in range(3):
                    x,y=(j-1)*.085,-.058-.094*i
                    tint=bright if i>=2 and j!=2 else 0x42648a
                    skirt.plate(tint,(x,y,.069),[(-.037,.041),(.037,.041),(.037,-.041),(-.037,-.041)],.012,bevel=.002)
                    for dy in [-.026,.026]:
                        skirt.oval(bronze,(x,y+dy,.079),(.007,.007,.006))
        else:
            skirt.rod(bronze,(0,.005,.048),(-.023,-.237,.065),.009)
            for i in range(3):
                skirt.oval(fur,(-.02,-.081*i-.046,.07),(.029,.036,.019))
                skirt.rod(fur,(-.02,-.081*i-.052,.07),(-.046,-.081*i-.12,.077),.017,.002)
        upper=Bone(rig,'bicep'+str(s),(s*w,.301,0))
        lower=Bone(rig,'bracer'+str(s))
        upper.hull(skin,ZERO,[(0,.088,.09),(.108,.103,.098),(.226,.082,.083),(.31,.071,.069)])
        upper.oval(skin,(0,.31,0),(.076,.074,.077))
        upper.hull(ink,ZERO,[(.117,.104,.102),(.13,.103,.102)])
        upper.ring(ink,(s*.095,.159,0),.042,.006,(0,pi/2,0),pi*1.72)
        upper.ring(ink,(0,.179,.093),.036,.004,(0,0,s*.8),pi*1.7)
        upper.ring(ink,(0,.179,.094),.018,.004,(0,0,-s*1.9),pi*1.7)
        lower.hull(skin,ZERO,[(0,.071,.074),(.093,.087,.087),(.315,.052,.059)])
        for i in range(6):
            y=.078+.037*i
            r=.092-i*.005
            lower.hull((fur if s>0 else leather) if i%2 else bronze,ZERO,[(y,r,r),(y+.035,r-.001,r-.001)],14,(0,0,.087))
    weapon_name='fieldBow' if bow else 'greatAxe'
    weapon=Bone(rig,weapon_name,(0,.023,.375))
    for s in SIDES:
        hand=Bone(rig,'haftGrip'+str(s),(s*(.12 if bow else .263),0,0),weapon_name)
        hand.oval(skin,ZERO,(.067,.06,.054))
        for j in range(4):
            hand.oval(skin,((j-1.5)*.028,.005,.044),(.016,.043,.021))
        hand.oval(skin,(-s*.048,.036,.046),(.019,.036,.02),(0,0,s*.67))
    if bow:
        weapon.rod(leather,(0,0,-.221),(0,0,.28),.052,.031)
        weapon.rod(steel,(-.16,0,0),(.16,0,0),.031)
        for s in SIDES:
            weapon.chain(steel,[(0,0,.205,.033),(s*.25,.038,.156,.041),(s*.443,0,.028,.021),(s*.516,0,.081,.003)])
            weapon.rod(fur,(s*.445,.026,.033),(0,.057,-.201),.004)
            weapon.rod(bronze,(s*.206,.031,.163),(s*.247,.037,.156),.042)
        weapon.rod(LIGHT,(0,.056,-.195),(0,.056,.35),.009)
        weapon.rod(bright,(0,.056,.292),(0,.056,.406),.034,.001,4)
    else:
        weapon.rod(leather,(-.819,0,0),(.758,0,0),.033,.024,12)
        weapon.rod(steel,(.742,0,0),(.898,0,0),.031,.002)
        for i in range(13):
            x=-.205+i*.034
            weapon.rod(0x875141,(x,0,0),(x+.017,0,0),.035)
        for x in [-.815,-.667,.641,.742]:
            weapon.rod(bronze,(x,0,0),(x+.022,0,0),.036)
        for side in (SIDES if heavy else [1]):
            weapon.plate(steel,(-.753,0,0),[(-.087,.063),(.075,.063),(.072,-.055),
              (.115,-.184),(.224,-.287),(.046,-.335),(-.131,-.322),(-.228,-.286),(-.136,-.19)],.061,(0,0,pi if side<0 else 0))
            weapon.plate(bright,(-.753,0,0),[(-.228,-.286),(-.131,-.322),(.046,-.335),
              (.224,-.287),(.15,-.258),(.046,-.289),(-.121,-.281),(-.177,-.259)],.077,(0,0,pi if side<0 else 0),.002)
            weapon.jewel(bronze,(-.753,-.16*side,.035),.041,.081,.008)
        weapon.ring(bronze,(-.753,0,.041),.036,.007)
        for side in SIDES:
            weapon.rod(bronze,(-.753+side*.045,-.069,.039),(-.753+side*.057,.059,.039),.006)
            weapon.chain(bronze,[(-.753+side*.028,-.09,.04,.004),(-.753+side*.064,-.166,.04,.005),
                                  (-.753+side*.123,-.242,.04,.003)])
        weapon.jewel(bright,(-.753,0,.042),.016,.026,.009)
    return (.143,.13,.874,iron,steel),(0,.246,.27),0x9feaff if bow else 0xffc171,bright


def north_legs():
    thigh,shin=Bone([], 'leg'),Bone([], 'boot')
    thigh.hull(0x332d29,ZERO,[(-.445,.088,.102),(-.346,.122,.138),(-.13,.135,.151),
                              (.011,.122,.139),(.089,.077,.086)],16)
    shin.hull(0x392e29,ZERO,[(-.317,.086,.087),(-.14,.104,.105),(.041,.107,.108)],16)
    for i in range(4):
        y=-.281+.074*i
        r=.093+.007*i
        shin.hull(0x5d493c,ZERO,[(y,r,r),(y+.033,r+.001,r+.004)],16,(0,0,.15*(-1)**i))
        shin.oval(0xc8ad80,(0,y+.015,r+.006),(.009,.009,.005))
    return {'hip':thigh.parts,'knee':shin.parts}


def north_pose(kind,stride,moving,windup,age,breath):
    heavy=kind=='northMaul'
    if age<.12:
        strike=.54+.46*age/.12
        windup=1-strike
    else:
        lead=.54*max(0,(windup-.76)/.24)
        windup-=lead
        strike=lead+max(0,1-(age-.12)/.44)**2
    yaw=.14*stride+(.41 if heavy else .95)*strike-.41*windup
    if kind=='northBow':
        yaw=.07*stride
    pose=[('torso',.026*breath+.055*moving-.18*windup+.26*strike,yaw,0),
          ('hornHelm',-.13*strike,-yaw*.82,0)]
    if kind=='northBow':
        pose.append(('fieldBow',.15-.27*windup-.37*strike,0,stride*.14))
    else:
        pose.append(('greatAxe',.09,.1+.64*strike,
                     -.39+.11*stride-(1.08 if heavy else .42)*windup+(.98 if heavy else .27)*strike))
    for s in SIDES:
        pose.append(('tabard'+str(s),-.24-.88*max(0,s*stride)-.36*strike,0,s*.085))
    return stride,pose


def martial(rig, body):
    """Unarmed master in a dark surcoat, crossed silk cords and lacquered armour."""
    coat, fold, trim = 0x191821, 0x292731, 0x807983
    hair, strand, skin = 0x12111a, 0x262331, 0xbf8567
    steel, jade, brass = 0x393846, 0x2c6c7b, 0xbc935d
    body.hull(coat,ZERO,[(-.19,.19,.135),(.029,.157,.129),(.27,.224,.164),
                         (.369,.22,.119),(.412,.128,.1)],24)
    body.hull(skin,ZERO,[(.371,.095,.083),(.439,.058,.056),(.508,.059,.054)],18)
    body.hull(steel,ZERO,[(.362,.143,.12),(.42,.095,.092),(.45,.083,.08)],20)
    body.hull(trim,ZERO,[(.44,.089,.085),(.448,.084,.081)],20)
    for i in range(6):
        y=.035+.052*i
        r=.145+.008*min(i,4)
        body.hull(0x53232d if i%2 else 0x401e29,ZERO,[(y,.177,r),(y+.053,.188,r-.003)],24)
        body.hull(steel,ZERO,[(y,.18,r+.004),(y+.012,.181,r+.003)],24)
        for j in range(-2,3):
            a=j*.22
            body.oval(brass,(.179*sin(a),y+.016,r*cos(a)),(.004,.004,.004))
    for s in SIDES:
        body.chain(coat,[(s*.084,.396,.061,.04),(s*.153,.341,.093,.072),
                          (s*.175,.213,.082,.074),(s*.161,.031,.083,.061),
                          (s*.183,-.1,.106,.07)],14)
        body.chain(trim,[(s*.074,.424,.08,.012),(s*.126,.351,.152,.021),
                         (s*.126,.229,.162,.022),(s*.125,.066,.151,.021),
                         (s*.127,-.109,.163,.022)],12)
        body.chain(0xd9d3c9,[(s*.109,.396,.104,.005),(s*.083,.333,.173,.005),
                            (0,.229,.19,.005),(-s*.112,.119,.149,.005)])
        body.chain(trim,[(s*.19,.383,-.092,.014),(s*.177,.398,.036,.016),
                          (s*.194,.352,.146,.013),(s*.19,.285,.145,.009)])
        body.ring(steel,(s*.19,.325,.156),.024,.006)
        body.oval(brass,(s*.19,.325,.156),(.01,.01,.007))
        body.ring(steel,(s*.065,.077,.144),.029,.006,(0,s*.28,0),1.68*pi)
    for i,c in enumerate([0x11141d,0x19374b,0x193042]):
        y=-.093+.036*i
        body.hull(c,ZERO,[(y,.192,.157),(y+.029,.195,.158),(y+.038,.19,.154)],24,(0,0,.031*(-1)**i))
    body.oval(jade,(.028,-.055,.158),(.037,.031,.023))
    body.ring(brass,(-.051,-.074,.155),.025,.005)
    body.jewel(brass,(-.051,-.1,.157),.015,.033,.009)
    belt=Bone(rig,'beltTails',(.025,-.068,.164))
    for s in SIDES:
        belt.plate(0x254356,(s*.021,-.123,0),[(-.016,.13),(.013,.13),(.02,-.134),(-.017,-.143)],
                   .011,(0,0,s*.068),.002)
    head=Bone(rig,'head',(0,.436,.011))
    head.oval(hair,(0,.146,-.034),(.096,.114,.098))
    head.oval(hair,(0,.217,.005),(.081,.047,.084))
    for s in SIDES:
        head.oval(skin,(s*.082,.102,-.003),(.012,.021,.014))
        for j in range(6):
            x=s*(.011+.013*j)
            head.chain(strand if j%2 else hair,[(x,.193-.005*j,.074-.004*j,.011),
                       (x,.24-.006*j,.034,.014),(x*.88,.253-.006*j,-.048,.014),
                       (x*.37,.232,-.102,.007)])
        for j in range(4):
            head.chain(hair if j%2 else strand,[(s*(.022+j*.013),.205,.071,.012),
                       (s*(.068+j*.006),.149,.054-j*.013,.012),(s*.082,.063,.046-j*.017,.008),
                       (s*(.062+j*.014),-.039-j*.023,.086-.024*j,.001)])
    head.oval(hair,(0,.244,-.103),(.058,.054,.047))
    head.rod(steel,(0,.238,-.106),(0,.233,-.137),.038)
    pony=Bone(rig,'ponytail',(0,.229,-.128),'head')
    for i in range(-5,6):
        pony.chain(strand if i%2 else hair,[(i*.005,0,0,.012),(i*.009,-.07,-.037,.017),
                  (i*.011,-.209,-.041,.014),(i*.009,-.365+.016*abs(i),-.069,.001)])
    body.oval(coat,(0,.252,-.106),(.221,.142,.094))
    back=Bone(rig,'coatBack',(0,.339,-.192))
    back.cape(coat,.234,.796,-.047)
    for s in SIDES:
        suffix=str(s)
        side=Bone(rig,'coat'+suffix,(s*.119,-.065,0))
        side.cape(coat,.127,.454,-.154)
        side.plate(coat,(s*.109,-.185,-.015),[(-.145,.208),(.153,.208),(.211,-.216),(-.205,-.234)],
                   .027,(0,s*1.56,s*.069),.008)
        side.plate(coat,(s*.063,-.164,.133),[(-.063,.168),(.052,.183),(.108,-.256),(-.087,-.269)],
                   .05,(0,s*.5,s*.071),.009,s)
        side.chain(trim,[(s*.008,.024,.162,.021),(s*.007,-.18,.183,.019),
                         (s*.009,-.431,.196,.018)],10)
        arm=Bone(rig,'arm'+suffix,(s*.234,.329,0))
        arm.hull(coat,ZERO,[(-.321,.113,.122),(-.246,.11,.116),(-.223,.097,.106),
               (-.19,.112,.121),(-.115,.099,.116),(-.037,.1,.119),(.019,.084,.099),
               (.048,.057,.071),(.062,.004,.004)],20)
        arm.hull(fold,ZERO,[(-.203,.112,.122),(-.18,.113,.125),(-.156,.106,.12)],20)
        for k in range(6):
            a=k*pi/3
            arm.plate(trim,(.109*sin(a),-.316,.119*cos(a)),[(-.054,0),(.054,0),(0,.081)],
                      .006,(0,a,0),.001)
        fore=Bone(rig,'elbow'+suffix,(0,-.281,0),'arm'+suffix)
        fore.hull(0x22232d,ZERO,[(-.294,.049,.054),(-.216,.059,.063),(-.112,.079,.08),(.037,.066,.073)],16)
        for k in range(8):
            a=k*pi/4
            fore.rod(steel,(.054*sin(a),-.253,.062*cos(a)),(.079*sin(a),-.103,.082*cos(a)),.005)
        for y,r,c in [(-.28,.056,steel),(-.246,.063,jade),(-.102,.082,trim),(-.084,.081,steel)]:
            fore.hull(c,ZERO,[(y,r,r+.004),(y+.012,r+.002,r+.006)],16)
        hand=Bone(rig,'fist'+suffix,(0,-.308,0),'elbow'+suffix)
        hand.oval(0x201d28,(0,-.024,0),(.059,.079,.056))
        for j in range(4):
            x=(j-1.5)*.025
            hand.oval(steel,(x,-.066,.027),(.016,.031,.029))
            hand.oval(trim,(x,-.048,.049),(.012,.013,.008))
        hand.oval(0x302d37,(-s*.041,-.023,.042),(.024,.048,.021),(0,0,s*.38))
        hand.jewel(jade,(0,-.008,.054),.028,.031,.009)
    return (.152,.129,.874,0x271e21,0x4a3633),(.027,-.05,.191),0x8cdeff,0xffdbaa


def martial_legs():
    thigh,shin=Bone([], 'thigh'),Bone([], 'shin')
    thigh.hull(0x242027,ZERO,[(-.458,.088,.102),(-.409,.137,.16),(-.351,.149,.17),
                                (-.205,.133,.155),(.047,.122,.14)],24)
    for i in range(11):
        a=2*pi*i/11
        thigh.chain(0x302c33,[(.099*sin(a),-.449,.111*cos(a),.006),
                     (.145*sin(a),-.381,.165*cos(a),.011),(.125*sin(a),-.151,.146*cos(a),.003)])
    shin.hull(0x2a2021,ZERO,[(-.34,.081,.086),(-.212,.092,.096),(-.075,.112,.116),(.039,.101,.107)],16)
    for i in range(3):
        r=.092+.011*i
        y=-.283+.078*i
        shin.hull(0x563b31,ZERO,[(y,r,r+.005),(y+.02,r+.002,r+.006)],16)
        shin.rod(0x6b4839,(-.063,y,.076),(.063,y+.062,.084),.009)
    return {'hip':thigh.parts,'knee':shin.parts}


def martial_pose(stride,moving,windup,age,breath,phase):
    # The lead hand changes when the boss enters its second phase.
    if age<.085:
        strike=.66+.34*age/.085
        windup=1-strike
    else:
        lead=.66*max(0,(windup-.78)/.22)
        windup-=lead
        strike=lead+max(0,1-(age-.085)/.37)**2
    lead_side=-1 if phase==1 else 1
    yaw=.16*stride+lead_side*(.42*windup-.51*strike)
    pose=[('torso',.019*breath+.075*moving-.079*windup+.205*strike,yaw,0),
          ('head',-.12*strike,-yaw*.76,0),('ponytail',.08+.35*moving+.52*strike,0,stride*.29),
          ('coatBack',.094+.32*moving+.25*strike,0,.09*stride),
          ('beltTails',-.17-.61*abs(stride)-.39*strike,0,-yaw*.47)]
    for s in SIDES:
        punching=s==lead_side
        upper=-.069-s*.53*stride+(.48*windup-1.58*strike if punching else -.81*windup+.27*strike)
        elbow=-.25+(-1.47*windup+.14*strike if punching else -.72*windup-.99*strike)
        pose.extend([('arm'+str(s),upper,-s*.16*strike,s*(.225+.16*windup-.14*strike)),
                     ('elbow'+str(s),elbow,0,0),('fist'+str(s),.04,-s*.84*strike,0),
                     ('coat'+str(s),-.132-.81*max(0,s*stride)-.28*strike,0,s*.038)])
    return stride,pose


SHADOW_GUARD = {'shadowGuard':(5.3,.29),'shadowDart':(8,.38),'shadowSeal':(6.5,.31)}


def shadow_guard(rig,body,kind):
    """Hooded sentries with a sheathed sidearm and a folded-arm guard."""
    heavy, caster = kind=='shadowGuard',kind=='shadowSeal'
    cloth,fold,iron,edge=0x1c1b21,0x312e32,0x282831,0x595456
    red,brass,skin=0xa83a33,0xbe9461,0xb88666
    width=.256 if heavy else .224
    glow=0xffac64 if heavy else 0xd697ff if caster else 0x83dfff
    body.hull(cloth,ZERO,[(-.191,.2,.139),(-.027,.176,.136),(.128,.19,.132),
                          (.29,width,.165),(.36,width,.137),(.412,.128,.107)],24)
    for i in range(4):
        y=.323+i*.032
        r=.174-i*.018
        body.hull(fold if i%2 else cloth,ZERO,[(y,r,.141-i*.011),(y+.022,r+.01,.153-i*.011),
                  (y+.051,r-.012,.132-i*.011)],24,(0,0,.16*(-1)**i))
    # Continuous covered crown, with no plume or topknot.
    hood=Bone(rig,'hood',(0,.421,.018))
    hood.oval(cloth,(0,.099,-.046),(.111,.144,.091))
    # Smooth, unmarked head and a single tapered nose under the hood.
    hood.hull(skin,ZERO,[(0,.029,.04,.037),(.025,.056,.059,.03),
              (.062,.078,.078,.019),(.105,.091,.093,.009),
              (.151,.094,.097,.005),(.184,.083,.086)],32)
    hood.hull(skin,ZERO,[(.059,.006,.006,.096),(.067,.019,.016,.107),
              (.077,.017,.019,.113),(.093,.012,.014,.109),
              (.123,.009,.009,.101),(.139,.004,.005,.097)],16)
    hood.hull(0x242127,ZERO,[(.159,.109,.112),(.19,.112,.119),(.222,.099,.101),
              (.256,.069,.072),(.278,.032,.041),(.283,.003,.004)],32)
    hood.hull(0x111116,ZERO,[(.15,.108,.116),(.171,.113,.121),(.197,.108,.115)],32,(0,0,.054))
    hood.hull(edge,ZERO,[(.149,.109,.117),(.154,.109,.118)],32,(0,0,.054))
    for s in SIDES:
        hood.chain(fold,[(s*.106,-.009,-.025,.028),(s*.098,.077,.014,.026),
                       (s*.094,.163,.022,.019),(s*.078,.222,.026,.014)],12)
        body.chain(fold,[(s*.166,.362,.121,.023),(s*.143,.234,.135,.021),
                          (s*.102,.109,.134,.022),(s*.115,.008,.109,.018)])
        body.chain(edge,[(s*.186,.362,.124,.004),(s*.162,.232,.135,.004),
                          (s*.123,.101,.137,.004),(s*.136,.006,.105,.004)])
        # Rolled red piping runs along the outer edge of each shoulder flap.
        for j in range(2 if heavy else 1):
            x=s*(width+.027*j)
            y=.381-.071*j
            body.plate(iron,(x,y,0),[(-.112,.021),(.056,.043),(.134,.003),
                       (.111,-.109),(.055,-.05),(-.064,-.057)],.265,(0,0,s*.17),.009,s)
            body.chain(red,[(x-s*.104,y+.006,.145,.008),(x+s*.055,y+.058,.145,.008),
                            (x+s*.132,y+.024,.145,.009),(x+s*.103,y-.087,.145,.006)])
            body.rod(red,(x+s*.135,y+.021,.145),(x+s*.135,y+.021,-.142),.008)
            body.oval(brass,(x+s*.05,y+.007,.147),(.011,.011,.006))
        arm=Bone(rig,'arm'+str(s),(s*width,.304,0))
        arm.hull(iron,ZERO,[(-.322,.074,.078),(-.238,.083,.083),(-.117,.094,.098),
                            (-.036,.1,.102),(.042,.073,.071)],16)
        for i in range(5):
            y=-.272+i*.045
            r=.084+i*.003
            arm.hull(0x39353a,ZERO,[(y,r,r+.002),(y+.006,r,r+.002)],16)
        for i in range(8):
            a=i*pi/4
            arm.rod(edge,(.083*sin(a),-.273,.086*cos(a)),(.099*sin(a),-.075,.101*cos(a)),.0025)
        arm.oval(iron,(0,-.305,0),(.076,.078,.081))
        arm.oval(brass,(s*.071,-.276,.028),(.012,.014,.012))
        fore=Bone(rig,'elbow'+str(s),(0,-.301,0),'arm'+str(s))
        fore.hull(cloth,ZERO,[(-.305,.051,.056),(-.214,.06,.061),(-.089,.077,.083),(.027,.065,.07)],16)
        for y,r,c in [(-.283,.059,edge),(-.253,.062,red),(-.093,.081,edge),(-.071,.081,iron)]:
            fore.hull(c,ZERO,[(y,r,r+.003),(y+.011,r,r+.005)],16)
        if heavy:
            fore.plate(edge,(0,-.172,.066),[(-.05,.065),(0,.095),(.05,.065),(.039,-.056),
                       (0,-.079),(-.039,-.056)],.016)
            fore.jewel(brass,(0,-.161,.084),.016,.042,.006)
        hand=Bone(rig,'palm'+str(s),(0,-.313,0),'elbow'+str(s))
        hand.oval(cloth,(0,-.021,0),(.054,.066,.049))
        for j in range(4):
            x=(j-1.5)*.023
            hand.oval(skin,(x,-.064,.021),(.013,.03 if heavy else .044,.015))
        hand.oval(skin,(-s*.045,-.026,.023),(.018,.038,.018),(0,0,s*.4))
        panel=Bone(rig,'flap'+str(s),(s*.125,-.059,.088))
        panel.plate(iron,(s*.031,-.116,.036),[(-.083,.111),(.066,.122),(.127,-.181),(-.064,-.184)],
                    .05,(0,s*.55,0),.006,s)
        panel.rod(edge,(-s*.032,-.014,.111),(-s*.016,-.285,.111),.006)
    body.hull(cloth,ZERO,[(-.205,.213,.135),(-.145,.211,.149),(-.072,.195,.141)])
    body.hull(cloth,ZERO,[(-.084,.206,.154),(.013,.193,.143)],24)
    for j in range(4):
        y=-.069+.019*j
        body.hull(fold,ZERO,[(y,.207,.159),(y+.012,.208,.16)],24,(0,0,.054*(-1)**j))
    body.oval(iron,(0,-.049,.158),(.035,.034,.016))
    tie=Bone(rig,'knot',(0,-.072,.16))
    for s in SIDES:
        tie.chain(fold,[(0,0,0,.012),(s*.032,-.144,.043,.012),(s*.061,-.423,.067,.008)])
    sword=Bone(rig,'sheathedBlade',(.102,-.04,.163))
    sword.rod(0x14131b,(-.5,0,0),(.489,0,0),.028,.035,12)
    sword.oval(iron,(-.208,0,0),(.014,.075,.071))
    for j in range(11):
        x=-.49+j*.024
        sword.rod(0x513339,(x,0,0),(x+.01,0,0),.031)
    for x in [-.506,-.225,-.181,.254,.408,.478]:
        sword.rod(edge,(x,0,0),(x+.018,0,0),.039)
    sword.rod(brass,(.49,0,0),(.506,0,0),.04)
    for j in range(3):
        sword.ring(0xb6ada2,(.314+j*.026,0,.031),.018,.003)
    if caster:
        seal=Bone(rig,'seal',(0,.19,.384))
        seal.ring(LIGHT,ZERO,.068,.004)
        for i in range(6):
            a=i*pi/3
            seal.jewel(LIGHT,(.071*sin(a),.071*cos(a),0),.009,.021,.006,-a)
        seal.jewel(LIGHT,ZERO,.014,.041,.01)
    elif not heavy:
        for i in range(3):
            y=-.109-.037*i
            body.rod(iron,(.063,y,.229),(.178,y,.229),.018)
            body.rod(brass,(.164,y,.229),(.177,y,.229),.02)
    return (.149,.132,.876,0x39282a,edge),(0,.193,.175),glow,glow


def shadow_pose(kind,stride,moving,windup,age,breath):
    heavy=kind=='shadowGuard'
    caster=kind=='shadowSeal'
    if age<.11:
        strike=.58+.42*age/.11
        windup=1-strike
    else:
        early=.58*max(0,(windup-.78)/.22)
        windup-=early
        strike=early+max(0,1-(age-.11)/.4)**2
    guard=max(0,1-1.6*(windup+strike))
    yaw=stride*.13+(.42*windup-.48*strike if not caster else 0)
    pose=[('torso',.026+.018*breath+.073*moving-.124*windup+.228*strike,yaw,0),
          ('hood',.046-.17*strike,-yaw*.78,0),('sheathedBlade',0,.19,-.262),
          ('knot',-.16-.73*abs(stride)-.32*strike,0,.16*stride)]
    if caster:
        pose.append(('seal',0,0,age*2 if age<.51 else windup*pi))
    for s in SIDES:
        lead=s<0 or caster
        lift=(1.4 if heavy else .86)*windup if lead else .48*windup
        extend=1.05*strike if lead else .35*strike
        pose.extend([('arm'+str(s),-.28-.61*guard-lift-extend,-s*.24*strike,s*(.17-.46*guard+.26*windup)),
                     ('elbow'+str(s),.67*guard-.37*(1-guard)-.58*windup,0,
                      -s*((1.67+s*.22)*guard+.46*windup+.32*strike)),
                     ('palm'+str(s),.07,-s*.48,0),
                     ('flap'+str(s),-.24-.89*max(0,s*stride)-.22*strike,0,s*.081)])
    return stride,pose


# Black dragon. All joints except the four hips are relative to the breathing chest.
OBSIDIAN, SCALE, RIDGE, HORN = 0x221e26, 0x41383b, 0x68504a, 0xc09a72


def dragon_wing(rig, s):
    wing=Bone(rig,'wing'+str(s),(s*.32,.24,.05))
    elbow=(s*.55,.28,-.48)
    wrist=(s*.96,-.64,.54)
    wing.chain(SCALE,[(0,0,0,.19),(*elbow,.134),(*wrist,.123)],12)
    wing.shape('sail',OBSIDIAN,ZERO,(elbow,(0,-.18,0),wrist))
    for j in range(9):
        t=j/9
        wing.jewel(RIDGE if j%3==0 else SCALE,
                   tuple(a+(b-a)*t for a,b in zip(elbow,wrist)),.15,.165,.142,-s*.42)
    wing.oval(SCALE,wrist,(.14,.13,.17))
    for j in (-1,0,1):
        wing.rod(RIDGE,(s*(.945+j*.065),-.628,.665),
                 (s*(.973+j*.057),-.738,.711),.041,.009)
    wing.chain(RIDGE,[(*wrist,.092),(s*1.03,-.8,.64,.057),(s*1.04,-.97,.77,.003)])
    # Each scallop is a curved sheet between two fingers, drawn on both sides.
    tips=[(s*x,y,z) for x,y,z in ((.55,.28,-.48),(.73,.57,-1.42),
          (1.05,.89,-1.52),(1.48,1.08,-1.41),(1.95,1.16,-1.15),(2.39,1.19,-.68))]
    for i,tip in enumerate(tips):
        x,y,z=tip
        end=(x+s*.05,y+.14,z+.095)
        wing.chain(SCALE,[(*wrist,.074),(*tip,.038),(*end,.003)])
        if i:
            wing.shape('sail',0x372832,ZERO,(wrist,tips[i-1],tip))
        if i==len(tips)-1:
            for j in range(12):
                t=j/13
                wing.jewel(RIDGE if j%3==0 else SCALE,
                    tuple(a+(b-a)*t for a,b in zip(wrist,tip)),.086,.145,.085,-s*.69)


def black_dragon(rig,body):
    body.oval(OBSIDIAN,(0,-.15,-.28),(.49,.48,.83),(-.19,0,0))
    body.oval(SCALE,(0,-.015,.18),(.465,.57,.445))
    neck=Bone(rig,'neck',(0,.24,.23))
    neck.hull(SCALE,ZERO,[(-.27,.423,.35),(-.06,.393,.336,.064),
              (.14,.303,.263,.09),(.33,.221,.222,.03),(.55,.165,.175,-.082),
              (.72,.163,.16,-.06),(.82,.14,.14,.04)],20)
    for i,(y,z,r) in enumerate([(-.56,.17,.19),(-.45,.35,.29),(-.34,.45,.35),
            (-.23,.53,.355),(-.12,.595,.326),(-.01,.61,.30),(.1,.615,.27)]):
        for s in SIDES:
            body.oval(0x503d38,(s*r*.42,y,z-.047),(r*.61,.085,.068),(.07,s*.47,s*.26))
            body.rod(RIDGE,(0,y-.043,z+.038),(s*r*.79,y+.034,z-.065),.018,.006)
            body.jewel(SCALE,(s*r*.89,y+.019,z-.103),.084,.122,.058,-s*.45)
        body.jewel(RIDGE,(0,y-.034,z+.029),.055,.067,.024)
    for i,(y,z,r) in enumerate([(-.05,.368,.294),(.047,.357,.259),(.14,.322,.234),
            (.23,.264,.201),(.316,.196,.173),(.40,.125,.156),(.48,.078,.141),
            (.56,.07,.125),(.637,.085,.115),(.707,.103,.111)]):
        neck.oval(RIDGE,(0,y,z),(r,.061,.055),(-.36,0,0))
        neck.rod(OBSIDIAN,(0,y,z-.26),(0,y+.145,z-.51),.089,0)
        for s in SIDES:
            neck.jewel(SCALE,(s*r,y,z-.138),.073,.107,.115,s*.28)
    head=Bone(rig,'dragonHead',(0,.774,.02),'neck')
    head.hull(OBSIDIAN,ZERO,[(-.19,.08,.074),(-.06,.208,.157),(.094,.214,.144),
              (.25,.158,.087),(.459,.112,.062),(.493,.084,.047)],12,(pi/2,0,0))
    head.rod(SCALE,(0,.157,.09),(0,.345,-.248),.069,0)
    head.oval(SCALE,(0,.085,.107),(.159,.118,.221))
    head.rod(RIDGE,(0,.154,.033),(0,.069,.49),.041,.012)
    jaw=Bone(rig,'jaw',(0,-.067,.045),'dragonHead')
    jaw.hull(SCALE,ZERO,[(-.13,.081,.054),(.025,.163,.083),(.34,.109,.059),
                        (.45,.071,.038)],10,(pi/2,0,0))
    jaw.oval(0x78272a,(0,.046,.238),(.095,.027,.192))
    head.oval(HOT,(0,-.078,.095),(.113,.078,.086))
    for s in SIDES:
        head.oval(LIGHT,(s*.156,.052,.226),(.046,.026,.069),(-.34,s*.53,0))
        head.rod(SCALE,(s*.086,.053,.358),(s*.24,.182,-.09),.036,.068)
        head.chain(RIDGE,[(s*.115,.107,.095,.092),(s*.219,.235,-.113,.075),
                   (s*.26,.35,-.24,.041),(s*.28,.525,-.33,.001)],10)
        head.oval(INK,(s*.074,.047,.418),(.027,.022,.049))
        for j in range(3):
            head.rod(SCALE,(s*.135,.022-j*.059,.117),
                     (s*(.34-j*.03),.121-j*.118,-.242),.066,.001)
        for j in range(7):
            z=.139+.05*j
            x=s*(.202-z*.233)
            head.rod(HORN,(x,-.043,z),(x,-.107-.04*(j==4),z-.013),.019,.001)
            jaw.rod(HORN,(x*.83,.015,z-.043),(x*.86,.074,z-.048),.015,.001)
        dragon_wing(rig,s)
        for j in range(8):
            for k in range(4):
                body.jewel(SCALE if (j+k)%3 else RIDGE,
                    (s*(.477-.022*k*k),-.19+.104*k,.128-.122*j),.038,.096,.105,s*.35)

        for rear in (False,True):
            name=('haunch' if rear else 'foreleg')+str(s)
            leg=Bone(rig,name,(s*(.34 if rear else .32),-.21 if rear else .008,-.62 if rear else .28),'base')
            bend=.18 if rear else -.16
            leg.oval(SCALE,(s*.068,-.165,bend*.43),(.21 if rear else .145,.323,.18),(-bend*2,0,s*.31))
            leg.chain(OBSIDIAN,[(0,0,0,.155),(s*.124,-.392,bend,.126),
                      (s*.164,-.65,-bend*.48,.085),(s*.18,-.758 if rear else -.976,.206,.074)],10)
            leg.rod(RIDGE,(s*.157,-.52,0),(s*.236,-.45,-.23),.046,.001)
            foot=Bone(rig,'paw'+name,(s*.18,-.79 if rear else -1.008,.206),name)
            foot.oval(SCALE,(0,0,.042),(.143,.082,.158))
            for j in range(-1,2):
                foot.oval(OBSIDIAN,(j*.083,-.016,.14),(.061,.06,.113))
                foot.rod(HORN,(j*.083,.004,.19),(j*.104,-.077,.315-.025*abs(j)),.039,.001)

    for i in range(11):
        r=.233-.019*i
        tail=Bone(rig,'tail'+str(i),(0,-.198,-.815) if not i else (0,0,-.249),
                  'torso' if not i else 'tail'+str(i-1))
        tail.rod(OBSIDIAN,(0,0,.028),(0,0,-.264),r,max(.008,r-.021),12)
        tail.rod(RIDGE,(0,r*.78,0),(0,r*1.44+.055,-.175),r*.35,0)
        if i==10:
            tail.jewel(SCALE,(0,0,-.239),.107,.062,.284)
    return None,(0,.33,.6),0xffc464,0xff5721


def dragon_pose(time,moving,windup,since_release,phase):
    cycle=time*(7 if phase==2 else 5.6)
    stride=.295*sin(cycle)*moving
    strike=max(0,1-since_release/.46)
    spread=.46*windup+.56*strike+.12*(phase==2)
    pose=[('torso',.025*sin(time*2.4)-.092*windup+.115*strike,0,-stride*.11),
          ('neck',-.23*windup+.39*strike,.069*sin(time*1.7),0),
          ('dragonHead',.365+.065*sin(time*2.2)-.045*windup-.215*strike,-stride*.35,0),
          ('jaw',.058+.48*windup+.83*strike,0,0)]
    for s in SIDES:
        pose.append(('wing'+str(s),-.053*sin(time*2.4),-s*(.12+spread),s*(spread+.034*sin(time*2.4))))
        for leg,direction in [('foreleg',s),('haunch',-s)]:
            angle=direction*stride
            name=leg+str(s)
            pose.extend([(name,angle,0,0),('paw'+name,-angle,0,0)])
    for i in range(11):
        pose.append(('tail'+str(i),-.175 if i==0 else .035,
                     .126*sin(2.25*time-i*.43)+.08+.058*windup,0))
    return moving*cos(cycle),pose


GOBLINS={'goblinBlade':'cleaver','goblinBrute':'hammer','goblinShooter':'sling','goblinOracle':'totem'}
MOSS, OLIVE, HIDE, EDGE, BRASS = 0x65ae46, 0x88bf55, 0x503121, 0x926037, 0xc79640


def goblin_legs():
    thigh,shin,boot=[Bone([],name) for name in ('thigh','shin','boot')]
    thigh.hull(MOSS,ZERO,[(-.403,.091,.094,.03),(-.32,.129,.137,.032),
               (-.17,.157,.161),(-.05,.147,.137),(.035,.11,.121)],18)
    thigh.oval(MOSS,(0,-.211,.078),(.113,.178,.11),(-.19,0,0))
    shin.oval(MOSS,(0,.015,.018),(.109,.108,.119))
    shin.hull(HIDE,ZERO,[(-.305,.085,.093),(-.16,.105,.115),(-.056,.117,.129)],14)
    for i in range(4):
        y=-.28+.061*i
        r=.097+i*.008
        shin.hull(EDGE,ZERO,[(y,r,r+.006),(y+.022,r+.002,r+.011)],14)
        shin.rod(0x704229,(-.066,y,r-.01),(.066,y+.058,r),.012)
    for z in (.095,.166):
        boot.rod(EDGE,(-.079,-.021,z),(.079,-.021,z),.024)
    return {'hip':thigh.parts,'knee':shin.parts,'ankle':boot.parts}


def goblin(rig,body,kind):
    weapon=GOBLINS[kind]
    body.hull(MOSS,ZERO,[(-.24,.193,.141),(-.1,.232,.152),(.08,.201,.151),
               (.25,.275,.174),(.41,.35,.212),(.522,.305,.17),(.585,.174,.121)],20)
    for s in SIDES:
        body.oval(OLIVE,(s*.155,.368,.138),(.176,.127,.093),(0,s*.19,s*.11))
        body.oval(MOSS,(s*.18,.5,-.043),(.222,.117,.15),(0,0,-s*.38))
        for j in range(3):
            body.oval(0x76b548,(s*.078,.206-j*.074,.149),(.082,.054,.049))
        body.oval(0x587635,(s*.14,.284,-.116),(.158,.238,.088),(0,0,-s*.43))
    body.hull(0x203c27,ZERO,[(-.32,.261,.176),(-.145,.239,.169),(-.042,.205,.148)],16)
    body.plate(0x30492c,(0,-.128,.191),[(-.128,.025),(.128,.025),(.094,-.285),
               (0,-.34),(-.096,-.3)],.022)
    body.hull(HIDE,ZERO,[(-.111,.249,.194),(-.052,.243,.19),(.007,.232,.187)],20)
    for y in (-.106,-.006):
        body.hull(EDGE,ZERO,[(y,.249,.194),(y+.012,.249,.194)],20)
    body.rod(BRASS,(0,-.047,.183),(0,-.047,.224),.086,.079,10)
    body.ring(0x785027,(0,-.047,.227),.056,.009)
    body.jewel(BRASS,(0,-.047,.238),.026,.039,.008)

    head=Bone(rig,'goblinHead',(0,.576,.143))
    head.oval(MOSS,(0,.115,0),(.183,.211,.174))
    head.oval(0x638637,(0,-.018,.071),(.156,.134,.15))
    head.oval(0x361e18,(0,-.046,.195),(.114,.049,.036))
    head.oval(OLIVE,(0,-.095,.158),(.113,.053,.066))
    head.oval(OLIVE,(0,.087,.166),(.046,.099,.051),(-.38,0,0))
    head.oval(OLIVE,(0,.022,.216),(.067,.04,.054))
    for s in SIDES:
        head.plate(MOSS,(s*.14,.084,0),[(-.02,.095),(.081,.114),(.239,.179),
                   (.167,.043),(.065,-.046),(-.012,-.027)],.046,(0,s*.36,0),.014,s)
        head.plate(0x967040,(s*.16,.089,.035),[(0,.068),(.161,.135),(.077,.015),
                   (.014,-.012)],.014,(0,s*.36,0),.005,s)
        head.oval(0x29331a,(s*.077,.103,.14),(.067,.047,.029),(0,s*.35,s*.29))
        head.oval(LIGHT,(s*.079,.1,.16),(.037,.021,.014),(0,s*.4,s*.22))
        head.oval(INK,(s*.075,.101,.174),(.008,.017,.005))
        head.oval(MOSS,(s*.079,.146,.146),(.093,.038,.045),(0,s*.27,s*.41))
        head.oval(OLIVE,(s*.116,.035,.12),(.059,.049,.063),(0,0,s*.42))
        head.oval(0x36331a,(s*.036,.014,.257),(.014,.008,.009))
        head.rod(BONE,(s*.084,-.079,.217),(s*.098,.008,.245),.019,.001)
        for j in range(3):
            head.rod(BONE,(s*(.013+.024*j),-.019,.228),(s*(.012+.024*j),-.046,.231),.011,0)
        arm=Bone(rig,'gobArm'+str(s),(s*.335,.426,0))
        arm.oval(MOSS,(s*.029,-.016,0),(.158,.165,.162))
        arm.oval(OLIVE,(s*.044,-.16,.028),(.127,.19,.129),(-.18,0,0))
        wrist=Bone(rig,'gobWrist'+str(s),(s*.048,-.292,.022),'gobArm'+str(s))
        wrist.hull(HIDE,ZERO,[(-.259,.082,.086),(-.127,.111,.117),(.032,.118,.124)],14)
        for j in range(3):
            y=-.224+.099*j
            r=.097+.014*j
            wrist.hull(EDGE,ZERO,[(y,r,r),(y+.035,r+.003,r+.008)],14)
            wrist.jewel(BRASS,(0,y+.018,r+.006),.013,.013,.008)
        wrist.oval(MOSS,(0,-.313,0),(.099,.12,.087))
        for j in range(4):
            wrist.oval(OLIVE,(-s*.025,-.26-j*.034,.054),(.064,.022,.045))
        wrist.oval(MOSS,(-s*.079,-.29,.037),(.042,.061,.038))
    tool=Bone(rig,weapon,(0,-.315,.023),'gobWrist-1')
    tool.rod(HIDE,(0,0,-.216),(0,0,.442),.033)
    for z in (-.208,.134,.281):
        tool.rod(BRASS,(0,0,z),(0,0,z+.029),.043)
    if weapon=='sling':
        head.hull(HIDE,ZERO,[(.181,.184,.182),(.223,.171,.164)],20)
        head.jewel(BRASS,(0,.201,.18),.038,.033,.013)
    if weapon=='hammer':
        for s in SIDES:
            shoulder=Bone(rig,'pauldron'+str(s),parent='gobArm'+str(s))
            shoulder.hull(HIDE,ZERO,[(-.014,.184,.181),(.073,.167,.152),(.137,.108,.109)],14)
            shoulder.hull(BRASS,ZERO,[(-.024,.186,.186),(.002,.186,.186)],14)
            for j in (-1,0,1):
                shoulder.rod(BONE,(s*.08,.099,j*.079),(s*.168,.218,j*.13),.039,.001)
    if weapon=='cleaver':
        tool.plate(0x535d65,(-.025,0,.33),[(-.145,.261),(.048,.204),(.088,.046),
                   (.052,-.193),(-.096,-.281),(-.168,-.07)],.074,(0,-.54,0),.012)
        tool.plate(0xbcc8c8,(-.025,0,.33),[(-.15,.261),(-.18,-.07),(-.101,-.28),
                   (-.074,-.237),(-.128,-.06),(-.115,.228)],.084,(0,-.54,0))
        tool.jewel(BRASS,(0,0,.388),.042,.054,.019)
    elif weapon=='hammer':
        tool.hull(0x424243,(0,0,.39),[(-.209,.146,.139),(-.162,.19,.163),
                  (.162,.19,.163),(.209,.146,.139)],8)
        for y in (-.173,.123):
            tool.hull(BRASS,(0,0,.39),[(y,.194,.17),(y+.044,.194,.17)],8)
        tool.jewel(0x787779,(0,0,.56),.088,.113,.036)
    elif weapon=='sling':
        for s in SIDES:
            tool.chain(EDGE,[(0,0,.24,.044),(s*.17,0,.34,.027),(s*.325,0,.21,.014)])
            tool.rod(BONE,(s*.325,0,.21),(0,.037,-.145),.005)
        tool.rod(0xab9676,(0,.05,-.15),(0,.05,.501),.014)
        tool.jewel(HOT,(0,.05,.511),.035,.035,.086)
    else:
        tool.ring(BRASS,(0,0,.533),.133,.019,(pi/2,0,0))
        tool.jewel(HOT,(0,0,.533),.078,.079,.139)
        for s in SIDES:
            head.chain(BONE,[(s*.142,.217,-.06,.052),(s*.218,.273,-.091,.035),
                       (s*.243,.385,-.116,.001)])
    return (.157,.122,.803,HIDE,EDGE),(0,-.046,.249),0xffbe3b,0x94eaff


def goblin_pose(kind,time,moving,windup,age):
    stride=sin(time*(6 if kind=='goblinBrute' else 9))*.42*moving
    strike=max(0,1-age/.36)
    ranged=kind in ('goblinOracle','goblinShooter')
    pose=[('torso',.093+.026*sin(time*3)-.138*windup+.19*strike,
           stride*.34+.36*(windup-strike)*(not ranged),-.087*stride),
          ('goblinHead',-.068-.12*windup,-.26*stride,0)]
    for s in SIDES:
        reach=(1.07 if ranged else 1.94)*windup if s<0 else .35*windup
        pose.extend([('gobArm'+str(s),-.18-s*stride*.63-reach-(1.16 if s<0 else .24)*strike,0,s*.31),
                     ('gobWrist'+str(s),-.43-.18*windup,-s*.09,-s*.28)])
    # The staff stays upright at rest. The crossbow levels as the arm rises.
    rest={'goblinOracle':-.66,'goblinShooter':.27}.get(kind,.47)
    aim={'goblinOracle':.64,'goblinShooter':1.76}.get(kind,1.49)
    pose.append((GOBLINS[kind],rest+(aim-rest)*max(windup,strike),0,0))
    return stride,pose


# The seventh guardian carries a pair of outward-facing crescent sabres.
BRONZE, GILT, MAIL, FUR = 0x865029, 0xe5b768, 0x272633, 0x928584


def lion_mask(part,x,y,z,r):
    part.oval(BRONZE,(x,y,z),(r,r*1.08,r*.53))
    for i in range(16):
        a=pi*i/8
        part.jewel(GILT if i%2 else 0xbb8147,(x+r*.82*sin(a),y+r*.84*cos(a),z+r*.31),
                   r*.205,r*(.46+.12*cos(3*a)),r*.19,-a)
    for s in SIDES:
        part.oval(GILT,(x+s*r*.33,y+r*.21,z+r*.51),(r*.42,r*.144,r*.14),(0,0,s*.41))
        part.oval(INK,(x+s*r*.29,y+.04*r,z+r*.524),(r*.16,r*.097,r*.08))
        part.oval(0xb77c42,(x+s*r*.175,y-r*.24,z+r*.6),(r*.246,r*.204,r*.166))
        part.rod(BONE,(x+s*r*.25,y-r*.34,z+r*.65),(x+s*r*.25,y-r*.59,z+r*.66),r*.062,.001)
    part.jewel(MAIL,(x,y-r*.126,z+r*.765),r*.2,r*.135,r*.068)


def lion_legs():
    hip,knee,boot=[Bone([],n) for n in ('thigh','knee','boot')]
    hip.oval(MAIL,(0,-.19,0),(.186,.267,.184))
    knee.hull(MAIL,ZERO,[(-.326,.111,.117),(-.178,.127,.137),(.04,.161,.149)],16)
    for j in range(11):
        a=2*pi*j/11
        knee.jewel(FUR,(.14*sin(a),-.101,.15*cos(a)),.061,.092,.045,.14*sin(a))
    lion_mask(knee,0,.026,.153,.116)
    for y in (-.298,-.201):
        knee.hull(BRONZE,ZERO,[(y,.137,.145),(y+.032,.139,.148)])
    for j in range(3):
        boot.oval(BRONZE,(0,-.033,.12+j*.063),(.129,.056,.059))
    return dict(hip=hip.parts,knee=knee.parts,ankle=boot.parts)


def crescent(rig,s):
    sword=Bone(rig,'crescent'+str(s),(s*.343,-.534,.292),'lionArm'+str(s))
    sword.rod(MAIL,(0,-.209,0),(0,.177,0),.033)
    for y in (-.186,-.151,.113,.145):
        sword.rod(GILT,(0,y,0),(0,y+.023,0),.048)
    sword.rod(BRONZE,(-.154,.14,0),(.154,.14,0),.034)
    for side in SIDES:
        sword.rod(GILT,(side*.125,.14,0),(side*.186,.21,0),.037,0)
    lion_mask(sword,0,.143,.016,.055)
    # A continuous bright cutting edge follows the dark, recurved blade.
    outer=[(.089+.112*sin(t*pi*.94)-.223*t**5,.18+1.19*t) for t in (i/24 for i in range(25))]
    inner=[(-.062-.056*t+.061*sin(pi*t)-.031*sin(2*pi*t),.18+1.19*t) for t in (i/24 for i in range(24))]
    sword.plate(0x1c1d28,ZERO,outer+inner[::-1],.068,bevel=.009,side=s)
    edge=[(x-.021*(1-i/25),y) for i,(x,y) in enumerate(outer)]
    sword.plate(0xada399,ZERO,outer+edge[::-1],.083,bevel=.002,side=s)
    for face in SIDES:
        z=.046*face
        for r in (.036,.066,.092):
            sword.ring(GILT,(s*.049,.677,z),r,.004)
        for j in range(7):
            for sign in SIDES:
                sword.chain(GILT,[(s*(.01+.013*j),.677,z,.0035),
                    (s*(.144-.019*j),.677+sign*.119,z,.004),
                    (s*(.016+.016*j),.677+sign*(.331-.021*j),z,.001)],5)


def lion_guard(rig,body):
    body.hull(MAIL,ZERO,[(-.217,.317,.194),(-.04,.304,.207),(.255,.419,.245),
                          (.47,.469,.263),(.586,.305,.194)],20)
    body.hull(BRONZE,ZERO,[(-.127,.341,.242),(.033,.326,.235),(.22,.401,.256)],20)
    for y,r in [(-.125,.35),(-.068,.347),(.017,.343),(.148,.397)]:
        body.hull(GILT,ZERO,[(y,r,.254),(y+.017,r,.254)],24)
    lion_mask(body,0,.307,.217,.191)
    body.jewel(GILT,(0,-.044,.255),.085,.074,.023)
    cape=Bone(rig,'lionCape',(0,.481,-.204))
    cape.cape(0x401f28,.753,1.375,-.458)
    for j in range(-3,4):
        x=j*.119
        top=(x*1.85,1.339-.045*abs(j),-.553)
        body.rod(MAIL,(x,.27,-.195),top,.016)
        body.jewel(BRONZE,top,.031,.073,.033,-x)
        if j%2:
            flag=Bone(rig,'pennant'+str(j),top)
            flag.cape(0xb2a390,.106,.297,-.175)
    head=Bone(rig,'lionHelm',(0,.611,.182))
    head.oval(MAIL,ZERO,(.164,.197,.167))
    head.hull(BRONZE,ZERO,[(.014,.18,.183),(.119,.153,.157),(.208,.038,.045)],20)
    head.ring(GILT,(0,.038,0),.179,.012,(pi/2,0,0))
    mask_eyes(head,.06,-.009,.157,.043)
    head.jewel(GILT,(0,.034,.183),.036,.113,.026)
    head.jewel(0xb78249,(0,-.124,.131),.099,.105,.057)
    mane=Bone(rig,'crimsonMane',(0,.708,-.052))
    for j in range(96):
        a=j*2.39996
        x=.37*sin(a)
        h=.367+.179*cos(j*1.67)
        locks=[]
        for k in range(7):
            t=k/6
            locks.append((x*(.36+1.23*t)+.037*sin(j+12*t)+.158*t*t,
                          .018+h*t+.076*sin(t*pi)+.018*cos(j+12*t),
                          .045+.114*cos(a)-.273*t*t+.045*sin(j+6*t),
                          .049*(1-t**2)+.001))
        mane.shape('lock',(0x851623,0xa82630,0x661425,0xc83e3d)[j%4],ZERO,(locks,))
    for s in SIDES:
        head.chain(0xc2afa1,[(s*.115,-.104,.098,.066),(s*.219,-.086,.153,.046),
                  (s*.31,-.028,.173,.027),(s*.371,.081,.127,.002)],12)
        for i in range(5):
            head.rod(GILT,(s*(.025+i*.022),.004,.167),(s*(.026+i*.02),-.147,.139),.009)
        body.oval(BRONZE,(s*.276,.337,.139),(.157,.186,.103))
        for i in range(6):
            body.jewel(GILT,(s*(.171+i*.038),.297+i*.017,.25-.015*i),.035,.14,.041,-s*.56)
        body.oval(BRONZE,(s*.288,-.153,.068),(.21,.082,.207),(0,0,-s*.322))
        for j in range(4):
            a=(j+.5)*.361
            body.jewel(BRONZE,(s*.35*sin(a),-.211,.246*cos(a)),.074,.143,.068,-s*a*.44)
        arm=Bone(rig,'lionArm'+str(s),(s*.43,.446,0))
        arm.oval(MAIL,(s*.097,-.116,.012),(.185,.273,.17),(0,0,s*.461))
        arm.oval(FUR,(s*.065,.034,0),(.227,.197,.217))
        for j in range(13):
            a=2*pi*j/13
            arm.jewel(FUR,(s*.063+.202*cos(a),-.049,.194*sin(a)),.048,.131,.049,.21*cos(a))
        lion_mask(arm,s*.075,.06,.179,.165)
        arm.chain(MAIL,[(s*.161,-.226,.019,.128),(s*.248,-.373,.116,.139),(s*.343,-.534,.292,.089)])
        for t in (.08,.16,.72,.83):
            arm.rod(GILT,(s*(.167+t*.165),-.24-.276*t,.033+.254*t),
                    (s*(.179+t*.165),-.261-.276*t,.05+.254*t),.143-.026*t)
        arm.rod(BRONZE,(s*.19,-.269,.064),(s*.302,-.446,.227),.144,.117)
        gauntlet(arm,(s*.343,-.534,.292),s,MAIL,BRONZE)
        crescent(rig,s)
    return (.21,.145,.925,MAIL,BRONZE),(0,.303,.328),0xffc455,0xff6b42


def lion_pose(time,moving,windup,age,phase):
    stride=.31*moving*sin(time*(6.7 if phase==2 else 5.4))
    breath=sin(time*2.6)
    lift=windup if age>.49 else max(0,1-age/.105)
    sweep=max(0,1-abs(age-.105)/(.105 if age<.105 else .385))
    pose=[('torso',.067+.023*breath-.14*lift+.194*sweep,.32*stride+.27*(lift-sweep),0),
          ('lionHelm',-.06+.1*lift,-.32*stride,0),
          ('lionCape',.087+.07*breath+.32*sweep+.18*abs(stride),.25*stride,0),
          ('crimsonMane',-.09+.083*breath-.32*sweep,.143*sin(time*3.1),stride*.33)]
    for j in (-3,-1,1,3):
        pose.append(('pennant'+str(j),.27+.16*sin(time*4+j),0,-j*.269))
    for s in SIDES:
        power=1 if phase==2 or s<0 else .55
        pose.extend([('lionArm'+str(s),-.54*stride*s-.78*lift*power-.41*sweep,
                      -s*.47*sweep,s*(.077+.32*lift-.17*sweep)),
                     ('crescent'+str(s),.19+.21*lift+1.8*power*sweep,
                      s*.14,-s*(.47+.41*lift-.22*sweep))])
    return stride,pose


CINDER={'cinderPike':'slash','cinderGuard':'slam','cinderBolt':'orb','cinderRite':'storm'}
IRON, STEEL, RUSSET = 0x252631, 0x635f61, 0x8d2921


def cinder_shield(rig,heavy):
    shield=Bone(rig,'kiteShield',(.044,-.438,.326),'shieldArm')
    w=.342 if heavy else .279
    outline=[(-w,.566),(0,.522),(w,.566),(.92*w,-.048),(.69*w,-.382),
             (0,-.719),(-.69*w,-.382),(-.92*w,-.048)]
    shield.plate(STEEL,ZERO,outline,.068,bevel=.012)
    shield.plate(0x1a1921,(0,0,.04),[(x*.935,y*.956) for x,y in outline],.026)
    for a,b in zip(outline,outline[1:]+outline[:1]):
        for i in range(6):
            t=i/6
            shield.oval(0x988678,((a[0]*(1-t)+b[0]*t)*.874,(a[1]*(1-t)+b[1]*t)*.898,.056),(.011,.011,.009))
    shield.rod(STEEL,(0,-.58,.059),(0,.448,.059),.014)
    shield.ring(BRONZE,(0,.112,.062),.129,.012)
    for i in range(8):
        a=i*pi/4
        shield.jewel(STEEL,(.095*sin(a),.112+.095*cos(a),.069),.032,.096,.023,-a)
    for s in SIDES:
        for j in range(4):
            x=s*w*(.62-.075*j)
            y=.387-.222*j
            shield.rod(STEEL,(x,y,.054),(x,y,.078),.037,.034)
            shield.rod(0xb5a18d,(x,y,.078),(x,y,.139),.033,.001)
    shield.rod(STEEL,(0,.112,.061),(0,.112,.177),.069,.006)


def cinder_knight(rig,body,kind):
    role=CINDER[kind]
    heavy=role=='slam'
    body.hull(IRON,ZERO,[(-.236,.208,.154),(-.053,.173,.134),(.14,.182,.157),
                          (.313,.267,.211),(.439,.275,.158),(.51,.129,.119)],18)
    body.hull(0x422922,ZERO,[(-.074,.212,.171),(.012,.205,.17)])
    body.ring(BRONZE,(0,-.034,.176),.046,.012)
    for s in SIDES:
        body.oval(STEEL,(s*.245,.409,0),(.146,.114,.164),(0,0,-s*.28))
        body.oval(IRON,(s*.252,.382,0),(.149,.102,.168))
        body.rod(BRONZE,(s*.125,.46,.119),(s*.196,.099,.084),.014)
        body.plate(RUSSET,(s*.099,.289,.191),[(-.079,.105),(.085,.14),(.073,-.081),
                   (0,-.145),(-.068,-.075)],.013,(.08,s*.34,0),.004,s)
        for i in range(4):
            body.jewel(0xb69864,(s*(.024+.029*i),.301+.02*i,.232-.011*i),.019,.061,.011,-s*.82)
    for i in range(14):
        a=2*pi*i/14
        body.plate(RUSSET if i%3 else IRON,(.218*sin(a),-.239,.178*cos(a)),
                   [(-.041,.169),(.041,.169),(.062,-.154),(0,-.205),(-.062,-.154)],
                   .017,(-.293,a,0),.003)
    head=Bone(rig,'visor',(0,.515,.027))
    head.hull(IRON,ZERO,[(-.055,.137,.122),(.107,.143,.157),(.213,.143,.141),
                        (.293,.093,.096),(.323,.023,.023)],18)
    head.hull(STEEL,ZERO,[(.141,.16,.176),(.21,.147,.148),(.309,.048,.046),(.33,.011,.01)],16)
    head.rod(BRONZE,(0,.33,0),(0,.366,0),.041)
    for j in range(-4,5):
        a=j*.261
        head.rod(STEEL,(.133*sin(a),-.026,.132*cos(a)),(.146*sin(a),.107,.165*cos(a)),.009)
    mask_eyes(head,.054,.124,.158,.034,.09)
    crest=Bone(rig,'plume',(0,.351,0),'visor')
    for j in range(15):
        a=2*pi*j/15
        crest.shape('lock',0xa42423 if j%2 else 0x65111c,ZERO,([(0,0,0,.02),
            (.047*sin(a),.089,.044*cos(a),.029),(.064*sin(a),.124+.053*cos(a),-.09,.031),
            (.076*sin(a),.066+.062*cos(a),-.201,.018),(.071*sin(a),-.035+.064*cos(a),-.26,.001)],))
    for s,name in [(-1,'lanceArm'),(1,'shieldArm')]:
        arm=Bone(rig,name,(s*.277,.368,0))
        end=(s*.044,-.438,.228 if s>0 else .105)
        arm.chain(IRON,[(0,0,0,.096),(s*.067,-.236,-.032,.074),(*end,.064)])
        for j in range(4):
            t=j/4
            arm.rod(STEEL,(s*.06,-.231-.193*t,-.032+(end[2]+.032)*t),
                    (s*.06,-.274-.193*t,-.032+(end[2]+.032)*(t+.23)),.091-.018*t,.078-.018*t)
        gauntlet(arm,end,s,IRON,STEEL)
    cinder_shield(rig,heavy)
    lance=Bone(rig,'emberLance',(-.044,-.438,.105),'lanceArm')
    lance.rod(0x542c1c,(0,0,-.723),(0,0,.831),.026)
    for z in (-.731,-.144,.128,.682,.772):
        lance.rod(BRONZE,(0,0,z),(0,0,z+.062),.039)
    lance.hull(0xc18346,ZERO,[(.816,.033,.032),(.917,.076,.041),
               (1.12,.052,.024),(1.375,.001,.001)],8,(pi/2,0,0))
    lance.jewel(HOT,(0,0,1.085),.031,.049,.296)
    if role=='orb':
        for s in SIDES:
            lance.chain(STEEL,[(0,0,.684,.044),(s*.191,0,.782,.035),(s*.372,0,.61,.01)])
            lance.rod(BONE,(s*.372,0,.61),(0,0,.256),.004)
    if role=='storm':
        lance.ring(BRASS,(0,0,.951),.153,.019,(pi/2,0,0))
        Bone(rig,'riteCape',(0,.401,-.145)).cape(0x551622,.384,1.192,-.4)
    if heavy:
        for s in SIDES:
            lance.jewel(BRONZE,(s*.087,0,.925),.116,.063,.186)
            body.rod(STEEL,(s*.304,.463,0),(s*.412,.647,0),.051,0)
    return (.124,.112,.85,IRON,STEEL),(0,.289,.243),0xff8032,0xffcd63


def cinder_pose(kind,time,moving,windup,age):
    role=CINDER[kind]
    stride=moving*.392*sin(time*(5.6 if role=='slam' else 7.4))
    hit=max(0,1-age/.37)
    ready=max(windup,hit)
    lean=.047+.019*sin(time*2.8)+.126*hit
    turn=.18*stride+.24*(hit-windup)
    arm=-.18+.46*stride-.51*windup-.97*hit
    pitch=.395
    yaw=-.64
    if role=='slash':
        yaw+=-.51*windup+1.08*hit
        pitch-=.43*ready
    elif role=='slam':
        pitch+=-1.22*windup+.39*hit
    elif role=='orb':
        yaw+=.64*ready
        pitch-=.395*ready
    else:
        pitch=-1.06-.37*ready
    return stride,[('torso',lean,turn,0),('visor',-lean*.66,-turn,.016*sin(time*3)),
                   ('plume',.18*stride+.24*hit,0,.068*sin(time*4)),
                   ('shieldArm',-.096-.17*stride-.26*windup,0,.067),
                   ('kiteShield',.088+.16*stride+.193*windup,.39-.35*windup,.042),
                   ('lanceArm',arm,0,-.198-.23*windup),
                   ('emberLance',pitch-arm-lean,yaw-turn,0)]


TIGER_GOLD, TIGER_BLUE, TAN = 0xffd574, 0x2442a3, 0xcb805a


def tiger_legs():
    thigh,boot,shoe=[Bone([],name) for name in ('thigh','boot','shoe')]
    thigh.hull(TIGER_BLUE,ZERO,[(-.465,.109,.117),(-.365,.139,.146),
               (-.18,.166,.158),(-.06,.159,.166),(.027,.133,.142)],20)
    for s in SIDES:
        for i in range(3):
            thigh.jewel(TIGER_GOLD,(s*.104,-.302+.041*i,.091),.022,.066,.019,-s*.54)
    boot.hull(INK,ZERO,[(-.349,.097,.1),(-.205,.117,.132),(-.054,.14,.148),(.045,.134,.145)],18)
    boot.oval(TIGER_BLUE,(0,.009,.099),(.132,.126,.068))
    for y in (-.301,-.249,-.107):
        r=.115 if y<-.2 else .143
        boot.hull(TIGER_GOLD,ZERO,[(y,r,r+.008),(y+.02,r,r+.009)],16)
    for j in range(4):
        shoe.rod(BONE,(-.07,-.013,.087+.04*j),(.07,-.013,.087+.04*j),.009)
    return dict(hip=thigh.parts,knee=boot.parts,ankle=shoe.parts)


def tiger_champion(rig,body):
    body.hull(TAN,ZERO,[(-.183,.227,.151),(.015,.242,.179),(.163,.258,.2),
              (.347,.331,.206),(.464,.366,.187),(.553,.197,.148)],24)
    body.oval(TAN,(0,.128,.059),(.245,.23,.154))
    body.rod(TAN,(0,.481,0),(0,.678,0),.145)
    body.hull(INK,ZERO,[(-.312,.127,.128),(-.189,.304,.195),(-.055,.269,.193)],20)
    body.hull(0x211a1b,ZERO,[(-.135,.302,.211),(.036,.269,.202)],24)
    body.plate(0xcac3b4,(0,-.043,.213),[(-.183,.079),(-.09,.135),(.09,.135),(.183,.079),
               (.171,-.084),(.082,-.132),(-.082,-.132),(-.171,-.084)],.029,bevel=.009)
    for radius in (.077,.103):
        body.ring(GILT,(0,-.043,.238),radius,.009)
    for i in range(12):
        a=i*pi/6
        body.jewel(BRONZE,(.143*sin(a),-.043+.107*cos(a),.241),.011,.015,.007,a)
    body.jewel(TIGER_GOLD,(0,-.043,.246),.059,.068,.014)
    body.jewel(HOT,(0,-.043,.264),.021,.027,.009)
    cape=Bone(rig,'championCape',(0,.561,-.064))
    cape.shape('mantle',TIGER_GOLD,ZERO,(0,))
    cape.shape('mantle',0x9e1717,ZERO,(1,))
    cape.shape('mantle',INK,ZERO,(2,))
    body.hull(TIGER_GOLD,ZERO,[(.487,.405,.232),(.548,.297,.205),(.595,.167,.155)],32)
    head=Bone(rig,'tigerMask',(0,.704,.049))
    head.oval(TAN,(0,-.055,.026),(.158,.182,.157))
    head.oval(INK,(0,.053,0),(.192,.216,.187))
    head.hull(TIGER_GOLD,ZERO,[(-.088,.174,.161,.025),(.025,.195,.192,.01),
              (.152,.176,.171),(.235,.113,.109),(.264,.044,.047)],28)
    head.jewel(INK,(0,.148,.18),.054,.066,.02)
    head.jewel(HOT,(0,.148,.199),.032,.039,.014)
    head.oval(INK,(0,-.045,.211),(.05,.031,.032))
    head.oval(0x59241c,(0,-.119,.176),(.065,.013,.009))
    for s in SIDES:
        body.oval(TAN,(s*.157,.35,.139),(.181,.126,.107),(0,s*.17,s*.108))
        body.rod(TIGER_GOLD,(s*.21,-.121,.142),(s*.045,-.29,.145),.016)
        body.oval(TIGER_GOLD,(s*.231,-.049,.151),(.048,.072,.021),(0,s*.83,0))
        body.ring(GILT,(s*.052,.518,.236),.042,.012)
        body.rod(BRONZE,(s*.053,.517,.227),(s*.36,.465,.134),.019)
        head.rod(TIGER_GOLD,(s*.122,.168,0),(s*.234,.264,-.048),.072,.004)
        head.jewel(INK,(s*.161,.208,.045),.029,.048,.014,-s*.85)
        for j in range(10):
            a=j*.261
            head.oval(0xfff8e4,(s*(.169+.022*sin(a)),.147-j*.034,-.013+j*.009),
                      (.047,.065,.075),(0,0,s*.19))
        head.oval(INK,(s*.088,.027,.166),(.099,.062,.031),(0,s*.4,s*.32))
        head.oval(TAN,(s*.084,.027,.185),(.065,.035,.021),(0,s*.34,s*.31))
        head.oval(INK,(s*.078,.028,.201),(.043,.015,.009),(0,s*.27,s*.24))
        head.oval(LIGHT,(s*.074,.029,.209),(.018,.008,.005))
        head.oval(TIGER_GOLD,(s*.051,-.065,.173),(.068,.044,.038))
        for j in range(3):
            head.chain(INK,[(s*(.025+.029*j),-.052,.214-.013*j,.008),
                      (s*(.041+.029*j),-.091,.199-.012*j,.009),
                      (s*(.068+.032*j),-.098,.169-.018*j,.003)])
            head.chain(INK,[(s*.153,.097+.035*j,.098-.021*j,.017),
                       (s*.094,.116+.038*j,.157-.032*j,.012),
                       (s*.049,.095+.052*j,.181-.033*j,.002)])
        arm=Bone(rig,'tigerArm'+str(s),(s*.324,.416,0))
        # Overlapping striped shoulder panels follow the punching arm.
        panels = [(.146,.073),(.117,.133),(.058,.177),(.029,.185),(-.06,.196),(-.096,.201)]
        for j, (y, r) in enumerate(panels[1:], 1):
            last_y, last_r = panels[j-1]
            arm.hull(INK if j in (3,5) else TIGER_GOLD,ZERO,
                     [(y,r,r+.013),(last_y,last_r,last_r+.013)],24,(0,0,-s*.34))
        arm.oval(TAN,(0,-.025,0),(.136,.149,.149))
        arm.oval(TAN,(0,-.187,0),(.118,.209,.125))
        fore=Bone(rig,'tigerFist'+str(s),(0,-.333,0),'tigerArm'+str(s))
        fore.oval(TAN,(0,0,0),(.085,.088,.085))
        fore.hull(TAN,ZERO,[(-.309,.066,.071),(-.212,.081,.087),
                  (-.104,.106,.105),(.033,.081,.084)],18)
        fore.hull(BONE,ZERO,[(-.301,.077,.079),(-.229,.088,.092)],18)
        fore.oval(TAN,(0,-.367,0),(.096,.115,.099))
        for j in range(4):
            fore.oval(0xb16848,(-s*.032,-.307-j*.036,.048),(.066,.024,.051))
        fore.oval(TAN,(-s*.072,-.338,.042),(.041,.066,.039),(0,0,-s*.34))
    return (.164,.137,.918,INK,TIGER_BLUE),(0,-.043,.27),0xffdc87,0xe52518


def tiger_pose(time,moving,windup,age,phase):
    stride=.414*moving*sin(time*(8 if phase==2 else 6.5))
    lead=1 if phase==2 else -1
    extend=max(0,1-abs(age-.084)/(.084 if age<.084 else .324))
    load=windup if age>.41 else max(0,1-age/.084)
    turn=lead*(.42*load-.62*extend)+stride*.41
    pose=[('torso',.047+.018*sin(time*3)+.157*extend-.087*load,turn,0),
          ('tigerMask',-.04-.086*extend,-turn*.72,-.044*load),
          ('championCape',.052+.086*sin(time*4)+.24*abs(stride)+.39*extend,-turn*.51,.064*stride)]
    for s in SIDES:
        punch=extend if s==lead else 0
        guard=.48 if s!=lead else .16
        pose.extend([('tigerArm'+str(s),-guard-.38*s*stride+.38*load*(s==lead)-1.47*punch,
                      -s*.21*punch,s*(.22+.29*load-.18*punch)),
                     ('tigerFist'+str(s),-(.48+guard+.74*load)*(1-punch),0,-s*.19)])
    return stride,pose


RING_CREW={'ringHook':'slash','ringSlam':'slam','ringShot':'orb','ringStorm':'storm'}
CRIMSON, SATIN, BEARD = 0xa41a2d, 0xf3eeea, 0x231e26


def ring_legs():
    thigh,shin,shoe=[Bone([],n) for n in ('thigh','shin','shoe')]
    thigh.hull(SATIN,ZERO,[(-.403,.117,.122),(-.329,.152,.164),(-.186,.166,.176),
                           (-.076,.154,.151),(.026,.123,.127)],20)
    thigh.hull(CRIMSON,ZERO,[(-.369,.012,.023,.133),(-.242,.081,.046,.143),
                            (-.12,.111,.067,.127),(.014,.125,.08,.088)],16)
    shin.oval(SATIN,(0,.018,.021),(.129,.132,.147))
    shin.hull(CRIMSON,ZERO,[(-.314,.089,.092),(-.204,.105,.114),(-.067,.125,.131)],18)
    shin.hull(GILT,ZERO,[(-.145,.127,.137),(-.088,.136,.145)],18)
    for i in range(5):
        y=-.304+i*.036
        for side in SIDES:
            shin.rod(SATIN,(side*.045,y,.094+i*.009),(-side*.045,y+.034,.103+i*.009),.006)
            shin.oval(BRONZE,(side*.046,y,.094+i*.009),(.011,.012,.008))
    shoe.hull(SATIN,ZERO,[(-.106,.097,.206,.071),(-.077,.102,.211,.071)],18)
    shoe.oval(CRIMSON,(0,-.038,.154),(.099,.066,.119))
    for i in range(3):
        shoe.rod(SATIN,(-.054,.028,.063+i*.034),(.054,.028,.063+i*.034),.008)
    return dict(hip=thigh.parts,knee=shin.parts,ankle=shoe.parts)


def ring_fighter(rig,body,kind):
    role=RING_CREW[kind]
    skin=0xd69271
    body.hull(skin,ZERO,[(-.139,.221,.175),(.026,.233,.173),(.182,.252,.189),
                          (.363,.343,.207),(.47,.324,.176),(.541,.158,.128)],24)
    body.hull(CRIMSON,ZERO,[(-.286,.126,.13),(-.198,.277,.189),(-.065,.251,.186)],20)
    body.hull(GILT,ZERO,[(-.096,.265,.192),(-.032,.255,.188)],24)
    for j in range(5):
        for s in SIDES:
            body.rod(SATIN,(s*.03,-.039-j*.031,.193),(-s*.03,-.067-j*.031,.193),.006)
    body.oval(skin,(0,.492,.008),(.213,.143,.153))
    head=Bone(rig,'ringHead',(0,.639,.11))
    head.oval(skin,(0,.053,.008),(.147,.179,.145))
    head.oval(BEARD,(0,-.047,.049),(.153,.124,.155))
    head.oval(0x9c5949,(0,-.054,.2),(.06,.024,.012))
    head.oval(0xe1a080,(0,.024,.161),(.04,.047,.043))
    for i in range(11):
        a=i*.23-.97
        head.oval(BEARD,(0,.069+.161*cos(a),.012+.143*sin(a)),(.044,.043,.046),(a,0,0))
    for s in SIDES:
        head.oval(skin,(s*.143,.032,.01),(.026,.05,.034))
        head.oval(BONE,(s*.061,.052,.146),(.038,.014,.012),(0,s*.36,s*.2))
        head.oval(INK,(s*.057,.052,.158),(.012,.013,.005))
        head.oval(BEARD,(s*.07,.081,.141),(.061,.012,.013),(0,s*.42,s*.33))
        head.oval(BEARD,(s*.04,-.019,.178),(.056,.021,.024),(0,s*.26,-s*.28))
        for j in range(7):
            a=.19+j*.21
            head.jewel(0x302933,(s*.139*sin(a),-.094+.024*sin(a),.055+.142*cos(a)),
                       .032,.093,.029,-s*.25)
        body.oval(skin,(s*.195,.462,-.013),(.202,.109,.141),(0,0,-s*.37))
        body.oval(skin,(s*.161,.337,.134),(.183,.124,.107),(0,s*.18,s*.075))
        for j in range(3):
            body.oval(0xca8665,(s*.088,.194-j*.078,.147),(.102,.063,.061))
        for i in range(8):
            t=i/7
            body.jewel(BEARD,(s*(.019+.153*t),.267+.092*t,.242-.012*t),
                       .025,.083-.04*t,.014,-s*(.16+t*.99))
        arm=Bone(rig,'brawlerArm'+str(s),(s*.329,.419,0))
        arm.oval(skin,(0,-.044,0),(.148,.171,.164))
        arm.oval(skin,(0,-.197,.026),(.127,.181,.141))
        arm.oval(skin,(0,-.194,-.057),(.106,.158,.079))
        fore=Bone(rig,'brawlerFore'+str(s),(0,-.34,.005),'brawlerArm'+str(s))
        fore.oval(skin,(0,-.069,0),(.116,.174,.124))
        fore.hull(skin,ZERO,[(-.316,.076,.078),(-.206,.097,.101),(-.103,.116,.121)],18)
        for y,r in [(-.139,.12),(-.292,.092)]:
            fore.hull(GILT,ZERO,[(y,r,r+.004),(y+.041,r+.004,r+.008)],16)
            for k in range(8):
                a=pi*k/4
                fore.jewel(BRONZE,(r*sin(a),y+.02,(r+.007)*cos(a)),.011,.015,.011)
        if role=='slam':
            fore.hull(CRIMSON,ZERO,[(-.246,.101,.107),(-.158,.116,.122)],18)
        elif role in ('orb','storm'):
            fore.ring(GILT,(0,-.198,.103),.06,.012)
            fore.jewel(HOT,(0,-.198,.12),.045,.068,.029)
        fist=Bone(rig,'knuckles'+str(s),(0,-.358,0),'brawlerFore'+str(s))
        fist.oval(skin,ZERO,(.104,.107,.101))
        for j in range(4):
            fist.oval(0xc47959,(-s*.027,.056-.036*j,.067),(.069,.024,.042))
        fist.oval(skin,(-s*.079,.018,.044),(.046,.077,.041),(0,0,-s*.23))
    if role=='storm':
        body.ring(GILT,(0,.492,.063),.203,.018,(pi/2,0,0))
        body.jewel(HOT,(0,.445,.222),.042,.056,.026)
    return (.158,.118,.854,CRIMSON,GILT),(0,.064,.205),0xffaf51,0x8adfff if role=='orb' else 0xe6a2ff


def ring_pose(kind,time,moving,windup,age):
    role=RING_CREW[kind]
    stride=moving*.404*sin(time*(6 if role=='slam' else 8.4))
    hit=max(0,1-abs(age-.09)/(.09 if age<.09 else .34))
    load=windup if age>.43 else max(0,1-age/.09)
    twist=.41*stride+(.53*(load-hit) if role=='slash' else 0)
    lean=.068+.026*sin(time*3)-.145*load+(.61 if role=='slam' else .142)*hit
    pose=[('torso',lean,twist,.057*stride),('ringHead',-.65*lean,-.72*twist,0)]
    for s in SIDES:
        arm=-.32-.49*s*stride
        elbow=-.89
        spread=.273
        if role=='slash':
            if s<0:
                arm+=.52*load-1.24*hit
                spread+=.94*load
                elbow+=.72*hit
        elif role=='slam':
            arm-=2.22*load+1.12*hit
            elbow+=.69*hit
        elif role=='orb':
            if s>0:
                arm-=.71*load+1.37*hit
                elbow+=.84*hit
                spread-=.25*hit
        else:
            arm-=1.97*load+1.22*hit
            spread+=.86*load+.42*hit
            elbow+=.62*max(load,hit)
        pose.extend([('brawlerArm'+str(s),arm,-s*.16*hit,s*spread),
                     ('brawlerFore'+str(s),elbow,0,-s*.32)])
    return stride,pose


def twin_legs(white):
    thigh,shin,foot=[Bone([],name) for name in ('thigh','shin','foot')]
    cloth=0x191b20 if white else 0x444859
    skin=0xe9e6e1 if white else 0xc58069
    thigh.hull(cloth,ZERO,[(-.477,.193,.196),(-.361,.174,.192),
                           (-.143,.152,.157),(.076,.153,.154)],24)
    if white:
        shin.hull(skin,ZERO,[(-.357,.074,.078),(-.265,.082,.091),(-.123,.127,.134),(.046,.117,.12)],18)
        shin.hull(INK,ZERO,[(-.324,.093,.097),(-.29,.094,.098)])
    else:
        shin.hull(cloth,ZERO,[(-.303,.094,.101),(-.252,.152,.162),(-.14,.178,.191),(.07,.161,.17)],20)
        for y in (-.212,-.132,-.049):
            shin.oval(0x333749,(0,y,0),(.169,.052,.184),(.14,0,.13))
    for j in range(13):
        a=j*2*pi/13
        thigh.rod(0x11121a if white else 0x272b39,(.15*sin(a),0,.157*cos(a)),
                  (.193*sin(a),-.467,.195*cos(a)),.004,.011)
    for j in range(-2,3):
        foot.oval(skin,(j*.035,-.078,.241-.008*abs(j)),(.022,.029,.054))
    return dict(hip=thigh.parts,knee=shin.parts,ankle=foot.parts)


def twin_body(rig,body,white):
    skin=0xe9e6e1 if white else 0xd58f78
    pants=0x16181e if white else 0x404452
    w=.39 if white else .325
    body.hull(skin,ZERO,[(-.117,.236,.177),(.136,.245,.177),(.362,w,.213),
              (.51,w,.186),(.61,.142,.133)],22)
    body.hull(pants,ZERO,[(-.274,.301,.189),(-.106,.271,.197),(-.041,.226,.178)])
    for j in range(3):
        body.hull(0x574b4a if white else INK,ZERO,[(j*.029-.12,.264,.212),(j*.029-.091,.262,.208)])
    body.oval(INK,(0,-.088,.224),(.078,.065,.05))
    for s in SIDES:
        body.rod(INK,(0,-.091,.226),(s*.087,-.307,.237),.032,.014)
        body.oval(skin,(s*w*.487,.393,.135),(w*.547,.14,.111),(0,s*.143,s*.101))
        body.oval(skin,(s*.228,.511,-.039),(.238,.115,.166),(0,0,-s*.32))
        for j in range(3):
            body.oval(skin,(s*.097,.228-.083*j,.156),(.108,.062,.062))
        arm=Bone(rig,'upper'+str(s),(s*w,.472,0))
        arm.oval(skin,(0,-.037,0),(.159,.162,.154))
        arm.oval(skin,(0,-.213,.004),(.127,.196,.14))
        fore=Bone(rig,'lower'+str(s),(0,-.366,0),'upper'+str(s))
        fore.oval(skin,(0,-.059,0),(.114,.155,.119))
        fore.hull(skin,ZERO,[(-.35,.07,.073),(-.155,.102,.104),(0,.104,.1)])
        fore.hull(INK,ZERO,[(-.33,.085,.088),(-.297,.09,.09)])
        fore.oval(skin,(0,-.383,.012),(.087,.102,.081))
        for j in range(4):
            x=(j-1.5)*.037
            fore.rod(skin,(x,-.396,.054),(x*1.36,-.482 if white else -.546+.012*abs(j-1),.072),.022,.015)
        if white and s<0:
            for j in range(6):
                y=-.275+j*.041
                r=.096+j*.005
                fore.hull(0x41393f,ZERO,[(y,r,r),(y+.037,r+.004,r+.005)],16)
            blade=Bone(rig,'executionBlade',(0,-.32,.092),'lower-1')
            blade.rod(0x343343,ZERO,(0,0,.788),.055,.002,6)
            blade.rod(0xa09fa9,(0,.047,0),(0,0,.786),.015,0)
        if not white:
            arm.hull(INK,ZERO,[(-.266,.132,.141),(-.202,.134,.15)])
    return skin,pants


def mahoraga(rig,body):
    skin,pants=twin_body(rig,body,True)
    head=Bone(rig,'facetedHead',(0,.682,.105))
    head.hull(skin,ZERO,[(-.148,.092,.123),(-.083,.134,.158),(.079,.189,.181),
                        (.188,.157,.148),(.276,.044,.057)],18)
    head.oval(INK,(0,-.063,.156),(.108,.047,.029))
    for j in range(-5,6):
        head.rod(0xbfb7ac,(j*.017,-.091,.174),(j*.017,-.037,.175),.007)
    head.shape('lock',skin,ZERO,([(0,.227,0,.047),(0,.301,-.116,.035),
               (.082,.266,-.295,.027),(.189,.143,-.44,.002)],))
    for s in SIDES:
        for row in range(2):
            y=.022+.104*row
            head.chain(skin,[(s*.049,y,.155,.045),(s*.211,y+.032,.062,.057),
                       (s*.415,y+.049,-.052,.038),(s*.588,y+.171+.09*row,-.13,.001)])
            for j in range(7):
                x=.176+.048*j
                head.rod(0xd4d0ce,(s*x,y+.044,-.023),(s*(x+.113),y+.13+.011*j+.052*row,-.113),.036,.002)
        for j in range(4):
            x=s*(j+.5)*.088
            y=.407+.012*j*j
            body.rod(INK,(x,y,.247),(x-s*.089,y-.021,.248),.014)
            body.jewel(INK,(x,y-.028,.251),.022,.054,.016,-s*.36)
    wheel=Bone(rig,'eightSpokes',(0,.377,-.046),'facetedHead')
    wheel.ring(BRONZE,ZERO,.349,.028,(pi/2,0,0))
    wheel.ring(GILT,ZERO,.322,.009,(pi/2,0,0))
    for j in range(8):
        a=j*pi/4
        tip=(.412*cos(a),0,.412*sin(a))
        wheel.rod(GILT,ZERO,tip,.024,.014)
        wheel.oval(BRONZE,tip,(.051,.051,.051))
    wheel.oval(GILT,ZERO,(.085,.046,.085))
    return (.174,.119,.921,skin,pants),(0,.396,.249),0xffdd8a,0xffecb2


def sukuna_head(rig,skin):
    head=Bone(rig,'markedHead',(0,.639,.092))
    profile=[(-.128,.039,.071,.058),(-.107,.074,.104,.039),(-.064,.102,.119,.029),
             (-.015,.132,.132,.024),(.031,.148,.141,.017),(.085,.151,.144,.014),
             (.143,.154,.146,.007),(.204,.134,.122,0),(.249,.082,.08,0)]
    head.hull(skin,ZERO,profile,48)

    def surface(x,y):
        for (lo,a,b,c),(hi,d,e,f) in zip(profile,profile[1:]):
            if y<=hi:
                t=(y-lo)/(hi-lo)
                w=a+(d-a)*t
                return c+(f-c)*t+(b+(e-b)*t)*max(0,1-(x/w)**2)**.5
        raise ValueError('Face detail outside head profile')

    # Vertical sections of each marking wrap around the cheek and jaw.
    def band(color,columns,depth):
        # Subdivide tall panels so they follow the convex temples.
        rows=1+int(max(top-bottom for _,bottom,top in columns)/.036)
        for row in range(rows):
            vertices=[]
            for x,bottom,top in columns:
                for k in (row,row+1):
                    y=bottom+(top-bottom)*k/rows
                    vertices.extend((x,y,surface(x,y)+depth))
            head.shape('faceBand',color,ZERO,(vertices,))

    def line(color,path,depth):
        head.chain(color,[(x,y,surface(x,y)+depth,r) for x,y,r in path])

    mask=0x8f392d
    band(mask,[(-.145,.034,.103),(-.131,.001,.151),(-.114,-.012,.162),
               (-.096,-.024,.145),(-.069,-.032,.124),(-.043,-.036,.104),
               (-.025,-.039,.091),(-.011,-.023,.047)],.014)
    line(0x65241e,[(-.138,.129,.011),(-.095,.133,.013),(-.049,.096,.013),
                   (-.019,.063,.009),(-.015,-.027,.006)],.017)
    line(0xc6674b,[(-.139,.104,.004),(-.113,.13,.005),(-.074,.106,.003)],.025)
    # The enlarged eye sits inside the red ridge, with a second slit below.
    for x,y,w,h,tilt in [(-.083,.065,.057,.032,-.66),(-.089,.006,.035,.009,-.53)]:
        z=surface(x,y)
        head.oval(0x432127,(x,y,z+.017),(w+.006,h+.006,.013),(0,-.49,tilt))
        head.oval(0xe6d9ea,(x,y,z+.025),(w,h,.012),(0,-.49,tilt))
    head.oval(0x372637,(-.075,.061,.181),(.021,.024,.008),(0,-.38,0))
    head.oval(0xab7f81,(-.075,.061,.186),(.016,.019,.006),(0,-.38,0))
    head.oval(INK,(-.072,.061,.192),(.006,.012,.004))
    head.oval(BONE,(-.078,.069,.194),(.004,.005,.002))

    band(0xf5d6ca,[(.022,.031,.032),(.041,.027,.043),(.065,.031,.055),
                    (.085,.042,.062),(.106,.068,.07)],.005)
    head.oval(0x78251e,(.058,.042,.154),(.013,.014,.006))
    head.oval(INK,(.058,.043,.159),(.005,.009,.003))
    line(0x39171c,[(.014,.028,.003),(.049,.043,.005),(.086,.06,.005),(.119,.083,.001)],.011)
    line(0x552020,[(.011,.038,.004),(.032,.046,.008),(.073,.078,.007),(.11,.102,.001)],.01)
    line(0x963e32,[(.006,.041,.002),(.032,.079,.003),(.045,.099,.001)],.005)
    line(INK,[(.041,.021,.001),(.08,.027,.004),(.105,.041,.002)],.006)
    head.rod(INK,(.113,.039,.111),(.129,.063,.102),.006,.002)
    head.hull(skin,ZERO,[(-.031,.012,.009,.165),(-.021,.024,.023,.167),
              (-.008,.017,.023,.172),(.049,.009,.008,.155)],12)
    for s in SIDES:
        head.oval(0x78382e,(s*.012,-.024,.183),(.006,.003,.003))
        head.oval(skin,(s*.141,.016,.011),(.022,.045,.023),(0,0,-s*.25))
        head.oval(0xa44c3f,(s*.15,.02,.026),(.011,.03,.009))
        line(INK,[(s*.092,-.019,.002),(s*.083,-.036,.004),(s*.066,-.049,.002)],.007)
        line(INK,[(s*.012,-.099,.003),(s*.03,-.092,.004),(s*.041,-.087,.002)],.006)
        line(INK,[(s*.018,-.1,.005),(s*.016,-.117,.003)],.005)

    def grin(x):
        u=(x/.086)**2
        return x,-.086+.057*u,-.047+.018*u
    band(0x260f17,[grin(j*.0086) for j in range(-10,11)],.005)
    for j in range(-5,6):
        teeth=[grin(.013*j+offset) for offset in (-.0056,0,.0056)]
        band(0xffe9ce,[(x,b+.53*(t-b),t-.003) for x,b,t in teeth],.008)
        band(0xd7b3a5,[(x,b+.004,b+.414*(t-b)) for x,b,t in teeth],.008)

    # Swept locks grow from a central widow's peak, with shorter temple strands.
    head.oval(0xc15671,(0,.169,-.014),(.162,.116,.161))
    for j in range(-8,9):
        t=j/8
        x=.146*t
        z=.156-.083*t*t
        y=.096+.052*abs(t)
        head.shape('lock', (0xe86886,0xfa8396,0xd15270)[j%3],ZERO,([
            (x,y,z-.01,.009),(1.06*x,y+.036,z+.01,.022),
            (1.13*x,y+.089,z+.013,.018),(1.16*x,y+.147+.013*sin(j),z-.021,.001)],))
    for j in range(82):
        a=j*2.39996
        r=(j/82)**.5
        x,z=.148*r*sin(a),.145*r*cos(a)
        y=.222-.104*r*r-.04*max(0,cos(a))**8*r
        tip=.133+.026*sin(7.1*j)
        head.shape('lock',(0xf17990,0xff9bab,0xcd516c,0xee728f)[j%4],ZERO,([
            (x*.85,y,z*.84,.022),(1.13*x,y+.045,z*1.09,.034),
            (1.23*x,y+tip*.69,z*.97-.017,.022),
            (1.32*x+.009*sin(j),y+tip,z*.91-.039,.001)],))


def sukuna(rig,body):
    skin,pants=twin_body(rig,body,False)
    sukuna_head(rig,skin)
    body.oval(INK,(0,.106,.208),(.129,.11,.041))
    body.oval(0xb52345,(0,.073,.239),(.084,.066,.018))
    for j in range(-4,5):
        body.jewel(BONE,(j*.022,.167,.244),.012,.02,.009)
    for s in SIDES:
        body.chain(INK,[(s*.072,.391,.244,.009),(s*.15,.447,.24,.025),
                   (s*.221,.409,.237,.018),(s*.25,.504,.181,.026),(s*.119,.559,.112,.012)])
        seal=Bone(rig,'sealArm'+str(s),(s*.237,.265,.036))
        seal.rod(skin,ZERO,(s*.143,-.104,.143),.086,.072)
        seal.rod(skin,(s*.143,-.104,.143),(s*-.149,.014,.286),.092,.059)
        seal.rod(INK,(s*-.096,-.007,.263),(s*-.127,.007,.278),.071)
        seal.oval(skin,(-s*.171,.048,.291),(.059,.079,.046))
        for j in range(3):
            seal.rod(skin,(-s*(.154+j*.021),.086,.294),(-s*(.232-j*.016),.18-j*.012,.3),.015,.009)
    return (.165,.119,.92,skin,pants),(0,.136,.251),0xff5137,0xff765f


def twin_pose(kind,time,moving,windup,age,phase):
    white=kind=='mahoraga'
    stride=sin(time*(7.4 if white else 5.7))*moving*.39
    hit=max(0,1-abs(age-.08)/(.08 if age<.08 else .345))
    load=windup if age>.425 else max(0,1-age/.08)
    twist=stride*.32+.49*(hit-load) if white else stride*.26
    pose=[('torso',.064+.02*sin(time*3)+.19*hit-.108*load,twist,0),
          ('facetedHead' if white else 'markedHead',.028+.04*load,-twist*.6,0)]
    if white:
        pose.extend([('eightSpokes',.079*sin(time*2),time*(1.38 if phase==2 else .66),0),
                     ('executionBlade',.67-.58*hit,-.28+.6*hit,0)])
    for s in SIDES:
        if white:
            active=1 if s<0 else .42
            pose.extend([('upper'+str(s),-.17-s*stride*.58-active*(1.98*load+1.32*hit),0,s*(.34+.41*load)),
                         ('lower'+str(s),-.35-.36*load+.34*hit,0,-s*.196)])
        else:
            pose.extend([('upper'+str(s),-.14-s*stride*.39-.63*hit,0,s*(.77+.65*load)),
                         ('lower'+str(s),-.66-.246*load,0,s*.41),
                         ('sealArm'+str(s),.027*sin(time*3)-.37*hit,0,s*.04*load)])
    return stride,pose


GOJO_ROLES={'gojoBlade':'slash','gojoBrute':'slam','gojoShooter':'orb','gojoOracle':'storm'}
UNIFORM, FOLD, BLINDFOLD = 0x29263e, 0x534c75, 0x080810


def gojo_legs():
    thigh,shin,boot=[Bone([],n) for n in ('thigh','shin','boot')]
    thigh.hull(UNIFORM,ZERO,[(-.46,.075,.082,.01),(-.398,.086,.09,.02),
               (-.356,.08,.088),(-.146,.103,.108),(.022,.101,.105)],16)
    shin.hull(UNIFORM,ZERO,[(-.362,.054,.061),(-.313,.069,.076),(-.267,.064,.068),
              (-.118,.081,.087),(-.042,.075,.082),(.015,.089,.089)],16)
    for j in range(3):
        shin.rod(FOLD,(-.049,-.066-.108*j,.053),(.042,-.026-.108*j,.069),.011,.002)
    boot.hull(BLINDFOLD,ZERO,[(-.065,.063,.088),(.04,.066,.081),(.126,.061,.068)],16)
    boot.oval(0x292835,(0,-.052,.102),(.067,.052,.101))
    return dict(hip=thigh.parts,knee=shin.parts,ankle=boot.parts)


def gojo(rig,body):
    skin=0xf1c4a6
    body.hull(UNIFORM,ZERO,[(-.202,.192,.13),(-.152,.194,.132),(-.046,.166,.115),
              (.083,.163,.111),(.312,.205,.126),(.41,.219,.114),(.489,.103,.083)],20)
    body.hull(UNIFORM,ZERO,[(.416,.113,.104),(.502,.097,.098),(.562,.121,.112)],18)
    body.hull(FOLD,ZERO,[(.554,.123,.115),(.565,.124,.115)],18)
    body.chain(0x0e0c1a,[(0,-.202,.133,.006),(0,.07,.115,.006),
               (0,.31,.128,.006),(0,.46,.104,.006),(0,.564,.118,.007)])
    for s in SIDES:
        body.rod(FOLD,(s*.03,.345,.126),(s*.192,.402,.052),.009,.003)
        body.rod(FOLD,(s*.15,-.06,.064),(s*.084,.056,.093),.007,.002)
    head=Bone(rig,'blindfold',(0,.631,.026))
    head.hull(skin,ZERO,[(-.102,.021,.036,.063),(-.077,.074,.089,.029),
              (-.006,.105,.107,.013),(.083,.116,.114),(.157,.079,.076)],20)
    head.oval(skin,(0,-.008,.118),(.015,.021,.016))
    head.chain(0x7d4840,[(-.033,-.044,.119,.003),(0,-.048,.121,.003),(.031,-.04,.117,.002)])
    head.hull(BLINDFOLD,ZERO,[(.007,.112,.114,.012),(.03,.121,.122,.009),
              (.068,.119,.124,.005),(.098,.123,.121)],24,(-.086,0,0))
    for s in SIDES:
        head.oval(skin,(s*.108,-.001,-.006),(.017,.037,.022))
        head.rod(0x373249,(s*.023,.032,.133),(s*.109,.068,.059),.005,.001)
    head.oval(0xe7e4ff,(0,.12,-.014),(.129,.089,.125))
    for j in range(58):
        a=j*2.39996
        r=(j/58)**.5
        x,z=.113*r*sin(a),.11*r*cos(a)
        y=.174-.072*r*r
        h=.109+.034*cos(j*1.79)
        head.shape('lock',(0xfffaff,0xd8d3ef,0xf2f4ff)[j%3],ZERO,([
            (x,y,z-.008,.041),(x*1.24,y+h*.47,z*1.25-.012,.026),
            (x*1.52+.015*sin(j),y+h*.82,z*1.47-.029,.012),
            (x*1.68+.024*sin(j),y+h,z*1.65-.043,.001)],))
    for s in SIDES:
        sleeve=Bone(rig,'sleeve'+str(s),(s*.191,.38,0))
        sleeve.hull(UNIFORM,ZERO,[(-.297,.063,.072),(-.224,.077,.075),
                    (-.057,.081,.079),(.016,.08,.072),(.048,.05,.046)],14)
        cuff=Bone(rig,'cuff'+str(s),(0,-.277,0),'sleeve'+str(s))
        cuff.hull(UNIFORM,ZERO,[(-.256,.061,.061),(-.193,.059,.065),(-.128,.071,.075),
                  (-.06,.064,.068),(.031,.076,.071)],14)
        cuff.hull(FOLD,ZERO,[(-.253,.063,.063),(-.242,.065,.065)],16)
        cuff.rod(FOLD,(-.045,-.112,.049),(.038,-.077,.063),.009,.002)
        hand=Bone(rig,'signHand' if s<0 else 'restHand',(0,-.246,0),'cuff'+str(s))
        hand.oval(skin,(0,-.04,0),(.037,.062,.03))
        if s<0:
            for j in range(2):
                hand.chain(skin,[(-.011+j*.019,-.071,0,.011),
                           (-.014+j*.018,-.126,0,.01),(.007-j*.021,-.175+j*.009,0,.007)])
            for j in range(2):
                hand.rod(skin,(-.034,-.061-j*.018,-.014),(.013,-.06-j*.018,-.029),.011)
            hand.rod(skin,(.028,-.031,0),(.055,-.077,-.009),.013,.009)
        else:
            for j in range(4):
                hand.oval(skin,(-.024+j*.016,-.078,.008),(.011,.028,.019))
            hand.oval(skin,(-.028,-.055,.023),(.016,.029,.013),(0,0,-.32))
    return (.099,.081,.912,BLINDFOLD,UNIFORM),(.02,.363,.127),0x94dcff,0xffffff


def gojo_pose(kind,time,moving,windup,age):
    role=GOJO_ROLES[kind]
    stride=sin(time*(5.9 if role=='slam' else 8.1))*moving*.4
    release=max(0,1-abs(age-.077)/(.077 if age<.077 else .32))
    load=windup if age>.398 else max(0,1-age/.077)
    twist=.23*stride+(.52 if role=='slash' else .21)*(release-load)
    pose=[('torso',.023+.014*sin(time*2.8)+(.41 if role=='slam' else .097)*release,twist,0),
          ('blindfold',-.025-.1*load,-.74*twist,-.053+.04*stride)]
    for s in SIDES:
        active=s<0 or role=='slam'
        arm=-.18-.32*s*stride
        elbow=-.21
        spread=.31
        if active:
            arm-=.29+.26*load
            elbow=-2.19+.16*stride
            if role=='storm':
                arm-=1.94*load+.81*release
                elbow+=1.77*load+1.48*release
            else:
                if role=='slam':
                    arm-=1.21*load
                    elbow+=.96*load
                if role=='slash':
                    spread+=.82*load
                arm-=1.05*release
                elbow+=2.12*release
        pose.extend([('sleeve'+str(s),arm,0,s*spread),
                     ('cuff'+str(s),elbow,0,-s*(.126 if active else .714))])
    return stride,pose


MASCOTS={'milkDragon':'dragon','niuLai':'bull','meituan':'roo','meituanStorm':'roo'}
YELLOW, CREAM, COCOA = 0xffbd19, 0xffec9c, 0x742d12


def mascot(rig,body,kind):
    animal=MASCOTS[kind]
    bull=animal=='bull'
    roo=animal=='roo'
    coat=0xdb902b if bull else YELLOW
    for s in SIDES:
        foot=Bone(rig,'step'+str(s),(s*(.283 if roo else .221),-1,0),'base')
        if bull:
            foot.oval(coat,(0,.364,0),(.15,.349,.159))
            for toe in SIDES:
                foot.oval(0x604139,(toe*.058,.086,.058),(.075,.086,.178))
        elif roo:
            foot.oval(coat,(0,.253,-.044),(.209,.246,.244))
            foot.oval(coat,(0,.099,.186),(.132,.099,.326))
            foot.oval(coat,(0,.144,.459),(.135,.144,.122))
        else:
            foot.oval(coat,(0,.221,0),(.16,.216,.166))
            foot.oval(coat,(0,.098,.07),(.169,.098,.201))
            for j in range(-1,2):
                foot.oval(0xa46232,(j*.088,.047,.24-abs(j)*.023),(.041,.041,.056))
    head=Bone(rig,'mascotHead',(0,.484 if not roo else .347,.045))
    tail=Bone(rig,'tail',(0,-.534,-.216))
    for s in SIDES:
        arm=Bone(rig,'paw'+str(s),(s*(.331 if bull else .293),.147 if not roo else .007,0))
        if bull:
            arm.oval(coat,(0,-.23,0),(.119,.337,.136))
            arm.oval(0xffc199,(0,-.512,0),(.085,.106,.096))
            for j in range(-1,2):
                arm.oval(0xffbd99,(j*.051,-.58,.036),(.03,.067,.032))
        elif roo:
            arm.oval(coat,(0,-.189,.035),(.103,.25,.104))
            arm.oval(coat,(0,-.377,.069),(.093,.109,.094))
        else:
            arm.oval(coat,(0,-.177,.028),(.116,.25,.135))
            arm.oval(0xff9971,(0,-.287,.119),(.072,.083,.035))
            for j in range(-1,2):
                arm.oval(0xa46232,(j*.065,-.383+.022*abs(j),.075),(.029,.038,.031))
    if animal=='dragon':
        body.oval(YELLOW,(0,-.201,0),(.475,.611,.416))
        body.oval(CREAM,(0,-.206,.237),(.354,.462,.209))
        tail.shape('lock',YELLOW,ZERO,([(0,0,0,.17),(.076,-.062,-.235,.138),
                   (.182,.041,-.456,.092),(.237,.181,-.573,.012)],))
        head.oval(0xffcf33,ZERO,(.464,.468,.429))
        for s in SIDES:
            x=s*.205
            head.oval(0xffeabc,(x,.061,.377),(.086,.089,.039),(0,s*.43,0))
            head.oval(0x397535,(x,.062,.395),(.076,.081,.033),(0,s*.43,0))
            head.oval(0x101014,(x,.063,.411),(.061,.068,.024),(0,s*.43,0))
            head.oval(0xffffff,(x-.018,.094,.432),(.014,.014,.01))
        head.plate(0x491220,(0,-.11,.415),[(-.174,.034),(.174,.034),(.146,-.04),
                  (.085,-.08),(0,-.09),(-.085,-.08),(-.146,-.04)],.024,(.236,0,0),.008)
        head.oval(0xcf5264,(0,-.175,.421),(.086,.016,.009))
        head.rod(BONE,(-.165,-.087,.435),(.165,-.087,.435),.014)
    elif bull:
        body.oval(coat,(0,-.166,0),(.423,.517,.332))
        body.oval(coat,(0,.135,-.032),(.405,.239,.259))
        tail.chain(coat,[(0,0,0,.031),(0,-.062,-.215,.021),(.074,-.189,-.246,.017)])
        tail.oval(COCOA,(.074,-.22,-.246),(.039,.07,.043))
        head.oval(coat,ZERO,(.369,.362,.324))
        head.oval(coat,(0,-.078,.204),(.265,.247,.213))
        for s in SIDES:
            head.shape('lock',0x52444d,ZERO,([(s*.232,.202,-.031,.089),
                       (s*.36,.293,-.066,.066),(s*.417,.419,-.087,.036),
                       (s*.404,.485,-.065,.012)],))
            head.oval(coat,(s*.37,.078,-.012),(.171,.071,.065),(0,0,s*.38))
            head.oval(0xf6b783,(s*.392,.074,.026),(.118,.043,.044),(0,0,s*.38))
            head.oval(BONE,(s*.154,.039,.32),(.093,.034,.039),(0,s*.39,0))
            head.oval(INK,(s*.154-.009,.039,.345),(.037,.026,.019))
            head.oval(coat,(s*.158,.092,.301),(.115,.045,.071),(0,s*.41,-s*.08))
            head.oval(0x442622,(s*.161,.156,.266),(.104,.012,.016),(0,s*.54,-s*.17))
        head.oval(0xe59d9f,(0,-.212,.358),(.211,.146,.156))
        head.oval(0x552633,(0,-.224,.494),(.162,.009,.022))
        for s in SIDES:
            head.oval(0x915352,(s*.066,-.147,.487),(.039,.019,.012),(0,s*.31,-s*.2))
    else:
        body.oval(coat,(0,-.362,-.056),(.513,.554,.458))
        body.oval(0xffdb60,(0,-.456,.192),(.39,.421,.287))
        body.hull(coat,ZERO,[(-.39,.487,.443,-.058),(-.048,.406,.357,-.041),
                              (.193,.321,.297),(.421,.228,.224,.041)],28)
        tail.shape('lock',coat,ZERO,([(0,0,0,.174),(.107,-.176,-.338,.128),
                  (.236,-.111,-.623,.094),(.289,.089,-.798,.064),(.279,.203,-.81,.014)],))
        head.oval(coat,ZERO,(.292,.308,.27))
        head.oval(coat,(0,-.137,.203),(.251,.195,.322),(.36,0,0))
        head.oval(COCOA,(0,-.174,.495),(.124,.096,.084))
        for s in SIDES:
            ear=Bone(rig,'ear'+str(s),(s*.121,.198,-.022),'mascotHead')
            ear.oval(coat,(0,.139,0),(.088,.221,.082))
            head.oval(0xfff9e9,(s*.104,.056,.248),(.058,.058,.041))
            head.oval(0x592214,(s*.104,.057,.282),(.039,.04,.021))
            head.oval(BONE,(s*.104-.011,.073,.301),(.011,.011,.007))
    return None,(0,-.034,-.093),0xffffff,0xffbe45


def mascot_pose(kind,time,moving,windup,age):
    animal=MASCOTS[kind]
    cycle=time*{'dragon':8.8,'bull':5.6,'roo':7.2}[animal]
    stride=sin(cycle)*moving
    hit=max(0,1-abs(age-.08)/(.08 if age<.08 else .34))
    load=windup if age>.42 else max(0,1-age/.08)
    pitch={'dragon':.14,'bull':.49,'roo':.088}[animal]
    pose=[('torso',.024*sin(time*3)-.148*load+pitch*hit,0,-.086*stride),
          ('mascotHead',-.06*load+.12*hit,.048*sin(time*2),.062*cos(time*2.7)),
          ('tail',.085*sin(cycle)+.23*load,.412*sin(time*3.7),0)]
    for s in SIDES:
        if animal=='bull':
            angle=-.17-.37*s*stride-2.53*load-.91*hit
            spread=.23
        elif animal=='dragon':
            angle=-.66-.37*s*stride-.34*load-(1.03 if s<0 else .21)*hit
            spread=.54+.62*load
        else:
            angle=-.99-.16*s*stride-(1.41 if kind=='meituanStorm' else .14)*load-.61*hit
            spread=.09+.48*load
            pose.append(('ear'+str(s),.14*sin(cycle)+.51*hit,0,-s*(.36+.086*stride+.27*load)))
        pose.append(('paw'+str(s),angle,0,s*spread))
    return stride,pose


FROG_FRIENDS={'milkEgg','milkDog','milkBean','milkMouse'}


def frog_friend(rig,body,kind):
    dog=kind=='milkDog'
    mouse=kind=='milkMouse'
    bean=kind=='milkBean'
    gold=0xffc43e if not bean else 0xffdf63
    cocoa=0x684122
    if dog:
        body.oval(gold,(0,-.19,-.1),(.475,.48,.77))
        body.oval(0xffdd91,(0,-.32,.2),(.409,.356,.474))
        tail=Bone(rig,'dogTail',(0,-.19,-.69))
        tail.rod(gold,ZERO,(0,.24,-.31),.115,.092)
        tail.oval(gold,(0,.36,-.343),(.092,.23,.092),(-.29,0,0))
        head=Bone(rig,'mascotHead',(0,.198,.448))
        head.oval(gold,ZERO,(.46,.538,.413))
        face=.413
    else:
        head=Bone(rig,'mascotHead',(0,-.24 if bean else -.036,0))
        # Round shoulders taper continuously into the cheeks and crown.
        width=.74 if bean else .66
        height=.65 if bean else .913
        sections=[]
        for i in range(25):
            angle=pi*(i/24-.5)
            r=max(.004,width*cos(angle)*(1-.24*sin(angle)))
            sections.append((height*sin(angle),r,r*.86))
        head.hull(gold,ZERO,sections,36)
        face=width*.86
    eye_y=.132 if dog else .18 if bean else .41
    eye_x=.19 if dog else .267 if bean else .183
    eye_z=.36 if dog else .52 if bean else .391
    for s in SIDES:
        if dog:
            head.oval(cocoa,(s*.407,.29,0),(.211,.303,.162),(0,0,s*.53))
            head.oval(cocoa,(s*.283,.395,0),(.204,.114,.157))
        if mouse:
            head.oval(gold,(s*.46,.66,-.044),(.228,.25,.117))
            head.oval(0xe89932,(s*.46,.66,.022),(.17,.19,.072))
            head.oval(gold,(s*.62,-.148,.115),(.104,.274,.124),(0,0,s*.12))
        eye=Bone(rig,'smileEye'+str(s),(s*eye_x,eye_y,eye_z),'mascotHead')
        eye.oval(0x92a442,ZERO,(.095,.107,.058))
        eye.oval(0x20150e,(0,0,.045),(.057,.066,.03))
        eye.oval(0xfffadb,(-.014,.025,.071),(.013,.014,.009))
        foot=Bone(rig,'step'+str(s),(s*(.31 if dog else .26),-1,0),'base')
        if dog:
            for z in (-.51,.32):
                foot.oval(gold,(0,.31,z),(.139,.304,.157))
                for k in (-1,0,1):
                    foot.oval(cocoa,(k*.075,.077,z+.064),(.068,.077,.129))
        elif mouse or bean:
            foot.oval(gold,(0,.115,0),(.12,.115,.148))
            for k in (-1,0,1):
                foot.oval(0xf0ab34,(k*.06,.041,.101),(.04,.041,.082))
    mouth=Bone(rig,'smileMouth',(0,eye_y-.208,face*(1 if dog or bean else .93)),'mascotHead')
    mouth.oval(0x42131a,ZERO,(.198,.143,.046))
    mouth.oval(0xfff6dc,(0,.068,.023),(.163,.038,.032))
    mouth.oval(0xef7271,(0,-.077,.024),(.121,.048,.028))
    return None,(0,0,0),0xffffff,0xffbd44


def zegion(rig,body):
    shell,edge,ivory,under=0x171727,0x494865,0xdadce9,0x333046
    body.hull(shell,ZERO,[(-.26,.14,.115),(-.16,.198,.134),(.02,.136,.113),
                         (.204,.285,.169),(.34,.303,.174),(.44,.166,.103)],20)
    for j in range(3):
        body.hull(under,(0,.065-j*.068,0),[(-.06,.141,.127),(0,.178,.144),(.014,.169,.148)],16)
    for y,z,r in [(.289,.195,.134),(-.09,.154,.074)]:
        body.ring(edge,(0,y,z),r,.021)
        body.oval(ivory,(0,y,z),(r,r,.061))
        body.jewel(LIGHT,(0,y,z+.064),r*.29,r*.62,.019)
    body.jewel(ivory,(0,-.223,.148),.042,.12,.019)
    head=Bone(rig,'beetleHelm',(0,.564,.035))
    head.hull(shell,ZERO,[(-.151,.039,.084),(-.076,.11,.139),(.018,.141,.135),(.109,.102,.094),(.16,.034,.035)],16)
    head.chain(edge,[(0,.01,.113,.058),(0,.18,.134,.029),(0,.39,.168,.001)])
    head.jewel(ivory,(0,-.101,.124),.065,.068,.038)
    for s in SIDES:
        head.rod(shell,(s*.073,.015,.062),(s*.184,.2,.112),.067,.002)
        head.rod(LIGHT,(s*.016,-.055,.137),(s*.107,-.014,.098),.009,.004)
        head.rod(edge,(s*.097,-.049,.097),(s*.014,-.16,.168),.029,.005)
        body.oval(shell,(s*.18,.293,.043),(.153,.167,.158))
        for j in range(3):
            body.oval(edge,(s*(.17+.009*j),-.094-.058*j,0),(.082,.057,.147))
        tendril=Bone(rig,'barb'+str(s),(s*.124,-.18,-.081))
        tendril.shape('lock',shell,ZERO,([(0,0,0,.034),(s*.17,-.28,-.22,.027),
             (s*.51,-.443,-.34,.025),(s*.621,-.588,-.348,.033),(s*.564,-.746,-.267,.002)],))
        arm=Bone(rig,'carapace'+str(s),(s*.316,.332,0))
        arm.oval(shell,ZERO,(.155,.158,.168))
        arm.rod(shell,(s*.041,.032,0),(s*.145,.282,-.03),.086,.002)
        arm.rod(under,ZERO,(0,-.33,0),.088)
        arm.oval(edge,(0,-.31,0),(.092,.106,.09))
        fore=Bone(rig,'chitin'+str(s),(0,-.307,0),'carapace'+str(s))
        for j in range(7):
            r=.102-j*.006
            fore.hull(ivory,(0,-j*.045,0),[(-.054,r*.84,r*.84),(-.01,r,r),(0,r*.99,r*.99)],12)
        fore.rod(shell,(s*.044,-.105,0),(s*.16,.161,-.04),.063,.003)
        fore.oval(shell,(0,-.329,0),(.087,.11,.069))
        for j in range(-2,3):
            x=j*.032
            fore.chain(edge,[(x,-.369,.018,.019),(x*1.52,-.472+.013*abs(j),.048,.016),
                             (x*1.73,-.502+.012*abs(j),.104,.002)])
    return (.152,.134,.884,shell,edge),(0,.295,.27),0x9ceeff,0xffffff


def zegion_legs():
    thigh,shin,boot=[Bone([],n) for n in ('thigh','shin','boot')]
    for j in range(9):
        r=.119+.014*sin(j*.52)
        thigh.hull(0xc1bfca,(0,-j*.047,0),[(-.061,r*.88,r),(-.013,r,r*1.12),(0,r,r)],16)
    shin.oval(0x191929,(0,-.103,.024),(.136,.224,.158))
    shin.rod(0x171622,(0,-.126,.105),(0,.148,.207),.089,.002)
    shin.jewel(0x686578,(0,-.28,.105),.062,.132,.022)
    boot.rod(0x242337,(0,-.036,.046),(0,-.091,.272),.077,.003)
    return dict(hip=thigh.parts,knee=shin.parts,ankle=boot.parts)


def zegion_pose(time,moving,windup,age):
    stride=.39*sin(time*7.4)*moving
    hit=max(0,1-abs(age-.1)/.32)
    turn=.47*(windup-hit)
    pose=[('torso',.057+.12*hit,turn,.023*sin(time*3)),('beetleHelm',-.06,-turn,0)]
    for s in SIDES:
        pose.extend([('barb'+str(s),.21*sin(time*3+s),s*.22*cos(time*3),0),
                     ('carapace'+str(s),-s*stride-.22-.72*windup-1.26*hit,0,s*(.24+.57*windup)),
                     ('chitin'+str(s),-.39-.73*windup+.34*hit,0,0)])
    return stride,pose


def rimuru(rig,body):
    coat,trim,skin,hair=0x15182a,0x383d58,0xffd6ac,0x85d6ff
    body.hull(coat,ZERO,[(-.36,.29,.19),(-.12,.152,.115),(.18,.186,.132),(.29,.215,.12),(.33,.1,.087)],24)
    body.rod(GOLD,(0,-.35,.19),(0,.27,.132),.009)
    body.hull(0x674858,ZERO,[(-.145,.181,.14),(-.087,.18,.139)])
    body.oval(GOLD,(0,-.112,.143),(.047,.029,.012))
    body.ring(0x392937,(0,.326,0),.141,.052,(pi/2,0,0))
    for j in range(25):
        a=j*2*pi/25
        body.oval(0x443345 if j%2 else 0x302136,(.155*sin(a),.322-.026*cos(a),.147*cos(a)),
                  (.031,.072,.039),(.34*cos(a),0,.28*sin(a)))
    head=Bone(rig,'slimeLord',(0,.563,.024))
    head.hull(skin,ZERO,[(-.196,.029,.088),(-.179,.079,.132),(-.14,.126,.155),
        (-.088,.166,.181),(-.036,.182,.187),(.058,.191,.181),(.153,.153,.139)],48)
    head.oval(hair,(0,.074,-.049),(.222,.211,.223))
    head.rod(0xffd7b7,(0,-.095,.184),(0,-.073,.182),.005,.001)
    head.chain(0x934e50,[(-.035,-.129,.157,.001),(0,-.134,.161,.0035),(.035,-.129,.157,.001)])
    # Sweep the fringe around the eyes with tapered, overlapping locks.
    for i in range(-7,8):
        u=i/7
        x=u*.202
        end=[-.166,-.124,-.053,.003,.023,-.018,-.063,-.08,-.031,.005,.046,.028,-.041,-.137,-.203][i+7]
        head.shape('lock',[0xa8e2ff,0x96d5fc,0x88c9f7][i%3],ZERO,([
            (-.019+.061*u,.254-.023*u*u,.029,.047),
            (x*.68-.034,.196,.139-.069*u*u,.047),
            (x*.9-.028,.104,.196-.086*u*u,.037),
            (x-.013,.05+.31*end,.208-.094*u*u,.021),
            (x+.018+.026*abs(u),end,.21-.094*u*u,.001)],))
    for s in SIDES:
        # The eye follows the slope of the cheek. Upper lashes frame a two-tone iris.
        eye=Bone(rig,'amberEye'+str(s),(s*.077,-.044,.168),'slimeLord')
        eye.oval(0xfff6e8,ZERO,(.054,.039,.012))
        eye.oval(0x573725,(0,0,.009),(.031,.039,.008))
        eye.oval(0xf2ab1b,(0,-.003,.014),(.027,.034,.006))
        eye.oval(0xffdd56,(0,-.02,.018),(.021,.015,.004))
        eye.oval(0x34253c,(0,.005,.019),(.011,.026,.005))
        eye.oval(LIGHT,(-.011,.016,.025),(.007,.009,.003))
        eye.oval(LIGHT,(.013,-.017,.023),(.004,.004,.002))
        eye.chain(0x27203a,[(-s*.052,.009,.009,.002),(-s*.025,.031,.019,.005),
                              (s*.01,.039,.021,.007),(s*.048,.035,.008,.006),(s*.062,.043,.001,.001)])
        eye.chain(0x42668d,[(-s*.042,.049,.004,.002),(s*.008,.077,.004,.006),(s*.057,.078,-.001,.001)])
        for i in range(6):
            head.shape('lock',hair if i%2 else 0x529bdc,ZERO,([
                (s*.135,.163,-.025,.073),(s*.2,.017,.103-i*.057,.055),
                (s*(.2+.02*i),-.165,.11-.098*i,.046),
                (s*(.146+.046*i),-.319-.055*i,.16-.18*i,.002)],))
        leg=Bone(rig,'lordLeg'+str(s),(s*.103,-.18,0))
        leg.chain(coat,[(0,0,0,.11),(s*.036,-.39,.06,.088),(0,-.63,0,.073)])
        leg.oval(coat,(s*.036,-.39,.06),(.091,.096,.091))
        leg.rod(0x3d2a36,(0,-.54,0),(0,-.824,.032),.088,.064)
        leg.oval(0x291f2a,(0,-.826,.087),(.076,.074,.142))
        for y in (-.59,-.7,-.77):
            leg.ring(0x70535a,(0,y,.019),.075,.009,(pi/2,0,0))
        body.shape('lock',coat,ZERO,([(s*.13,-.12,-.045,.082),(s*.285,-.316,-.126,.124),
                                      (s*.41,-.46,-.32,.085),(s*.46,-.56,-.45,.003)],))
        arm=Bone(rig,'lordArm'+str(s),(s*.193,.244,0))
        arm.rod(coat,ZERO,(s*.248,-.09,.018),.098,.069)
        arm.rod(trim,(s*.23,-.09,.018),(s*.413,-.19,.14),.088,.051)
        arm.oval(skin,(s*.45,-.205,.156),(.06,.064,.058))
        if s<0:
            arm.rod(0x55322b,(-.63,-.28,.25),(-.36,-.16,.05),.026)
            arm.rod(GOLD,(-.603,-.264,.23),(-.58,-.256,.211),.088)
            arm.rod(0xb6daee,(-.6,-.265,.228),(-1.46,-.728,.865),.043,.007)
        else:
            for i in range(5):
                arm.rod(skin,(.46,-.2,.16),(.543,-.21+(i-2)*.041,.226),.018,.01)
        wing=Bone(rig,'azureWing'+str(s),(s*.145,.232,-.122))
        wrist=(s*.416,.601,-.15)
        wing.chain(0x264675,[(0,0,0,.067),(*wrist,.045),(s*.25,.746,-.13,.006)])
        tips=[(s*x,y,z) for x,y,z in [(0,-.21,0),(.49,-.345,-.39),(.89,-.433,-.54),(1.25,-.62,-.52),(1.57,-.9,-.36)]]
        for a,b in zip(tips,tips[1:]):
            wing.shape('sail',0x274e82,ZERO,(wrist,a,b))
            wing.rod(0x5285ac,wrist,b,.026,.005)
        rim=[wrist,(s*1.02,.17,-.28),(s*1.4,-.34,-.35),tips[-1]]
        for a,b in zip(rim,rim[1:]):
            wing.shape('sail',0x254875,ZERO,(tips[-2],a,b))
            wing.rod(0x172e54,a,b,.042,.029)
    slime=Bone(rig,'slimeOrb',(-.56,-.66,.32))
    slime.oval(0x19befa,ZERO,(.185,.143,.156))
    slime.oval(0xd4faff,(-.068,.069,.118),(.038,.018,.015))
    for s in SIDES:
        slime.rod(0x15335b,(s*.027,.033,.155),(s*.088,.046,.135),.006)
    return None,(0,.32,-.24),0xffffff,0x48cfff


def enemy_model(kind):
    bones=[]
    body=Bone(bones,'torso',parent='base')
    if kind in FROG_FRIENDS:
        legs,aura,light,hot=frog_friend(bones,body,kind)
    elif kind in MASCOTS:
        legs,aura,light,hot=mascot(bones,body,kind)
    elif kind in GOJO_ROLES:
        legs,aura,light,hot=gojo(bones,body)
    elif kind in RING_CREW:
        legs,aura,light,hot=ring_fighter(bones,body,kind)
    elif kind in CINDER:
        legs,aura,light,hot=cinder_knight(bones,body,kind)
    elif kind in GOBLINS:
        legs,aura,light,hot=goblin(bones,body,kind)
    elif kind in SHADOW_GUARD:
        legs,aura,light,hot=shadow_guard(bones,body,kind)
    elif kind in NORTH_GUARD:
        legs,aura,light,hot=north_guard(bones,body,kind)
    else:
        legs,aura,light,hot=BUILDERS[kind](bones,body)
    ornaments=leg_ornaments(*legs[1:]) if legs else {}
    if kind=='zegion':
        ornaments=zegion_legs()
    if kind in GOJO_ROLES:
        ornaments=gojo_legs()
    if kind in ('mahoraga','sukuna'):
        ornaments=twin_legs(kind=='mahoraga')
    if kind in RING_CREW:
        ornaments=ring_legs()
    if kind=='tigerChampion':
        ornaments=tiger_legs()
    if kind=='lionGuard':
        ornaments=lion_legs()
    if kind in GOBLINS:
        ornaments=goblin_legs()
    if kind=='martial' or kind in SHADOW_GUARD:
        ornaments=martial_legs()
    if kind in NORTH_GUARD:
        ornaments=north_legs()
    if kind in ('ashigaru','ashigaruBow'):
        ornaments=field_armor()
    if kind=="raider":
        ornaments=raider_legs()
    if kind=='ronin':
        ornaments=hakama()
    if kind=='reaper':
        greaves=Bone([], 'greaves')
        for y,r in [(-.275,.093),(-.238,.096),(-.184,.105),(-.139,.109)]:
            greaves.hull(0x746250,ZERO,[(y,r,r),(y+.012,r+.002,r+.003)])
        ornaments['knee'].extend(greaves.parts)
    return json.dumps(dict(bones=bones,legs=legs,ornaments=ornaments,aura=aura,light=light,hot=hot))


BUILDERS={'zegion':zegion,'rimuru':rimuru,'mahoraga':mahoraga,'sukuna':sukuna,'tigerChampion':tiger_champion,'lionGuard':lion_guard,'blackDragon':black_dragon,'martial':martial,'raider':raider,'ashigaru':ashigaru,'ashigaruBow':lambda rig,body:ashigaru(rig,body,True),
          'ronin':ronin,'reaper':reaper,'blade':blade,'shooter':shooter,'brute':brute,'oracle':oracle,'warden':warden}


def enemy_pose(kind,time,moving,windup,since_release,phase,attack=''):
    """Euler rotations per moving bone. Release follows the actual AI strike."""
    if kind=='zegion':
        return zegion_pose(time,moving,windup,since_release)
    if kind=='rimuru':
        cast=max(windup,max(0,1-since_release/.75))
        pose=[('torso',.08*moving,0,0),('slimeLord',-.083*cast,.062*sin(time*2),0)]
        for s in SIDES:
            pose.extend([('amberEye'+str(s),0,s*.413,0),('azureWing'+str(s),0,s*(.14+.25*sin(time*3.5)+.31*cast),s*.12*cast),
                         ('lordLeg'+str(s),.17+s*.28+.08*sin(time*3),0,s*.064),
                         ('lordArm'+str(s),0,-s*.58*cast,s*(.76*cast-.31))])
        return 0,pose
    if kind in FROG_FRIENDS:
        stride=sin(time*9)*moving
        laugh=max(windup,max(0,1-since_release/.72))
        pose=[('torso',.14*laugh,0,.092*stride+.052*laugh*sin(time*24)),
              ('mascotHead',-.12*laugh+.076*laugh*sin(time*29),0,0)]
        if kind=='milkDog':
            pose.append(('dogTail',0,.62*sin(time*12),0))
        return stride,pose
    if kind in MASCOTS:
        return mascot_pose(kind,time,moving,windup,since_release)
    if kind in GOJO_ROLES:
        return gojo_pose(kind,time,moving,windup,since_release)
    if kind in ('mahoraga','sukuna'):
        return twin_pose(kind,time,moving,windup,since_release,phase)
    if kind in RING_CREW:
        return ring_pose(kind,time,moving,windup,since_release)
    if kind in CINDER:
        return cinder_pose(kind,time,moving,windup,since_release)
    if kind=='tigerChampion':
        return tiger_pose(time,moving,windup,since_release,phase)
    if kind=='lionGuard':
        return lion_pose(time,moving,windup,since_release,phase)
    if kind in GOBLINS:
        return goblin_pose(kind,time,moving,windup,since_release)
    if kind=='blackDragon':
        return dragon_pose(time,moving,windup,since_release,phase)
    speed,step={**SHADOW_GUARD,**NORTH_GUARD,'martial':(7,.36),'raider':(6.8,.36),'ashigaru':(9,.44),'ashigaruBow':(8,.38),'ronin':(6,.32),'reaper':(9,.46),'blade':(9,.46),'shooter':(8,.38),'brute':(5,.26),
                'oracle':(0,0),'warden':(6,.29)}[kind]
    stride=sin(time*speed)*moving*step
    breath=sin(time*2.6)
    if kind in SHADOW_GUARD:
        return shadow_pose(kind,stride,moving,windup,since_release,breath)
    if kind=='martial':
        return martial_pose(stride,moving,windup,since_release,breath,phase)
    if kind in NORTH_GUARD:
        return north_pose(kind,stride,moving,windup,since_release,breath)
    if kind=='raider':
        return raider_pose(stride,moving,windup,since_release,breath,phase)
    if kind=='ronin' and attack=='roninFan':
        lift=max(windup,max(0,1-since_release/.42)**2)
        _,pose=ronin_pose(stride,moving,0,1,breath)
        pose.extend([('sleeve-1',-.112+.54*stride-1.29*lift,0,-.066+.28*lift),
                     ('forearm-1',-.38*lift,0,0),('warFan',-.48+.49*lift,.11,.1)])
        return stride,pose
    if kind=='ronin':
        return ronin_pose(stride,moving,windup,since_release,breath)
    if kind=='reaper':
        return reaper_pose(stride,moving,windup,since_release,breath)
    swing=max(0,1-since_release/.34)**2
    pose=[('torso',.016*breath+.075*moving-.09*windup+.14*swing,stride*.21,0)]
    if kind in ('ashigaru','ashigaruBow'):
        pose.append(('soldier',-.04+.09*windup,-stride*.2,0))
        for j in range(-2,3):
            lift=max(0,stride*(1 if j<0 else -1)) if j else abs(stride)
            pose.append(('kusazuri'+str(j),-.26-.78*lift,j*.684,0))
        if kind=='ashigaruBow':
            pose.append(('crossbow',-.12*windup-.31*swing,.06*stride,0))
        else:
            pose.extend([('arm1',-.34-stride*.5,0,.129),
                         ('arm-1',-.37+stride*.42-1.29*windup-.84*swing,0,-.15),
                         ('katana',1.56-.13*windup+1.38*swing,.04,.61+.14*windup-1.26*swing)])
    elif kind=='blade':
        pose.extend([('helm',-.04+.12*windup,-stride*.24,0),
                     ('mantle',.08+.28*moving+.035*breath,0,stride*.19),
                     ('arm-1',-.14+stride*.61-.29*windup,0,-.09),
                     ('arm1',-.19-stride*.48-1.3*windup-.55*swing,.24*windup,.087),
                     ('katana',.63-.35*windup+1.31*swing,.13,-.37-.28*windup+.81*swing)])
    elif kind=='shooter':
        pose.extend([('owl',.06*breath,-stride*.29,.052*sin(time*1.7)),
                     ('crossbow',-.13*windup-.32*swing,.06*stride,.03*breath)])
        for s in SIDES:
            pose.append(('feathers'+str(s),.22*moving+.12*windup,0,s*(.02*breath+.21*windup)))
    elif kind=='brute':
        pose.extend([('bull',.037*breath+.18*windup,0,0),('furnace',0,0,time*.41+windup*2.2)])
        for s in SIDES:
            pose.append(('hammer'+str(s),-.14+s*stride*.5-1.91*windup-.39*swing,0,s*(.12+.19*windup)))
    elif kind=='oracle':
        pose.extend([('veil',.06*breath,0,.05*sin(time*1.4)),('astrolabe',0,.21*breath,time*.38+windup),
                     ('petals',0,-time*.49,0)])
        for s in SIDES:
            pose.extend([('sleeve'+str(s),-.27*windup,0,s*(.05*breath+.81*windup)),
                         ('star'+str(s),time*.74,time*s*1.7,windup*2)])
    else:
        pose.extend([('mantle',.18*moving+.019*breath,0,stride*.24),
                     ('crown',.027*breath+.12*windup,-stride*.21,0),
                     ('eclipse',0,0,time*.33),('sigil',0,0,-time*.32),
                     ('arm-1',stride*.51-.11-.64*windup,0,-.116),
                     ('arm1',-.12-stride*.49-.92*windup-.58*swing,0,.092),
                     ('glaive',.34+.64*windup+1.45*swing,.054,-.193-.27*windup+.55*swing)])
        for s in SIDES:
            opening=.36 if phase==2 else 0
            pose.append(('wing'+str(s),0,s*(.61+.063*breath-.28*windup-opening),-s*(.05+.19*windup+opening)))
    return stride,pose
