"""Stand models spell geometry and animation."""
from vfx_bridge import Record, construct, get, integer, loop_range, pi, remainder, sequence_map

def armorPlate(outline, depth=0.09):
    shape = construct(T.Shape)
    for _entry in enumerate(outline):
        _value_1 = _entry
        i = get(_value_1, 0)
        x, y = get(_value_1, 1)
        if i == 0:
            shape.moveTo(x, y)
        else:
            shape.lineTo(x, y)
    shape.closePath()
    return construct(T.ExtrudeGeometry, shape, Record({'depth': depth, 'bevelEnabled': True, 'bevelSize': 0.027, 'bevelThickness': 0.024, 'bevelSegments': 2}))

def sculptStand(group, gold):
    actor = construct(T.Group)
    group.add(actor)

    def animate_2(color, emissive, metalness=0.34):
        return construct(T.MeshStandardMaterial, Record({'color': color, 'emissive': emissive, 'emissiveIntensity': 0.3, 'roughness': 0.39, 'metalness': metalness}))
    finish = animate_2
    primary = finish(0xd5a24b, 0xaa601c) if gold else finish(0x4d489a, 0x433493)
    satin = finish(0xffdf8c, 0xa86624) if gold else finish(0x9489c6, 0x49418a)
    metal = finish(0x9b4d25, 0x542117, 0.59) if gold else finish(0xe2bf66, 0x82622d, 0.59)
    dark = finish(0x412041, 0x2f1025) if gold else finish(0x171630, 0x261e4b)
    accent = finish(0x913744, 0x721323) if gold else finish(0x8f2245, 0x721623)
    eye = construct(T.MeshBasicMaterial, Record({'color': 0xfff18a if gold else 0xaefaff}))
    oval = construct(T.SphereGeometry, 1, 28, 18)

    def mesh(parent, geometry, material, x, y, z, w=1, h=1, d=1):
        object = construct(T.Mesh, geometry, material)
        object.position.set(x, y, z)
        object.scale.set(w, h, d)
        parent.add(object)
        return object

    def animate_3(_argument_0):
        x, y = _argument_0
        return construct(T.Vector2, x, y)
    torso = construct(T.LatheGeometry, sequence_map([[0, 0], [0.24, 0], [0.28, 0.21], [0.43, 0.39], [0.64, 0.68], [0.6, 0.85], [0.35, 0.98], [0, 1.02]], animate_3), 32)
    mesh(actor, torso, primary, 0, 0.64, 0, 1, 1, 0.79)
    mesh(actor, oval, dark, 0, 0.63, 0.01, 0.32, 0.21, 0.29)
    shoulder = armorPlate([[-0.26, -0.06], [-0.21, 0.12], [-0.03, 0.24], [0.18, 0.18], [0.33, -0.02], [0.25, -0.13], [0.05, -0.21]])
    chest = armorPlate([[-0.28, 0.08], [-0.12, 0.23], [0.19, 0.2], [0.3, 0.05], [0.15, -0.17], [-0.19, -0.14]], 0.05)
    shin = armorPlate([[-0.12, 0.25], [0.11, 0.25], [0.17, 0.12], [0.09, -0.29], [-0.03, -0.35], [-0.15, -0.13]], 0.05)
    brow = armorPlate([[-0.13, 0.025], [0.1, 0.063], [0.15, 0.008], [0.02, -0.04], [-0.105, -0.041]], 0.025)
    joint = construct(T.CapsuleGeometry, 0.13, 0.33, 6, 14)
    rivet = construct(T.OctahedronGeometry, 0.065)
    for side in [-1, 1]:
        mesh(actor, oval, primary, side * 0.225, 0.34, 0.015, 0.2, 0.29, 0.19).rotation.z = side * 0.22
        mesh(actor, joint, dark, side * 0.29, 0.02, 0.075).rotation.z = side * 0.14
        mesh(actor, oval, satin, side * 0.32, 0.14, -0.035, 0.15, 0.15, 0.15)
        mesh(actor, shin, metal, side * 0.33, -0.045, -0.18, side, 1, 1)
        mesh(actor, oval, primary, side * 0.37, -0.33, -0.07, 0.168, 0.109, 0.26)
        mesh(actor, shoulder, metal, side * 0.55, 1.36, -0.1, side, 1, 1)
        mesh(actor, oval, satin, side * 0.55, 1.15, 0.025, 0.184, 0.26, 0.21)
        mesh(actor, oval, primary, side * 0.69, 0.91, -0.11, 0.126, 0.23, 0.14).rotation.x = -0.28
        mesh(actor, oval, dark, side * 0.7, 0.74, -0.19, 0.14, 0.15, 0.12)
        mesh(actor, chest, satin, side * 0.26, 1.29, -0.31, side, 0.9, 1).rotation.y = side * 0.27
        mesh(actor, rivet, accent, side * 0.45, 1.28, -0.38)
        for j in loop_range(0, integer(5)):
            mesh(actor, oval, metal, side * (0.445 + j * 0.075), 1.45 - j * 0.039, 0.196, 0.037, 0.087, 0.046).rotation.z = side * 0.62
        for j in loop_range(0, integer(3)):
            mesh(actor, oval, satin if j == 1 else primary, side * (0.13 + j * 0.013), 1.08 - j * 0.131, -0.269, 0.135, 0.082, 0.081)
    mesh(actor, oval, primary, 0, 1.8, 0.01, 0.28, 0.38, 0.26)
    mesh(actor, oval, satin, 0, 1.76, -0.173, 0.215, 0.277, 0.124)
    jaw = armorPlate([[-0.19, 0.12], [-0.12, 0.18], [0.12, 0.18], [0.19, 0.12], [0.16, -0.035], [0.09, -0.1], [-0.09, -0.1], [-0.16, -0.035]], 0.037)
    mesh(actor, jaw, satin, 0, 1.69, -0.289)
    mesh(actor, oval, dark, 0, 1.645, -0.331, 0.079, 0.018, 0.022)
    mesh(actor, oval, satin, 0, 1.77, -0.317, 0.036, 0.072, 0.057)
    for side in [-1, 1]:
        mesh(actor, brow, dark, side * 0.099, 1.854, -0.313, side, 1, 1)
        mesh(actor, oval, eye, side * 0.098, 1.853, -0.326, 0.079, 0.021, 0.02).rotation.z = side * 0.22
        mesh(actor, oval, metal, side * 0.254, 1.777, -0.081, 0.042, 0.12, 0.084)
    crest = armorPlate([[-0.088, -0.3], [-0.105, 0.033], [-0.03, 0.24], [0.035, 0.22], [0.093, 0.037], [0.079, -0.19]], 0.04)
    for i in loop_range(0, integer(9)):
        x = (i - 4) * 0.068
        crown = mesh(actor, crest, (metal if remainder(i, 2) else satin) if gold else metal if i == 4 else dark, x, 2.06 - abs(x) * 0.33, -0.11 if gold else 0.1, 0.71, 1.02 - abs(x) * 0.49, 0.94)
        crown.rotation.set(-0.11 if gold else 0.4 + remainder(i, 2) * 0.14, -x * 0.8, -x * (2.8 if gold else 2.0))
    if gold:
        mesh(actor, rivet, accent, 0, 1.946, -0.329, 1.55, 2.24, 0.51)
        mesh(actor, rivet, accent, 0, 1.345, -0.413, 2.19, 1.49, 0.5)
        guard = armorPlate([[-0.47, -0.07], [-0.39, 0.02], [-0.17, 0.04], [0, -0.1], [0.17, 0.04], [0.39, 0.02], [0.47, -0.07], [0, -0.26]])
        mesh(actor, guard, metal, 0, 0.73, -0.25)
        for side in [-1, 1]:
            for i in loop_range(0, integer(3)):
                mesh(actor, rivet, accent, side * (0.46 + i * 0.081), 1.44 - i * 0.047, -0.27, 1, 0.7, 0.75)
    else:
        scarf = armorPlate([[-0.13, 0.11], [0.2, 0.09], [0.52, -0.038], [0.72, -0.19], [0.41, -0.16], [0.12, -0.11], [-0.12, -0.03]], 0.025)
        mesh(actor, scarf, accent, 0.14, 1.55, 0.13).rotation.set(0.26, 0.76, 0.22)
        mesh(actor, construct(T.TorusGeometry, 0.285, 0.039, 8, 29), accent, 0, 1.58, 0).rotation.x = pi / 2
        mesh(actor, rivet, metal, 0, 1.94, -0.291, 1.2, 1.35, 0.55)
    return Record({'actor': actor, 'primary': primary, 'band': metal, 'oval': oval})

def configure(dependencies):
    global T
    T = dependencies.T
