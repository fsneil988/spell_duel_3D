"""Declarative mesh profiles and placements for locally authored models."""

import json
from math import ceil, pi


def relief(parent, outline, depth, material, position, scale=None, rotation=None):
    return ['relief',parent,[outline,depth],material,position,scale,rotation]


def mesh(parent, shape, dimensions, material, position, scale=None, rotation=None):
    return [shape,parent,dimensions,material,position,scale,rotation]


def avatar_details():
    coat=[[-.29,.12],[-.33,-.38],[-.18,-.57],[-.07,-.37],[0,-.05]]
    shoulder=[[-.20,.04],[-.13,.14],[.09,.16],[.19,.02],[.07,-.13],[-.13,-.10]]
    lapel=[[0,.14],[.14,.05],[.30,-.27],[.21,-.34],[.12,-.19]]
    parts=[]
    for i,side in enumerate((-1,1)):
        arm=f'shoulder{i}'
        parts.extend([
            relief('root',coat,.027,'fabric',[side*.13,.79,.13],[side,1,1]),
            relief('root',lapel,.027,'lining',[side*.045,1.39,-.186],[side,1,1]),
            relief(arm,shoulder,.051,'brass',[0,-.048,-.019],[side,1,1]),
            relief(arm,[[-.106,.12],[.09,.12],[.091,-.11],[0,-.18],[-.106,-.083]],.03,'leather',[0,-.277,-.054]),
            relief(arm,[[-.058,.01],[.05,.02],[.044,-.071],[-.045,-.09]],.013,'brass',[0,-.30,-.090]),
        ])
    parts.extend([
        relief('root',[[0,.16],[.104,.035],[.068,-.11],[0,-.151],[-.068,-.11],[-.104,.035]],.035,'brass',[0,1.14,-.201]),
        relief('root',[[0,.074],[.051,0],[0,-.076],[-.051,0]],.026,'glow',[0,1.14,-.226]),
        mesh('root','sphere',[1,26,15,0,pi*2,0,pi*.57],'fabric',[0,1.64,.015],[.24,.258,.24]),
    ])
    return parts


ENEMY_PROFILES={
    'blade':(.34,.17,.31,.31,.21),'shooter':(.26,.14,.25,.25,.31),
    'brute':(.48,.23,.46,.39,.33),'oracle':(.32,.30,.31,.34,.48),'warden':(.41,.23,.39,.38,.42),
}


def enemy_details(kind):
    width,height,z,y,length=ENEMY_PROFILES[kind]
    shell=[[-width,.025],[-width*.77,height*.87],[0,height],[width*.77,height*.87],
           [width,.025],[width*.48,-height*.66],[0,-height],[-width*.48,-height*.66]]
    parts=[relief('root',shell,.052,'trim',[0,y,z])]
    for side in (-1,1):
        parts.extend([
            relief('root',[[0,.06],[width*.73,.11],[width*.58,-.04],[.04,-.10]],.025,'dark',
                   [0,y-.056,z+.045],[side,1,1]),
            relief('root',[[.031,0],[width*.59,.067],[width*.56,.027],[.044,-.027]],.011,'light',
                   [0,y+.012,z+.069],[side,1,1]),
        ])
    fin=[[0,0],[.12,.072],[.17,.10],[.15,-length*.55],[.04,-length]]
    for side in (-1,1):
        parts.append(relief('root',fin,.050,'trim',[side*width*.71,y+.13,-z*.92],[side,1,1],[0,pi+side*.25,0]))
    return parts


SUMMON_TONES={
    'wyrm':0xff8f51,'beetle':0xe8b45e,'jelly':0x9cdfcd,'knight':0xe6b896,'turret':0x9af3dc,
    'wolf':0x9fc8ff,'familiar':0xc7a7ff,'guardian':0xadf8ed,'healer':0xffdd80,'prism':0xcfa7ff,
}


def summon_details(kind):
    tall=kind in ('guardian','healer','prism','turret')
    y=.35 if tall else .55 if kind=='knight' else .19
    profile=[[-.14,0],[-.10,.08],[.064,.15],[.145,.068],[.104,-.071],[0,-.10]]
    stripes=[[-.092,0],[-.044,.058],[.09,.064],[.046,.023],[-.055,-.046]]
    parts=[]
    for i,side in enumerate((-1,1)):
        panel=relief('root',profile,.038,'plate',[side*.24,y,.16],None,[.27,side*.62,side*.36])
        panel.append(f'panel{i}')
        parts.extend([panel,relief(f'panel{i}',stripes,.012,'metal',[0,0,.045])])
    parts.append(mesh('root','dodecahedron',[.081 if tall else .059,0],'metal',[0,y+.19,.235],[1,1.8 if tall else 1.17,1]))
    return SUMMON_TONES[kind],parts


