"""Shared combat and animation clocks, in seconds."""

eclipseTiming = {'beats': [0.43,
           0.484,
           0.538,
           0.592,
           0.646,
           0.7,
           0.754,
           0.808,
           0.862,
           0.9159999999999999,
           0.97,
           1.024,
           1.078,
           1.132,
           1.186,
           1.24,
           1.294,
           1.348,
           1.402,
           1.456,
           1.51,
           1.5639999999999998,
           1.6179999999999999,
           1.672,
           1.726,
           1.78,
           1.91],
 'end': 2.68,
 'reach': 6.6}

kaguneTiming = {'beats': [0.58, 0.84, 1.12, 1.52], 'end': 2.32, 'reach': 9.4}

standArrowTiming = {'platinum': {'beats': [0.34, 0.46, 0.58, 0.7, 0.82, 0.94, 1.13], 'reach': 4.8, 'end': 1.82},
 'requiem': {'capture': 0.45, 'reset': 1.09, 'finish': 1.34, 'end': 2.22, 'reach': 12},
 'sagittarius': {'launch': 0.73, 'flight': 0.57, 'end': 2.16, 'reach': 29}}

ritualTiming = {'cruelSun': {'launch': 0.63, 'land': 1.24, 'end': 2.83, 'reach': 22},
 'guanyin': {'beats': [0.85, 1.17, 1.55], 'end': 2.42, 'reach': 10.4},
 'compass': {'beats': [0.52, 1.36, 2.21], 'end': 3.18}}

coffinTiming = {'seal': 0.68, 'crush': 1.36, 'break': 1.83, 'end': 2.55}

mugetsuTiming = {'launch': 1.08, 'travel': 0.53, 'end': 2.66, 'length': 32}

slashTiming = {'kagura': {'beats': [0.43, 0.69, 0.97], 'end': 1.75, 'reach': 5.9799999999999995},
 'dismantle': {'launch': 0.26, 'travel': 0.46, 'end': 1.21, 'reach': 19.549999999999997},
 'cleave': {'beats': [0.39, 0.5, 0.63], 'end': 1.19, 'reach': 3.565}}

excalibur = {'launch': 0.98, 'travel': 0.42, 'end': 2.46, 'length': 27.599999999999998}

animeStrikes = {'kingKong': {'launch': 0.57, 'land': 0.84, 'end': 1.68, 'reach': 13.799999999999999, 'min': 2.2},
 'rasenshuriken': {'launch': 0.62, 'land': 1.19, 'end': 2.52, 'reach': 20.7, 'min': 3.1},
 'rasengan': {'launch': 0.34, 'land': 0.55, 'end': 1.29, 'reach': 3.7375, 'min': 1}}

kamehameha = {'launch': 0.84,
 'full': 1.02,
 'fade': 1.88,
 'end': 2.32,
 'length': 25.299999999999997,
 'hits': [1.02, 1.25, 1.48, 1.71, 1.88]}

shrineWaves = [{'time': 0.7, 'angle': 0.12, 'lanes': [0, -0.54, 0.5], 'width': 0.63, 'power': 0.26},
 {'time': 1.05, 'angle': 1.51, 'lanes': [0, -0.48, 0.52], 'width': 0.61, 'power': 0.26},
 {'time': 1.4, 'angle': 0.79, 'lanes': [0, -0.35, 0.59], 'width': 0.65, 'power': 0.25},
 {'time': 1.75, 'angle': 2.3, 'lanes': [0, -0.56, 0.37], 'width': 0.64, 'power': 0.25},
 {'time': 2.1, 'angle': 0.33, 'lanes': [0, -0.37, 0.57], 'width': 0.65, 'power': 0.25},
 {'time': 2.45, 'angle': 1.85, 'lanes': [0, -0.59, 0.41], 'width': 0.68, 'power': 0.27},
 {'time': 2.8, 'angle': 2.76, 'lanes': [0, -0.46, 0.56], 'width': 0.71, 'power': 0.28},
 {'time': 3.2,
  'angle': 1.11,
  'cross': 2.62,
  'lanes': [0, -0.57, -0.31, 0.32, 0.56],
  'width': 0.87,
  'power': 0.55}]

shrineEnd = 4.05

domainTiming = {'open': 0.51, 'close': 3.32, 'end': 4.16, 'beats': [0.69, 1.32, 1.95, 2.58, 3.32]}

voidTiming = {'launch': 1.26, 'land': 1.91, 'end': 3.08, 'reach': 25.299999999999997}

beats = {'ember': [0.3, 0.76, 1.2],
 'frost': [0.18, 0.5, 0.82],
 'wind': [0.22],
 'bloom': [0.24, 0.84, 1.44, 2.04, 2.64],
 'well': [0.27, 0.58, 0.89, 1.2, 1.58],
 'funnel': [0.25, 0.58, 0.91, 1.24, 1.57, 1.9, 2.23],
 'clock': [0.15, 1.57],
 'blade': [0.24],
 'rock': [0.36, 0.66, 0.96, 1.26, 1.7],
 'dome': [0.4, 0.83, 1.26, 1.69, 2.12, 2.55],
 'weight': [0.42, 1, 1.58],
 'spear': [0.43, 0.88],
 'giant': [1.32],
 'ward': [0, 1.92],
 'stars': [0.23, 0.62, 1.01],
 'earth': [0.2, 0.47, 0.74, 1.01, 1.28],
 'dart': [0.23, 0.62, 1.01],
 'dive': [0.94],
 'bolt': [0.22],
 'parallax': [0.83],
 'fractured': [0.24, 0.54],
 'silent': [0.4, 2.05],
 'crosscut': [0.28, 0.6, 0.92, 1.24],
 'spring': [0.22, 0.39, 0.56, 0.73, 1.02],
 'triplet': [0.28, 0.53, 0.77],
 'cloud': [0.67, 0.96, 1.2],
 'heel': [0.27, 0.6]}
