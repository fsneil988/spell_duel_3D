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
          ('jumonji',-.58*reach,1.17*max(0,reach-.12),.041-1.03*lift-.14*windup+.127*strike),
          ('sleeve-1',-.112+.54*stride-.78*windup-.46*strike,0,-.066),
          ('warFan',-.48,.11,.1)]
    for s in SIDES:
        pose.append(('haori'+str(s),.16+.38*moving+s*.16*stride+.036*breath,0,s*.05))
    return stride,pose


def ashigaru(rig, body, ranged=False):
    """Outpost foot soldiers share a laced cuirass and striped field trousers."""
    ochre, silk, rust = 0xd8a153, 0xf6ce85, 0x964337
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


def enemy_model(kind):
    bones=[]
    body=Bone(bones,'torso',parent='base')
    if kind in SHADOW_GUARD:
        legs,aura,light,hot=shadow_guard(bones,body,kind)
    elif kind in NORTH_GUARD:
        legs,aura,light,hot=north_guard(bones,body,kind)
    else:
        legs,aura,light,hot=BUILDERS[kind](bones,body)
    ornaments=leg_ornaments(*legs[1:]) if legs else {}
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


BUILDERS={'martial':martial,'raider':raider,'ashigaru':ashigaru,'ashigaruBow':lambda rig,body:ashigaru(rig,body,True),
          'ronin':ronin,'reaper':reaper,'blade':blade,'shooter':shooter,'brute':brute,'oracle':oracle,'warden':warden}


def enemy_pose(kind,time,moving,windup,since_release,phase):
    """Euler rotations per moving bone. Release follows the actual AI strike."""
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