def stage_relief(width,depth,height,theme):
    parts=[]
    outline=[[-width*.43,.05],[-width*.34,.14],[width*.34,.14],[width*.43,.05],
             [width*.33,-.10],[-width*.33,-.10]]
    count=max(2,ceil(width/.74))
    for side in (-1,1):
        parts.append(relief('root',outline,.044,'metal',[0,height*.25,side*(depth*.5+.009)],
                            [1,min(1,height*.75),1],[0,0 if side==1 else pi,0]))
        for i in range(count):
            parts.append(mesh('root','box',[width/count*.62,.081,.095],'stone',
                              [(i-(count-1)/2)*width/count,height-.036,side*depth*.467]))
    if theme in ('forge','shrine'):
        for side in (-1,1):
            parts.append(mesh('root','cylinder',[.081,.092,min(.14,height*.19),7],'metal',
                              [side*width*.42,height-.036,0]))
    return parts


CRESTS={
    'ruins':(2.1,3.9,6.6,[[-.60,-.23],[-.42,.23],[-.10,.56],[.32,.22],[.52,-.23]]),
    'frost':(1.8,3.3,7.6,[[-.43,-.30],[-.62,.20],[0,.78],[.57,.17],[.39,-.29]]),
    'forge':(2,4.8,7.5,[[-.50,-.33],[-.54,.31],[0,.52],[.54,.31],[.50,-.33]]),
    'shrine':(2.2,4.6,7.9,[[-.61,-.23],[-.43,.22],[0,.62],[.43,.22],[.61,-.23],[0,-.36]]),
    'throne':(2.5,5.1,8.4,[[-.67,-.25],[-.75,.30],[-.29,.11],[0,.76],[.29,.11],[.75,.30],[.67,-.25]]),
}


def backdrop_relief(theme):
    width,height,x,crest=CRESTS[theme]
    stone=[[-.49,0],[-.49,.63],[-.37,.92],[-.21,1],[.21,1],[.37,.92],[.49,.63],[.49,0]]
    sigil=[[0,.40],[.20,.026],[.04,-.06],[.15,-.10],[0,-.37],[-.17,-.075],[-.05,-.041],[-.21,.024]]
    inlay=[[-.19,.055],[.15,.085],[.21,-.03],[-.13,-.08]]
    parts=[]
    for i,side in enumerate((-1,1)):
        tower=f'tower{i}'
        group=mesh('root','group',[],None,[side*x,0,-1.65],None,[0,-side*.22,0])
        group.append(tower)
        parts.extend([
            group,
            relief(tower,stone,.70,'dark',[0,.03,0],[width,height,1]),
            relief(tower,stone,.29,'trim',[0,.26,.69],[width*.81,height*.85,1]),
            relief(tower,stone,.18,'dark',[0,.41,.94],[width*.67,height*.74,1]),
            relief(tower,crest,.15,'trim',[0,height*.65,1.17],[width*.66]*3),
            relief(tower,sigil,.071,'light',[0,height*.65,1.37],[width*.61]*3),
        ])
        for index in range(4):
            parts.append(relief(tower,inlay,.043,'trim' if index%2 else 'light',
                                [0,.70+index*.39,1.15],None,[0,0,side*.10]))
    return parts


def mesh_config(kind,*arguments):
    factories={'avatar':avatar_details,'enemy':enemy_details,'summon':summon_details,
               'stage':stage_relief,'backdrop':backdrop_relief}
    return json.dumps(factories[kind](*arguments))


THEMES = [{'sky': 3154493,
  'fog': 5588060,
  'sun': 16760723,
  'stone': 5851735,
  'dark': 3155512,
  'trim': 12164738,
  'glow': 16752500,
  'ground': 3156537,
  'kind': 'ruins'},
 {'sky': 1848658,
  'fog': 4680066,
  'sun': 11263487,
  'stone': 5270915,
  'dark': 2505552,
  'trim': 12379890,
  'glow': 7071487,
  'ground': 2702930,
  'kind': 'frost'},
 {'sky': 3413782,
  'fog': 6696993,
  'sun': 16757089,
  'stone': 5718075,
  'dark': 2760745,
  'trim': 10909781,
  'glow': 16739374,
  'ground': 4008235,
  'kind': 'forge'},
 {'sky': 1848373,
  'fog': 5142384,
  'sun': 12971977,
  'stone': 6125424,
  'dark': 2702908,
  'trim': 11716506,
  'glow': 10354622,
  'ground': 2702659,
  'kind': 'shrine'},
 {'sky': 1576497,
  'fog': 4531023,
  'sun': 16694236,
  'stone': 5058910,
  'dark': 2168880,
  'trim': 13210031,
  'glow': 16155884,
  'ground': 2694718,
  'kind': 'throne'}]

