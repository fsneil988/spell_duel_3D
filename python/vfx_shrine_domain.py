"""Shrine domain spell geometry and animation."""
from vfx_bridge import Map, Record, absent, array_from, construct, cos, exp, get, hypot, integer, invoke, loop_range, pi, remainder, sequence_flatMap, sequence_map, sequence_reduce, sin, sqrt
envelope = lambda t, a, b, c, d, *_unused: smooth(t, a, b) * (1 - smooth(t, c, d))
vertexShader = """
  varying vec2 tex;
  void main(){
    tex=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""
fragmentShader = """
  varying vec2 tex;
  uniform float opacity,front,telegraph;
  void main(){
    float taper=pow(max(0.,sin(tex.x*3.14159265)),.58);
    float v=tex.y/max(.002,taper);
    float point=smoothstep(0.,.09,tex.x)*(1.-smoothstep(.93,1.,tex.x));
    float motion=1.-smoothstep(front-.12,front,tex.x);
    float edge=exp(-abs(v-.12)*23.);
    float bevel=smoothstep(.025,.14,v)*(1.-smoothstep(.43,1.,v));
    float sparks=pow(.5+.5*sin(tex.x*173.+v*9.),14.)*bevel;
    vec3 red=mix(vec3(.85,.017,.043),vec3(1.,.91,.79),max(edge,bevel*.46));
    float alpha=(edge+bevel*.71+sparks*.18)*point*motion;
    if(telegraph>.5){
      alpha=(edge*.74+bevel*.46)*point;
      red=vec3(.92,.16,.20);
    }
    gl_FragColor=vec4(red,clamp(alpha*opacity,0.,1.));
    #include <colorspace_fragment>
  }
