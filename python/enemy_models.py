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


def enemy_model(kind):
    bones=[]
    body=Bone(bones,'torso',parent='base')
    legs,aura,light,hot=BUILDERS[kind](bones,body)
    ornaments=leg_ornaments(*legs[1:]) if legs else {}
    return json.dumps(dict(bones=bones,legs=legs,ornaments=ornaments,aura=aura,light=light,hot=hot))


BUILDERS={'blade':blade,'shooter':shooter,'brute':brute,'oracle':oracle,'warden':warden}


def enemy_pose(kind,time,moving,windup,since_release,phase):
    """Euler rotations per moving bone. Release follows the actual AI strike."""
    speed,step={'blade':(9,.46),'shooter':(8,.38),'brute':(5,.26),
                'oracle':(0,0),'warden':(6,.29)}[kind]
    stride=sin(time*speed)*moving*step
    breath=sin(time*2.6)
    swing=max(0,1-since_release/.34)**2
    pose=[('torso',.016*breath+.075*moving-.09*windup+.14*swing,stride*.21,0)]
    if kind=='blade':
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
