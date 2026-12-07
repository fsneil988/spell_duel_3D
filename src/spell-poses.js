const poseByKey={F:'fist',O:'open',V:'peace',P:'pinch',I:'point',T:'thumb',H:'three'};

export const spellPoses=combo=>Array.from(combo,key=>poseByKey[key]);