"""

def slashLanes(wave):
    lanes = sequence_map(wave.lanes, lambda offset, *_unused: Record({'angle': wave.angle, 'offset': offset}))
    if not absent(get(wave, 'cross')):
        for offset in [0, -0.4, 0.4]:
            lanes.extend((Record({'angle': wave.cross, 'offset': offset}),))
    return lanes

def arcDepth(along, radius):
    curveRadius = radius * 1.48
    return curveRadius - sqrt(max(0, curveRadius * curveRadius - along * along))

def shrineCue(t):
    opening = infiniteDomainCue(t)

    def animate_1(_argument_0):
        _value_2 = _argument_0
        time = get(_value_2, 'time')
        return 0 if t < time else exp(-(t - time) * 12)
    wave = max(0, *sequence_map(shrineWaves, animate_1))
    return Record({'color': 0xe74254, 'shadow': opening.shadow, 'flash': max(opening.flash * 0.78, wave * 0.24), 'shake': opening.shake + wave * 0.54, 'fov': opening.fov})

def bladeRibbon(group, angle, offset, radius, width, height, tilt, telegraph):
    positions = []
    uvs = []
    indices = []
    segments = 64
    c = cos(angle)
    s = sin(angle)
    low = 0
    high = radius
    for i in loop_range(0, integer(16)):
        mid = (low + high) * 0.5
        if hypot(mid, offset * radius + arcDepth(mid, radius)) <= radius:
            low = mid
        else:
            high = mid
    for i in loop_range(0, integer(segments) + 1):
        fraction = i / segments
        along = (fraction * 2 - 1) * low
        bend = offset * radius + arcDepth(along, radius)
        middleX = c * bend - s * along
        middleZ = s * bend + c * along
        for side in [0, 1]:
            thickness = side * width
            positions.extend((middleX + c * thickness * cos(tilt), height + thickness * sin(tilt), middleZ + s * thickness * cos(tilt)))
            uvs.extend((fraction, side))
        k = i * 2
        if i:
            indices.extend((k - 2, k - 1, k, k - 1, k + 1, k))
    geometry = construct(T.BufferGeometry)
    geometry.setAttribute('position', construct(T.Float32BufferAttribute, positions, 3))
    geometry.setAttribute('uv', construct(T.Float32BufferAttribute, uvs, 2))
    invoke(geometry.setIndex, indices)
    material = construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'toneMapped': False, 'blending': T.AdditiveBlending, 'uniforms': Record({'opacity': Record({'value': 0}), 'front': Record({'value': 0}), 'telegraph': Record({'value': telegraph})})}))
    mesh = construct(T.Mesh, geometry, material)
    group.add(mesh)

    def animate_3(opacity, front):
        mesh.visible = opacity > 0.006
        material.uniforms.opacity.value = opacity
        material.uniforms.front.value = front
    return animate_3

def sprite(group, texture, color):
    material = construct(T.SpriteMaterial, Record({'map': vfxTexture(texture), 'color': color, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'toneMapped': False, 'blending': T.AdditiveBlending}))
    object = construct(T.Sprite, material)
    group.add(object)
    return object

def monument(group, radius):
    altar = construct(T.Group)
    group.add(altar)
    altar.name = 'shrine-backdrop'
    altar.position.set(0, 0, -radius * 1.75)
    rock = construct(T.MeshStandardMaterial, Record({'color': 0x1b1524, 'roughness': 0.63, 'metalness': 0.31, 'flatShading': True}))
    lacquer = construct(T.MeshStandardMaterial, Record({'color': 0x542532, 'emissive': 0xa62d4d, 'emissiveIntensity': 0.39, 'roughness': 0.49, 'metalness': 0.47, 'flatShading': True}))
    glyph = construct(T.MeshBasicMaterial, Record({'color': 0xff8d69, 'toneMapped': False}))

    def install(geometry, material, x, y, z):
        part = construct(T.Mesh, geometry, material)
        part.position.set(x, y, z)
        altar.add(part)
        return part
    install(construct(T.CylinderGeometry, 1.62, 1.91, 0.28, 8), rock, 0, 0.14, 0)
    install(construct(T.CylinderGeometry, 1.31, 1.57, 0.21, 8), lacquer, 0, 0.36, 0)
    platform = install(construct(T.TorusGeometry, 1.25, 0.041, 6, 64), glyph, 0, 0.48, 0)
    platform.rotation.x = -pi / 2
    pillars = []
    for i in loop_range(0, integer(6)):
        a = i * TAU / 6
        x = 1.16 * sin(a)
        z = 1.16 * cos(a)
        pillar = install(construct(T.CylinderGeometry, 0.19, 0.28, 1.78, 5), rock, x, 1.35, z)
        pillar.rotation.z = sin(a) * 0.2
        pillar.rotation.x = -cos(a) * 0.2
        fixture = install(construct(T.OctahedronGeometry, 0.25), lacquer, x, 2.3, z)
        fixture.scale.set(0.82, 1.94, 0.78)
        install(construct(T.CylinderGeometry, 0.26, 0.28, 0.07, 5), glyph, x, 0.79, z)
        pillars.extend((pillar,))
    cage = install(construct(T.TorusGeometry, 0.83, 0.069, 8, 7), lacquer, 0, 2.27, 0)
    cage.rotation.x = pi / 2
    stone = install(construct(T.DodecahedronGeometry, 0.48), lacquer, 0, 2.67, 0)
    crown = install(construct(T.TorusGeometry, 0.71, 0.036, 7, 36, TAU * 0.81), glyph, 0, 2.72, 0)
    crown.rotation.x = 0.41

    def animate_4(t, alive):
        altar.visible = alive > 0.01
        altar.position.y = 3.2 - 3.5 * (1 - alive)
        altar.scale.setScalar(1.85 + alive * 0.95)
        for i, pillar in enumerate(pillars):
            pillar.scale.y = 0.83 + alive * 0.27 + 0.03 * sin(t * 2 + i)
        stone.position.y = 2.55 + sin(t * 2.6) * 0.17
        stone.rotation.set(t * 0.71, t * 1.26, t * 0.47)
        crown.rotation.y = t * 0.83
        crown.rotation.z = -t * 1.4
        lacquer.emissiveIntensity = 0.3 + alive * 0.57
    return animate_4

def streak(group, wave, _argument_2, radius, number):
    _value_5 = _argument_2
    angle = get(_value_5, 'angle')
    offset = get(_value_5, 'offset')
    trace = bladeRibbon(group, angle, offset, radius, wave.width, 0.058 + number * 0.002, 0, 1)
    blade = bladeRibbon(group, angle, offset, radius, 1.66, 0.78 + remainder(number, 3) * 0.38, (1 if remainder(number, 2) else -1) * 0.89, 0)
    ghost = bladeRibbon(group, angle, offset, radius, 1.13, 1.18 + remainder(number, 3) * 0.38, (1 if remainder(number, 2) else -1) * 1.1, 0)

    def animate_6(t):
        moment = t - wave.time
        wake = envelope(t, wave.time - 0.26, wave.time - 0.14, wave.time - 0.06, wave.time + 0.01)
        scar = 0 if moment < 0 else exp(-moment * 5)
        trace(wake * 0.61 + scar * 0.3, 1)
        active = envelope(t, wave.time - 0.065, wave.time + 0.01, wave.time + 0.11, wave.time + 0.25)
        front = 0.12 + smooth(moment, -0.065, 0.12)
        blade(active * 0.96, front)
        ghost(active * 0.39, front - 0.18)
    return animate_6

def shrineDomainArt(group, spell, source):
    _value_7 = spell
    range = get(_value_7, 'range')
    drawBackdrop = invoke(infiniteDomainArt, group, spell, source, Record({'timing': Record({'open': 0.51, 'close': 3.32, 'end': shrineEnd, 'beats': sequence_map(shrineWaves, lambda wave, *_unused: wave.time)}), 'tint': 0xff4e64}))
    drawMonument = monument(group, range)
    lanes = sequence_flatMap(shrineWaves, lambda wave, i, *_unused: sequence_map(patterns.get(wave), lambda lane, j, *_unused: streak(group, wave, lane, range, i + j)))
    sparks = array_from(Record({'length': 18}), lambda _, i, *_unused: sprite(group, 'spark' if remainder(i, 3) else 'smoke', 0xff827a if remainder(i, 3) else 0xb74d60))
    flare = sprite(group, 'flash', 0xff805d)

    def animate_8(t):
        on = envelope(t, 0.04, 0.58, 3.25, shrineEnd)
        drawMonument(t, on)
        drawBackdrop(t)
        for drawLane in lanes:
            drawLane(t)
        last = sequence_reduce(shrineWaves, lambda value, wave, *_unused: wave.time if wave.time <= t else value, 0)
        age = t - last
        collision = exp(-age * 6) * (1 - smooth(age, 0.19, 0.36)) if last > 0 else 0
        final = pulseEnd(t)
        flare.position.y = 1.05
        flare.scale.setScalar(1.44 + final * 3.56)
        flare.material.opacity = collision * 0.37 + final * 0.56
        for i, spark in enumerate(sparks):
            a = i * 2.399963 + t * 0.91
            radius = range * (0.26 + remainder(i, 6) * 0.109) * min(1, age * 2.8 + 0.42)
            spark.position.set(sin(a) * radius, 0.26 + age * (1.2 + remainder(i, 4) * 0.79), cos(a) * radius)
            spark.scale.set(0.28 + remainder(i, 5) * 0.11, 0.54 + remainder(i, 3) * 0.43, 1)
            spark.material.rotation = a
            spark.material.opacity = collision * (0.24 + remainder(i, 4) * 0.17)
    return animate_8

def pulseEnd(t):
    return 0 if t < 3.2 else exp(-(t - 3.2) * 6.1)

def configure(dependencies):
    global shrineWaves, shrineEnd, T, infiniteDomainArt, infiniteDomainCue, vfxTexture, TAU, smooth, patterns
    shrineWaves = dependencies.shrineWaves
    shrineEnd = dependencies.shrineEnd
    T = dependencies.T
    infiniteDomainArt = dependencies.infiniteDomainArt
    infiniteDomainCue = dependencies.infiniteDomainCue
    vfxTexture = dependencies.vfxTexture
    TAU = pi * 2
    smooth = T.MathUtils.smoothstep
    patterns = construct(Map, sequence_map(shrineWaves, lambda wave, *_unused: [wave, slashLanes(wave)]))