LAYOUTS = [{'cover': [[-7, 4, 1.6, 2.7, 2.3], [7, 1, 1.6, 2.8, 2.6], [-4, -6, 3.5, 1.3, 2.5]], 'steps': [[0, -8, 7, 4, 0.38]]},
 {'cover': [[-4, 5, 2, 2.8, 2.55], [4, 0, 2.6, 1.7, 2.1], [-8, -4, 2.1, 1.9, 2.9]],
  'steps': [[7, 7, 4, 3, 0.4], [8, 5, 4, 3, 0.83], [9, 3, 4, 3, 1.26]]},
 {'cover': [[-7, 8, 2.5, 2.5, 3.15], [7, 8, 2.5, 2.5, 3.15], [-5, -2, 2.7, 2.4, 2.75], [6, -3, 2.7, 2.4, 2.75]],
  'steps': [[0, -7, 7, 3, 0.43], [0, -9, 6, 3, 0.89], [0, -11, 5, 3, 1.34]]},
 {'cover': [[-3, 6, 1.6, 2.6, 2.55], [5, -1, 1.9, 2.2, 2.55], [-8, 1, 1.8, 1.8, 2.8]],
  'steps': [[0, -2, 5, 3, 0.43], [0, -4, 5, 3, 0.86], [0, -6, 5, 3, 1.3]]},
 {'cover': [[-6, 8, 1.8, 2.2, 2.9], [6, 8, 1.8, 2.2, 2.9], [-7, -1, 2.3, 2.4, 3.3], [7, -1, 2.3, 2.4, 3.3]],
  'steps': [[0, 4, 6, 2, 0.36], [0, 2.5, 6, 2, 0.72], [0, 0.5, 7, 2.8, 1.1]]}]

THEMES.extend([
    dict(THEMES[0], sky=0x171937, fog=0x353457, sun=0xc9c0ff, ground=0x36314b, glow=0xbb96ff),
    dict(THEMES[1], sky=0x103440, fog=0x29615e, sun=0xb6ffd7, ground=0x213f43, glow=0x6df9c7),
    dict(THEMES[2], sky=0x3a100b, fog=0x702b24, sun=0xffac86, ground=0x472426, glow=0xff6141),
    dict(THEMES[3], sky=0x22133c, fog=0x4a3076, sun=0xd5b7ff, ground=0x342747, glow=0xaf85ff),
    dict(THEMES[4], sky=0x210c29, fog=0x581f43, sun=0xff9bbb, ground=0x361f33, glow=0xff6496),
])

LAYOUTS.extend([
    dict(cover=[[-8,3,5,1.3,2.6],[7,1,1.4,5,2.8],[-7,-7,4,1.5,2.4],[8,-10,3,1.5,2.6]],
         steps=[[0,-8,7,3,.4],[0,-10,6,3,.8],[0,-12,5,3,1.2]]),
    dict(cover=[[-9,7,2,4,3],[9,6,2,4,3],[-3,-2,4,1.5,2.6],[4,-5,4,1.5,2.9]],
         steps=[[-10,-6,4,4,.4],[-11,-8,4,4,.8],[10,-6,4,4,.4],[11,-8,4,4,.8]]),
    dict(cover=[[-6,3,2,2,3],[6,3,2,2,3],[-10,-5,3,3,3.5],[10,-5,3,3,3.5],[0,-10,2,2,3]],
         steps=[[-5,-9,4,4,.4],[-5,-12,4,4,.8],[5,-9,4,4,.4],[5,-12,4,4,.8]]),
    dict(cover=[[-8,0,2,3,3.2],[8,0,2,3,3.2],[0,4,2,2,2.7],[0,-9,2,2,3.2]],
         steps=[[-4,-5,4,3,.4],[-4,-7,4,3,.8],[-4,-9,4,3,1.2],
                [4,-5,4,3,.4],[4,-7,4,3,.8],[4,-9,4,3,1.2]]),
    dict(cover=[[-11,5,2,4,3.5],[11,5,2,4,3.5],[-6,0,2,2,3.4],[6,0,2,2,3.4],[0,-3,2,2,2.9]],
         steps=[[-7,-9,4,3,.4],[-7,-11,4,3,.8],[-7,-13,4,3,1.2],
                [7,-9,4,3,.4],[7,-11,4,3,.8],[7,-13,4,3,1.2]]),
])


def stage_scenery():
    return json.dumps((THEMES, LAYOUTS))


ENEMY_TRIMS = {
    'blade': 0xbd8585, 'shooter': 0x8badbf, 'brute': 0xc7956f, 'oracle': 0xc0a3d4, 'warden': 0xc888b3,
}


def enemy_style(kind):
    return ENEMY_TRIMS[kind], .62 if kind == 'oracle' else .24
