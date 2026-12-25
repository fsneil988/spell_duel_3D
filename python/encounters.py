"""Stage rosters and enemy balance shared by the Python simulation and the UI."""

stages = [{'name': '裂隙前哨',
  'setting': '暮色斷垣',
  'detail': '石牆掩體 · 裂刃守衛',
  'accent': '#ffb28a',
  'enemies': [['blade', 0, 7], ['blade', -4, 2], ['blade', 4, 1]]},
 {'name': '遠火防線',
  'setting': '霜晶峽谷',
  'detail': '冰階高台 · 幽火弩手',
  'accent': '#8adfff',
  'enemies': [['blade', -3, 6], ['blade', 4, 5], ['shooter', -6, -1], ['shooter', 5, -3]]},
 {'name': '震地堡壘',
  'setting': '熔爐古堡',
  'detail': '鍛爐柱陣 · 震地巨衛',
  'accent': '#ff9a57',
  'enemies': [['brute', 0, 4],
              ['blade', -5, 3],
              ['blade', 5, 2],
              ['shooter', -6, -5],
              ['shooter', 6, -6]]},
 {'name': '雷印祭壇',
  'setting': '翡翠高壇',
  'detail': '階梯祭壇 · 雷印祭司',
  'accent': '#9af0ba',
  'enemies': [['brute', -4, 5],
              ['brute', 5, 3],
              ['shooter', -7, -3],
              ['shooter', 6, -4],
              ['oracle', 0, -7],
              ['oracle', -3, -11]]},
 {'name': '裂隙王座',
  'setting': '星蝕王座',
  'detail': '階梯王座 · 黑曜翼龍',
  'accent': '#ee9ded',
  'enemies': [['warden', 0, 0],
              ['brute', -5, 5],
              ['brute', 6, 5],
              ['blade', 0, 7],
              ['shooter', -7, -4],
              ['oracle', 6, -6],
              ['oracle', -2, -10]]}]

DIFFICULTIES = {
    'easy': {'hp': .78, 'damage': .75, 'tempo': 1.12, 'speed': .92, 'endless': 0},
    'normal': {'hp': 1, 'damage': 1, 'tempo': 1, 'speed': 1, 'endless': 1},
    'hard': {'hp': 1.28, 'damage': 1.25, 'tempo': .89, 'speed': 1.1, 'endless': 2},
}

stages.extend([
    dict(name='沉月廢都', setting='月蝕石環', detail='斷牆迴廊 · 魔虛羅與兩面宿儺', accent='#c6a9ff',
         enemies=[['brute',0,7],['blade',-5,6],['blade',6,7],['shooter',-10,0],
                  ['shooter',9,-3],['oracle',0,-12],['brute',-6,-8],['warden',5,-10]]),
    dict(name='霜蝕深窟', setting='極光冰壁', detail='交錯冰階 · 赤鬃獅王', accent='#8cead6',
         enemies=[['warden',-5,7],['blade',5,7],['shooter',-12,3],['shooter',11,1],['shooter',2,-9],
                  ['brute',-7,-4],['brute',7,-5],['oracle',-4,-13],['oracle',6,-12]]),
    dict(name='赤燼熔庭', setting='赤紅鍛爐', detail='鍛爐石柱 · 金虎拳王', accent='#ff7852',
         enemies=[['brute',-4,7],['brute',4,8],['blade',-9,3],['blade',9,3],['shooter',-12,-2],
                  ['shooter',12,-1],['brute',0,-4],['oracle',-6,-10],['oracle',6,-10],['warden',0,-15]]),
    dict(name='雷穹聖殿', setting='紫雷高壇', detail='雙側祭台 · 雷印密陣', accent='#b39bff',
         enemies=[['blade',-4,8],['blade',4,8],['brute',-8,3],['brute',9,4],['shooter',-12,-3],
                  ['shooter',12,-3],['oracle',-4,-7],['oracle',4,-7],['oracle',0,-14],
                  ['warden',-8,-12],['brute',8,-12]]),
    dict(name='永夜裂隙', setting='血月王庭', detail='王座與雙翼 · 奶蛙', accent='#ff779f',
         enemies=[['blade',-4,9],['blade',4,9],['brute',-8,5],['brute',8,5],['shooter',-13,0],
                  ['shooter',13,0],['oracle',-6,-5],['oracle',6,-5],['brute',0,-7],
                  ['oracle',0,-15],['warden',-7,-12],['warden',7,-12]]),
])


