"""Stand and arrow spell geometry and animation."""
from vfx_bridge import Float32Array, Record, absent, array_from, coalesce, construct, cos, exp, floor, get, integer, loop_range, pi, remainder, sequence_map, sign, sin
envelope = lambda t, a, b, c, d, *_unused: smooth(t, a, b) * (1 - smooth(t, c, d))

def flare(parent, map, color):
    item = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(map), 'color': color, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
    parent.add(item)
    return item

def part(group, geometry, material, x, y, z, w=1, h=1, d=1):
    mesh = construct(T.Mesh, geometry, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    group.add(mesh)
    return mesh

def effectSheet(group, color, shape):
    mesh = construct(T.Mesh, construct(T.PlaneGeometry, 1, 1), construct(T.ShaderMaterial, Record({'uniforms': Record({'color': Record({'value': construct(T.Color, color)}), 'shape': Record({'value': shape}), 'alpha': Record({'value': 0}), 'age': Record({'value': 0})}), 'side': T.DoubleSide, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False, 'vertexShader': 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'fragmentShader': """varying vec2 p;uniform vec3 color;uniform float shape,alpha,age;
          float band(float x,float w){return exp(-abs(x)/w);}
          float h(float x){return fract(sin(x*125.13)*43758.545);}
          void main(){
            float r=length(p),ang=atan(p.y,p.x+.00001),k=(ang+3.14159)*18.;
            float seed=h(floor(k)),q=fract(k)-.5;
            float streak=band(q,.07+seed*.09)*smoothstep(.18+seed*.31,.60,r);
            float sweep=band(r-(.63+sin(ang*17.+age*13.)*.028),.053);
            float spark=band(p.y,.042)*band(p.x,.51)+band(p.x,.041)*band(p.y,.61);
            float falloff=1.-smoothstep(.72,1.,r);
            float energy=shape<.5?streak*(.51+seed*.49)+sweep*.09:
              shape<1.5?sweep*.85+streak*.47+spark*.48:spark*.91+streak*.54+band(r,.30)*.35;
            vec3 tint=mix(color,vec3(.95,.985,1.),clamp(sweep*.51+spark*.6,0.,1.));
            gl_FragColor=vec4(tint,clamp(energy*falloff*alpha,0.,1.));
            #include <colorspace_fragment>
          }"""})))
    group.add(mesh)
    return mesh

def paint(mesh, t, alpha):
    mesh.visible = alpha > 0.008
    mesh.material.uniforms.age.value = t
    mesh.material.uniforms.alpha.value = alpha

def fist(parent, oval, primary, band):
    hand = construct(T.Group)
    parent.add(hand)
    part(hand, oval, primary, 0, 0, 0.035, 0.31, 0.25, 0.34)
    for i in loop_range(0, integer(4)):
        part(hand, oval, band, (i - 1.5) * 0.14, 0.077, -0.218, 0.087, 0.113, 0.129)
    part(hand, oval, primary, 0.228, -0.097, -0.143, 0.12, 0.14, 0.16)
    return hand

def platinumArt(group):
    _value_1 = standArrowTiming.platinum
    beats = get(_value_1, 'beats')
    reach = get(_value_1, 'reach')
    end = get(_value_1, 'end')
    _value_2 = sculptStand(group, False)
    actor = get(_value_2, 'actor')
    oval = get(_value_2, 'oval')
    primary = get(_value_2, 'primary')
    band = get(_value_2, 'band')
    fists = sequence_map(beats, lambda *_unused: fist(group, oval, primary, band))
    arms = sequence_map(beats, lambda *_unused: part(group, construct(T.CylinderGeometry, 0.145, 0.205, 1, 12), primary, 0, 0, 0))
    strikes = sequence_map(beats, lambda *_unused: flare(group, 'spark', 0xc6f2ff))
    aura = flare(group, 'magic', 0xb686ff)
    vortex = effectSheet(group, 0x789dff, 0)
    shock = effectSheet(group, 0x9bc7ff, 1)
    vortex.rotation.y = pi / 3
    shock.rotation.x = -pi / 2
    dust = array_from(Record({'length': 24}), lambda *_unused: flare(group, 'trace', 0x8cbfff))

    def animate_3(t):
        distance = coalesce(get(group.userData, 'standReach'), lambda: reach)
        alive = envelope(t, 0.03, 0.23, 1.25, end - 0.09)
        actor.visible = alive > 0.01
        finale = envelope(t, 1.085, 1.152, 1.21, 1.49)
        actor.position.set(-0.48, alive * 0.39, -0.28 - finale * 0.45)
        actor.rotation.x = -finale * 0.21
        actor.scale.setScalar(0.68 + alive * 0.64)
        actor.rotation.y = 0.13 - 0.2 * sin(t * 22) * alive
        primary.emissiveIntensity = 0.19 + alive * 0.48
        aura.position.set(-0.45, 1.2, -0.31)
        aura.scale.set(3.4, 3.88, 1)
        aura.material.opacity = alive * 0.33
        vortex.position.set(0, 1.59, -distance * 0.76)
        vortex.scale.set(8.1, 6.15, 1)
        paint(vortex, t, alive * 0.61 + finale * 0.55)
        shock.position.set(0, 0.13, -distance)
        shock.scale.setScalar(2.2 + smooth(t, 1.11, 1.44) * 7.5)
        paint(shock, t, finale * 1.22)
        for i, hand in enumerate(fists):
            age = t - beats[i]
            side = 1 if remainder(i, 2) else -1
            last = i == len(beats) - 1
            drive = smooth(age, -0.19 if last else -0.14, 0.015)
            z = T.MathUtils.lerp(-0.53, -distance, drive)
            x = side * (0.56 - 0.31 * drive)
            y = 1.76 + (remainder(i, 3) - 1) * 0.19 + (0.16 if last else 0)
            hand.visible = age >= -0.19 and age < (0.18 if last else 0.133)
            hand.position.set(x, y, z)
            hand.rotation.set(-0.16, 0, side * 0.32)
            hand.scale.setScalar(1.19 + drive * 0.69 if last else 0.74 + drive * 0.55)
            arm = arms[i]
            arm.visible = hand.visible
            arm.rotation.x = pi / 2
            arm.position.set(x, y, (z - 0.62) * 0.5)
            arm.scale.set(0.92, max(0.22, -z - 0.34), 0.94)
            strikes[i].position.set(x, y, -distance)
            strikes[i].scale.setScalar(3.58 if last else 1.88)
            strikes[i].material.opacity = envelope(age, -0.022, 0.023, 0.046, 0.16) * 0.87
        for i, line in enumerate(dust):
            phase = remainder(i * 0.618034 + t * 4.6, 1)
            a = i * 2.39996
            line.position.set(cos(a) * (0.52 + phase * 0.64), 1.47 + sin(a) * 0.73, -phase * distance)
            line.scale.set(0.26 + phase * 0.82, 0.078, 1)
            line.material.rotation = 0.12 * sin(a)
            line.material.opacity = alive * (1 - phase) * 0.49
    return animate_3

def requiemArt(group, spell):
    _value_4 = standArrowTiming.requiem
    capture = get(_value_4, 'capture')
    reset = get(_value_4, 'reset')
    finish = get(_value_4, 'finish')
    end = get(_value_4, 'end')
    _value_5 = sculptStand(group, True)
    actor = get(_value_5, 'actor')
    primary = get(_value_5, 'primary')
    halo = flare(group, 'flash', 0xffe6a0)
    lens = effectSheet(group, 0xb6ccff, 0)
    floor = effectSheet(group, 0xffd17d, 1)
    lens.rotation.y = 0.72
    floor.rotation.x = -pi / 2
    snaps = array_from(Record({'length': 9}), lambda *_unused: flare(group, 'spark', 0xffe7b4))
    paths = array_from(Record({'length': 30}), lambda _, i, *_unused: flare(group, 'trace' if remainder(i, 4) else 'magic', 0xb3d4ff if remainder(i, 3) else 0xf4d885))
    echoRings = array_from(Record({'length': 3}), lambda *_unused: part(group, construct(T.TorusGeometry, 1, 0.015, 6, 70), construct(T.MeshBasicMaterial, Record({'color': 0xd2e8ff, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'blending': T.AdditiveBlending})), 0, 0, 0))
    ringMaterial = construct(T.MeshBasicMaterial, Record({'color': 0xd4deff, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'blending': T.AdditiveBlending}))
    ring = part(group, construct(T.TorusGeometry, 1, 0.019, 7, 72), ringMaterial, 0, 0.07, 0)
    ring.rotation.x = -pi / 2

    def animate_6(t):
        active = envelope(t, 0.1, capture, finish + 0.21, end)
        reversal = envelope(t, reset - 0.25, reset, finish + 0.045, 1.66)
        voidBurst = envelope(t, reset - 0.025, reset + 0.04, finish + 0.047, 1.78)
        lens.position.set(0, 1.22, -0.8)
        lens.scale.set(2.5 + (1 - reversal) * 5.1, 5.7, 1)
        paint(lens, t, voidBurst * 1.08)
        orbit = get(get(group.userData, 'requiemEchoes'), 0)
        floor.position.set(coalesce(get(orbit, 'x'), lambda: 0), 0.11, coalesce(get(orbit, 'z'), lambda: 0))
        floor.scale.setScalar(spell.range * (1.19 - reversal * 0.78))
        paint(floor, t, active * 0.55 + voidBurst * 0.73)
        actor.visible = active > 0.01
        actor.position.set(0, active * 0.39, 1.0)
        actor.scale.setScalar(0.79 + 1.06 * active)
        primary.emissiveIntensity = 0.23 + active * 0.52 + reversal * 0.49
        halo.position.set(0, 2.51, 1.26)
        halo.scale.setScalar(2.0 + reversal * 3.4)
        halo.material.opacity = active * 0.52
        ring.scale.setScalar(spell.range * (0.24 + 0.76 * smooth(t, capture - 0.18, capture + 0.42)) * (1 - 0.8 * reversal))
        ringMaterial.opacity = active * 0.68
        for index, rim in enumerate(echoRings):
            at = reset - 0.31 + index * 0.115
            shrink = smooth(t, at, at + 0.39)
            rim.rotation.set(-pi / 2 + index * 0.18, index * 0.31, t * 0.63)
            rim.position.y = 0.35 + index * 0.61
            rim.scale.setScalar(spell.range * (1.13 - shrink * 1.04))
            rim.material.opacity = envelope(t, at - 0.035, at + 0.067, at + 0.2, at + 0.4) * 0.83
        echoes = coalesce(get(group.userData, 'requiemEchoes'), lambda: [])
        for i, flash in enumerate(snaps):
            at = get(echoes, i)
            flash.material.opacity = envelope(t, reset - 0.021, reset + 0.044, finish + 0.035, 1.65) * 0.9 if at else 0
            if at:
                flash.position.set(at.x, 1.31, at.z)
            flash.scale.setScalar(1.1 + reversal * 1.16)
        for i, line in enumerate(paths):
            a = i * 2.39996
            phase = remainder(i * 0.618034 + (-t if t < reset else t) * 0.86 + 2, 1)
            r = spell.range * (0.18 + phase * 0.82) * (1 - reversal * 0.78)
            line.position.set(cos(a) * r, 0.45 + phase * 2.41, sin(a) * r)
            line.scale.set(0.22 + phase * 0.65, 0.096 + phase * 0.16, 1)
            line.material.rotation = a + (0 if t < reset else pi)
            line.material.opacity = active * (0.28 + phase * 0.43) + reversal * 0.23
    return animate_6

def sagittariusArt(group):
    _value_7 = standArrowTiming.sagittarius
    launch = get(_value_7, 'launch')
    flight = get(_value_7, 'flight')
    end = get(_value_7, 'end')
    reach = get(_value_7, 'reach')
    gold = construct(T.MeshStandardMaterial, Record({'color': 0xffd06b, 'emissive': 0xffa62a, 'emissiveIntensity': 0.73, 'metalness': 0.31, 'roughness': 0.31}))
    bow = construct(T.Group)
    group.add(bow)
    bow.position.set(0.35, 1.55, -0.51)
    insignia = construct(T.Group)
    group.add(insignia)
    feather = armorPlate([[-0.047, 0], [0.075, 0.036], [0.3, 0.58], [0.18, 0.62], [0.04, 0.46], [-0.1, 0.13]], 0.024)
    for side in [-1, 1]:
        for i in loop_range(0, integer(9)):
            vane = part(insignia, feather, gold, side * (0.21 + i * 0.139), 0.45 + i * 0.083, 0.04 + i * 0.019, side * (1 + i * 0.09), 1 + i * 0.15, 0.62)
            vane.rotation.z = -side * (0.41 + i * 0.12)
    releaseWave = effectSheet(group, 0xffc65c, 1)
    hitStar = effectSheet(group, 0xffda86, 2)
    releaseWave.rotation.x = -pi / 2
    hitStar.rotation.y = 0.78
    paleGold = construct(T.MeshStandardMaterial, Record({'color': 0xffedaa, 'emissive': 0xffb629, 'emissiveIntensity': 0.41, 'metalness': 0.52, 'roughness': 0.27}))
    bronze = construct(T.MeshStandardMaterial, Record({'color': 0x92541d, 'emissive': 0xb16017, 'emissiveIntensity': 0.16, 'metalness': 0.6, 'roughness': 0.4}))
    grip = construct(T.Group)
    bow.add(grip)
    grip.position.z = -0.44
    part(grip, construct(T.CylinderGeometry, 0.107, 0.119, 0.52, 12), bronze, 0, 0, 0)
    collars = construct(T.TorusGeometry, 0.111, 0.024, 7, 18)
    for i in loop_range(0, integer(7)):
        part(grip, collars, paleGold if remainder(i, 2) else gold, 0, -0.23 + i * 0.077, 0).rotation.x = pi / 2
    limb = armorPlate([[0.41, 0.14], [0.5, 0.33], [0.5, 0.64], [0.38, 0.91], [0.19, 1.12], [-0.07, 1.34], [-0.23, 1.51], [-0.29, 1.4], [-0.14, 1.17], [0.02, 1.04], [0.14, 0.85], [0.22, 0.66], [0.25, 0.37], [0.33, 0.16]], 0.17)
    ridge = armorPlate([[0.36, 0.2], [0.44, 0.36], [0.43, 0.67], [0.27, 0.96], [0.03, 1.19], [-0.22, 1.45], [-0.16, 1.31], [0.1, 1.06], [0.22, 0.82], [0.34, 0.59], [0.31, 0.34]], 0.048)
    plate = armorPlate([[0.32, 0.13], [0.63, 0.2], [0.59, 0.4], [0.48, 0.53], [0.29, 0.42], [0.22, 0.25]], 0.19)
    boss = construct(T.OctahedronGeometry, 0.13)
    inlay = construct(T.OctahedronGeometry, 0.088)
    limbs = []
    for side in [-1, 1]:
        assembly = construct(T.Group)
        bow.add(assembly)
        assembly.scale.y = side
        limbs.extend((assembly,))
        part(assembly, limb, gold, -0.095, 0, 0).rotation.y = pi / 2
        part(assembly, ridge, paleGold, 0.094, 0, 0).rotation.y = pi / 2
        part(assembly, plate, bronze, -0.096, 0, -0.012).rotation.y = pi / 2
        part(assembly, boss, paleGold, 0.112, 0.29, -0.404, 1, 1.3, 0.83)
        part(assembly, inlay, bronze, 0.136, 0.67, -0.35, 0.71, 1.34, 0.53)
        part(assembly, inlay, paleGold, 0.117, 0.95, -0.2, 0.77, 1.21, 0.59)
        part(assembly, inlay, paleGold, 0.02, 1.36, 0.19, 0.73, 1.19, 0.72)
    stringPositions = construct(T.BufferAttribute, construct(Float32Array, 9), 3).setUsage(T.DynamicDrawUsage)
    stringGeom = construct(T.BufferGeometry).setAttribute('position', stringPositions)
    string = construct(T.Line, stringGeom, construct(T.LineBasicMaterial, Record({'color': 0xffeac3})))
    string.frustumCulled = False
    bow.add(string)
    arrow = construct(T.Group)
    group.add(arrow)
    shaft = part(arrow, construct(T.CylinderGeometry, 0.032, 0.044, 1.95, 9), gold, 0, 0, 0.54)
    shaft.rotation.x = pi / 2
    tip = part(arrow, construct(T.ConeGeometry, 0.156, 0.46, 4), gold, 0, 0, -0.59)
    tip.rotation.x = -pi / 2
    plume = construct(T.ConeGeometry, 0.108, 0.5, 3)
    for i in loop_range(0, integer(3)):
        fin = part(arrow, plume, gold, cos(i * tau / 3) * 0.077, sin(i * tau / 3) * 0.077, 1.4)
        fin.rotation.set(-pi / 2, 0, i * tau / 3)
    burst = flare(group, 'spark', 0xffe49c)
    streakGeometry = construct(T.BufferGeometry)
    streakVertices = construct(T.BufferAttribute, construct(Float32Array, 12 * 6), 3).setUsage(T.DynamicDrawUsage)
    streakGeometry.setAttribute('position', streakVertices)
    streak = construct(T.LineSegments, streakGeometry, construct(T.LineBasicMaterial, Record({'color': 0xffd77b, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'blending': T.AdditiveBlending})))
    streak.frustumCulled = False
    group.add(streak)
    bowSpark = flare(group, 'spark', 0xffecae)
    chargeRays = effectSheet(group, 0xfcc160, 0)
    chargeRays.rotation.y = 0.82
    arrowHead = effectSheet(group, 0xffecc1, 2)
    arrowHead.rotation.y = 0.7
    shards = array_from(Record({'length': 28}), lambda _, i, *_unused: flare(group, 'trace' if remainder(i, 3) else 'spark', 0xffc769 if remainder(i, 4) else 0xfff5d6))
    tail = array_from(Record({'length': 18}), lambda _, i, *_unused: flare(group, 'trace' if remainder(i, 4) else 'spark', 0xffdd7d))
    tracer = construct(T.PointLight, 0xffc857, 0, 8)
    group.add(tracer)

    def animate_8(t):
        stop = coalesce(get(group.userData, 'arrowStop'), lambda: reach)
        contact = get(group.userData, 'arrowImpact')
        charge = smooth(t, 0, launch - 0.05)
        progress = T.MathUtils.clamp((t - launch) / flight, 0, 1)
        distance = min(stop, progress * reach)
        age = t - contact.at if contact else -1
        drawGlow = envelope(t, 0.18, 0.66, launch + 0.045, launch + 0.25)
        insignia.visible = drawGlow > 0.015
        insignia.position.set(0, 0.86, 0.12)
        insignia.rotation.y = 0.41
        insignia.scale.setScalar(0.27 + drawGlow * 0.89)
        releaseWave.position.set(0, 0.13, -0.44)
        releaseWave.scale.setScalar(1.1 + smooth(t, launch, launch + 0.41) * 9.8)
        paint(releaseWave, t, envelope(t, launch - 0.03, launch + 0.05, launch + 0.1, launch + 0.48) * 1.09)
        hitStar.position.set(0, 1.21, -coalesce(get(contact, 'distance'), lambda: stop))
        hitStar.scale.setScalar(2.35 + smooth(age, 0, 0.19) * 8.2)
        paint(hitStar, t, envelope(age, 0, 0.028, 0.067, 0.38) * 1.42)
        bowSpark.position.set(0.35, 1.51, -0.82)
        bowSpark.scale.set(1.25 + charge * 1.46, 0.32 + charge * 0.49, 1)
        bowSpark.material.rotation = 0.19
        bowSpark.material.opacity = drawGlow * 0.77
        chargeRays.position.set(0.38, 1.4, -0.54)
        chargeRays.scale.set(2.7 + charge * 4.2, 2.3 + charge * 2.9, 1)
        paint(chargeRays, t, drawGlow * 0.74)
        arrowHead.position.set(0.3 * (1 - progress), 1.51, -distance - 0.4)
        arrowHead.scale.setScalar(1.1 + progress * 1.51)
        paint(arrowHead, t, envelope(t, launch, launch + 0.055, launch + flight, end - 0.37) * (0.97 if age < 0.015 else 0))
        for i, piece in enumerate(shards):
            seed = remainder(i * 0.618034, 1)
            a = i * 2.39996
            phase = remainder(seed + t * 0.93, 1)
            loose = max(0, age)
            size = 0.55 + loose * (4 + seed * 8) if age >= 0 else (2.46 + seed * 0.78) * (1 - phase)
            z = -contact.distance + sin(a) * size * 0.53 if age >= 0 else -0.52 + sin(a) * size * 0.57
            piece.position.set(cos(a) * size, 1.34 + sin(a) * size * 0.51 + loose * (1.5 + seed * 2.8), z)
            piece.scale.set(0.14 + seed * 0.46, 0.079 + seed * 0.16, 1)
            piece.material.rotation = a + phase * 0.62
            piece.material.opacity = envelope(age, 0, 0.045, 0.19, 0.58) * (0.55 + seed * 0.42) if age >= 0 else drawGlow * sin(phase * pi) * (0.28 + seed * 0.64)
        streak.material.opacity = envelope(t, launch, launch + 0.055, launch + flight, end - 0.15) * 0.85
        for i in loop_range(0, integer(12)):
            seed = remainder(i * 0.618034, 1)
            a = i * 2.39996 + t * 6.2
            r = seed * 0.38
            front = max(0, distance - seed * 2.65)
            back = max(0, front - (0.55 + seed * 4.75))
            x = cos(a) * r
            y = sin(a) * r + 1.56
            streakVertices.setXYZ(i * 2, x, y, -front)
            streakVertices.setXYZ(i * 2 + 1, x * 1.31, 1.56 + (y - 1.56) * 1.21, -back)
        streakVertices.needsUpdate = True
        bow.visible = t < launch + 0.19
        bow.scale.setScalar(0.53 + charge * 0.47)
        bow.rotation.z = -0.28 + charge * 0.17
        pull = charge * (1 - smooth(t, launch, launch + 0.12))
        rebound = sin((t - launch) * 87) * exp(-(t - launch) * 19) * 0.057 if t >= launch else 0
        for limb in limbs:
            limb.rotation.x = (pull * 0.066 + rebound) * sign(limb.scale.y)
        stringPositions.setXYZ(0, 0, -1.4, 0.27 + pull * 0.092)
        stringPositions.setXYZ(1, 0, 0, 0.27 + pull * 0.94 + rebound)
        stringPositions.setXYZ(2, 0, 1.4, 0.27 + pull * 0.092)
        stringPositions.needsUpdate = True
        arrow.visible = t < launch + flight + 0.035 and age < 0.022
        arrow.position.set(0.35 * (1 - progress), 1.56, -0.41 + charge * 0.45 * (1 - progress) - distance)
        arrow.rotation.z = progress * 3.8 if t > launch else 0
        tracer.position.copy(arrow.position)
        tracer.intensity = charge * 13 if arrow.visible else envelope(age, 0, 0.046, 0.081, 0.3) * 29
        burst.position.set(0, 1.56, -coalesce(get(contact, 'distance'), lambda: stop))
        burst.scale.setScalar(1.05 + smooth(age, 0, 0.15) * 4.18)
        burst.material.opacity = envelope(age, 0, 0.035, 0.065, 0.33) * 0.92
        for i, line in enumerate(tail):
            phase = i / (len(tail) - 1)
            r = phase * 0.49
            a = i * 2.39996 + t * 16
            line.position.set(cos(a) * r, 1.56 + sin(a) * r, -max(0, distance - phase * 6.5))
            line.scale.set(0.21 + phase * 0.83, 0.12 + phase * 0.17, 1)
            line.material.rotation = 0.21 * sin(a)
            line.material.opacity = envelope(t, launch, launch + 0.06, launch + flight, end - 0.12) * (1 - phase) * 0.81
    return animate_8

def standArrowCue(spell, t, group):
    timing = get(standArrowTiming, spell.form)
    marks = get(timing, 'beats')
    if absent(marks):
        reset = get(timing, 'reset')
        if reset:
            marks = [reset, timing.finish]
        else:
            impact = get(get(get(group, 'userData'), 'arrowImpact'), 'at')
            marks = [timing.launch, coalesce(impact, lambda: timing.launch + timing.flight)]
    shock = max(sequence_map(marks, lambda at, *_unused: envelope(t, at - 0.022, at + 0.027, at + 0.048, at + 0.16)))
    final = marks[-1]
    climax = envelope(t, final - 0.032, final + 0.035, final + 0.12, final + 0.37)
    anticipation = envelope(t, 0.12, 0.3, marks[0] - 0.04, marks[0] + 0.1)
    return Record({'color': spell.color, 'shadow': envelope(t, 0.03, 0.33, final + 0.057, timing.end) * 0.42 + anticipation * 0.31, 'flash': max(shock * 0.29, climax * 0.58), 'shake': max(shock * 0.62, climax * 1.61), 'fov': -anticipation * 3.6 + climax * 7.0})

def configure(dependencies):
    global standArrowTiming, armorPlate, sculptStand, T, vfxTexture, smooth, tau, standArrowArt
    standArrowTiming = dependencies.standArrowTiming
    armorPlate = dependencies.armorPlate
    sculptStand = dependencies.sculptStand
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    smooth = T.MathUtils.smoothstep
    tau = pi * 2
    standArrowArt = Record({'platinum': platinumArt, 'requiem': requiemArt, 'sagittarius': sagittariusArt})