def stage_roster(index, difficulty):
    # Stage wardens are held back for the dedicated post-wave boss encounter.
    roster = [enemy for enemy in stages[index]['enemies'] if enemy[0] != 'warden']
    if difficulty == 'easy':
        # Keep each encounter's signature minion types while reducing one duplicate.
        reduction = next_reduction(roster)
        return [enemy for slot, enemy in enumerate(roster) if slot != reduction]
    if difficulty == 'hard':
        reinforcements = [['shooter' if index >= 1 else 'blade', -13, 8]]
        if index >= 4:
            reinforcements.append(['oracle' if index >= 6 else 'brute', 13, 8])
        return [*roster, *reinforcements]
    return roster


def next_reduction(roster):
    for slot in range(len(roster) - 1, 0, -1):
        if any(other[0] == roster[slot][0] for other in roster[:slot]):
            return slot
    return len(roster) - 1

enemyTypes = {'blade': {'name': '裂刃守衛',
           'color': 15490400,
           'body': 6763841,
           'hp': 76,
           'speed': 2.75,
           'height': 1.02,
           'scale': 1,
           'near': 1.7,
           'far': 2.15,
           'attacks': ['slash']},
 'shooter': {'name': '幽火射手',
             'color': 5754367,
             'body': 2440287,
             'hp': 66,
             'speed': 2.05,
             'height': 1.18,
             'scale': 0.91,
             'near': 5.3,
             'far': 12,
             'attacks': ['orb']},
 'brute': {'name': '震地巨衛',
           'color': 16754503,
           'body': 7950391,
           'hp': 154,
           'speed': 1.78,
           'height': 1.32,
           'scale': 1.29,
           'near': 2.1,
           'far': 2.8,
           'attacks': ['slam']},
 'oracle': {'name': '雷印祭司',
            'color': 13465599,
            'body': 5452393,
            'hp': 86,
            'speed': 1.7,
            'height': 1.32,
            'scale': 0.93,
            'near': 6.8,
            'far': 14,
            'attacks': ['storm']},
 'warden': {'name': '裂隙領主',
            'color': 16734108,
            'body': 6693198,
            'hp': 305,
            'speed': 2,
            'height': 1.68,
            'scale': 1.55,
            'near': 2.25,
            'far': 11,
            'attacks': ['storm', 'barrage', 'slam', 'slash']}}

enemyAttacks = {'flurry': {'delay': 3.0, 'cooldown': 3.2, 'range': 9, 'damage': 24},
 'slash': {'delay': 0.52, 'cooldown': 1.08, 'range': 2.65, 'damage': 15},
 'roninFan': {'delay': .7, 'cooldown': 2.6, 'damage': 6},
 'crescent': {'delay': .94, 'cooldown': 3.2, 'damage': 12, 'width': 2.1},
 'lionSlash': {'delay': 0.52, 'cooldown': 1.08, 'range': 5, 'arcDegrees': 160, 'damage': 15},
 'orb': {'delay': 0.64, 'cooldown': 1.31, 'range': 14, 'damage': 13},
 'slam': {'delay': 0.83, 'cooldown': 1.58, 'range': 3.55, 'damage': 22},
 'storm': {'delay': 1.04, 'cooldown': 1.73, 'range': 2.12, 'damage': 19},
 'barrage': {'delay': 0.74, 'cooldown': 1.44, 'range': 15, 'damage': 15}}
