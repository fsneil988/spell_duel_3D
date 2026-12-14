"""Effects spell geometry and animation."""
from vfx_bridge import (
    Float32Array, Record, array_from, construct, cos, get, integer, invoke, loop_range, pi,
    random, remainder, sin,
)
from impact_frames import impact_frame, scatter_frame
white = 0xfff3df

def mesh(group, geometry, color, opacity=1, wireframe=False):
    material = construct(T.MeshBasicMaterial, Record({'color': color, 'opacity': opacity, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'wireframe': wireframe}))
    object = construct(T.Mesh, geometry, material)
    group.add(object)
    return object

def flame(group, color):
    material = construct(T.SpriteMaterial, Record({'map': flameTexture, 'color': color, 'transparent': True, 'blending': T.AdditiveBlending, 'depthWrite': False}))
    sprite = construct(T.Sprite, material)
    group.add(sprite)
    return sprite

def arc(group, color, radius, width, fraction=1):
    return mesh(group, construct(T.TorusGeometry, radius, width, 6, 48 * fraction, TAU * fraction), color)

def crescent(group, color):
    shape = construct(T.Shape)
    shape.moveTo(-1.3, 0)
    shape.quadraticCurveTo(0, 1.05, 1.3, 0)
    shape.quadraticCurveTo(0, 0.36, -1.3, 0)
    return mesh(group, construct(T.ShapeGeometry, shape, 20), color)

def scatter(group, count, color, geometry, spread, gravity=3):

    def animate_53(_, i):
        piece = mesh(group, geometry, color)
        angle = i * TAU / count + random() * 0.3
        speed = spread * (0.4 + random() * 0.65)
        return Record({'piece': piece, 'x': cos(angle) * speed, 'z': sin(angle) * speed, 'y': 0.65 + random() * 2.4})
    pieces = array_from(Record({'length': count}), animate_53)

    def animate_54(t, visible=True):
        return scatter_frame(pieces, gravity, t, visible)
    return animate_54

def built_in_impact(kind, group, spec):
    return impacts[kind](group, spec)

def built_in_projectile(kind, group):
    if kind == 'fire':
        mesh(group, construct(T.IcosahedronGeometry, 0.26, 1), 0xffb73a)
        tail = flame(group, 0xff7d35)
        tail.position.z = -0.4
        tail.scale.set(0.95, 1.55, 1)
        return lambda t: impact_frame('fire_projectile', t, tail)
    if kind == 'gust':
        blade = crescent(group, 0xb7ffd8)
        blade.rotation.x = -0.55
        wake = crescent(group, 0xf4fff7)
        wake.position.z = -0.46
        wake.scale.setScalar(0.74)
        return lambda t: impact_frame('gust_projectile', t, blade, wake)
    boulder = mesh(group, construct(T.DodecahedronGeometry, 0.38), 0x9a714d)
    grain = mesh(group, construct(T.IcosahedronGeometry, 0.43, 0), 0xdcb286, 0.8, True)
    return lambda t: impact_frame('stone_projectile', t, boulder, grain)

def configure(dependencies):
    global T, flameTexture, TAU, up, impacts
    T = dependencies.T
    flameTexture = dependencies.flameTexture
    TAU = pi * 2
    up = construct(T.Vector3, 0, 1, 0)
    forward = construct(T.Vector3, 0, 0, 1)

    def animate_27(group, _argument_1):
        _value_28 = _argument_1
        color = get(_value_28, 'color')
        shell = mesh(group, construct(T.IcosahedronGeometry, 1.85, 1), color, 0.37, True)
        bands = [arc(group, color, 1.65, 0.032), arc(group, white, 1.79, 0.018)]
        return Record({'duration': 1.8, 'animate': lambda t, *_unused: impact_frame('shield', t, shell, bands, group)})

    def animate_29(group, _argument_1):
        _value_30 = _argument_1
        layers = get(_value_30, 'layers')
        size = get(_value_30, 'size')
        flash = flame(group, 0xffad55)
        embers = scatter(group, 8 * layers, 0xff953d, construct(T.OctahedronGeometry, 0.105), 2.2 * size)

        def animate_31(t):
            impact_frame('fire', t, flash, size)
            embers(t)
        return Record({'duration': 0.94, 'animate': animate_31})

    def animate_32(group, _argument_1):
        _value_33 = _argument_1
        range = get(_value_33, 'range')
        layers = get(_value_33, 'layers')
        size = get(_value_33, 'size')

        def animate_34(_, i):
            crystal = mesh(group, construct(T.OctahedronGeometry, 1), white if remainder(i, 3) == 0 else 0x8beaff, 0.82)
            return Record({'crystal': crystal, 'dist': range * (0.22 + 0.76 * i / (layers * 5 - 1)), 'angle': i * 2.39996})
        spikes = array_from(Record({'length': layers * 5}), animate_34)
        return Record({'duration': 0.98, 'animate': lambda t, *_unused: impact_frame('ice', t, spikes, range, size)})

    def animate_35(group, _argument_1):
        _value_36 = _argument_1
        color = get(_value_36, 'color')
        size = get(_value_36, 'size')
        layers = get(_value_36, 'layers')
        blades = array_from(Record({'length': layers}), lambda *_unused: crescent(group, color))
        return Record({'duration': 0.43, 'animate': lambda t, *_unused: impact_frame('gust', t, blades, size)})

    def animate_37(group, _argument_1):
        _value_38 = _argument_1
        color = get(_value_38, 'color')
        layers = get(_value_38, 'layers')
        range = get(_value_38, 'range')
        for branch in loop_range(0, integer(layers)):
            points = []
            for i in loop_range(0, integer(8) + 1):
                bend = (random() - 0.5) * (0 if i == 0 or i == 8 else 1)
                points.extend((construct(T.Vector3, branch * bend * 0.6, (8 - i) * 0.82, bend),))
            for i in loop_range(1, integer(len(points))):
                end = points[i]
                start = points[i - 1]
                axis = end.clone().sub(start)
                bolt = mesh(group, construct(T.CylinderGeometry, 0.04, 0.075, axis.length(), 5), color if branch else white)
                bolt.position.copy(start).lerp(end, 0.5)
                bolt.quaternion.setFromUnitVectors(up, axis.normalize())
        flash = arc(group, color, 1, 0.09)
        flash.rotation.x = pi / 2
        return Record({'duration': 0.36, 'animate': lambda t, *_unused: impact_frame('spark', t, flash, group, range)})

    def animate_39(group, _argument_1):
        _value_40 = _argument_1
        range = get(_value_40, 'range')
        layers = get(_value_40, 'layers')
        count = layers * 6
        geometry = construct(T.InstancedBufferGeometry)
        geometry.setAttribute('position', construct(T.Float32BufferAttribute, [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3))
        geometry.setAttribute('uv', construct(T.Float32BufferAttribute, [0, 0, 1, 0, 1, 1, 0, 1], 2))
        invoke(geometry.setIndex, [0, 1, 2, 0, 2, 3])
        geometry.setAttribute('phase', construct(T.InstancedBufferAttribute, construct(Float32Array, array_from(Record({'length': count}), lambda _, index, *_unused: index)), 1))
        geometry.instanceCount = count
        uniforms = Record({
            'age': Record({'value': 0}),
            'range': Record({'value': range}),
            'count': Record({'value': count}),
            'flame': Record({'value': flameTexture}),
        })
        material = construct(T.ShaderMaterial, Record({'uniforms': uniforms, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'vertexShader': """
                attribute float phase;
                uniform float age,range,count;
                varying vec2 vUv;
                varying float fade;
                void main(){
                  float angle=phase*6.283185/count;
                  float radius=range*(.22+.78*age);
                  float height=1.05+sin(age*3.141593)*1.6;
                  vec3 center=vec3(cos(angle)*radius,height*.48+sin(phase*2.+age*7.)*.18,sin(angle)*radius);
                  vec4 view=modelViewMatrix*vec4(center,1.);
                  float depth=-view.z;
                  fade=smoothstep(.62,1.55,depth)*smoothstep(0.,.09,age)*(1.-smoothstep(.44,1.,age));
                  vec2 size=vec2(1.25+.2*sin(phase),height);
                  view.xy+=position.xy*size*clamp(depth,0.,1.);
                  gl_Position=projectionMatrix*view;
                  vUv=uv;
                }
              """, 'fragmentShader': """
                uniform sampler2D flame;
                varying vec2 vUv;
                varying float fade;
                void main(){
                  float mask=texture2D(flame,vUv).a;
                  float alpha=mask*fade;
                  if(alpha<.015) discard;
                  vec3 color=mix(vec3(1.,.25,.07),vec3(1.,.88,.54),mask*mask);
                  gl_FragColor=vec4(color,alpha);
                }
              """}))
        ring = construct(T.Mesh, geometry, material)
        ring.frustumCulled = False
        group.add(ring)
        return Record({'duration': 1.25, 'animate': lambda t, *_unused: impact_frame('nova', t, uniforms.age)})

    def animate_41(group, _argument_1):
        _value_42 = _argument_1
        color = get(_value_42, 'color')
        layers = get(_value_42, 'layers')
        size = get(_value_42, 'size')
        chunks = scatter(group, 5 * layers, color, construct(T.DodecahedronGeometry, 0.28), 3.5 * size, 4)
        return Record({'duration': 0.66, 'animate': chunks})

    def animate_43(group, _argument_1):
        _value_44 = _argument_1
        color = get(_value_44, 'color')
        layers = get(_value_44, 'layers')
        range = get(_value_44, 'range')

        def animate_45(_, i):
            vine = construct(T.Group)
            angle = i * TAU / (layers * 3)
            curve = construct(T.CatmullRomCurve3, [construct(T.Vector3), construct(T.Vector3, 0.24, 0.55, 0), construct(T.Vector3, -0.12, 1.1, 0), construct(T.Vector3, 0.46, 1.58, 0)])
            mesh(vine, construct(T.TubeGeometry, curve, 12, 0.065, 5, False), color)
            for j in loop_range(1, integer(3) + 1):
                thorn = mesh(vine, construct(T.ConeGeometry, 0.12, 0.38, 4), 0x86be47)
                thorn.position.copy(curve.getPoint(j / 4))
                thorn.rotation.z = -0.95 if remainder(j, 2) == 0 else 0.95
            vine.position.set(cos(angle) * range * 0.72, 0, sin(angle) * range * 0.72)
            vine.rotation.y = angle
            group.add(vine)
            return vine
        vines = array_from(Record({'length': layers * 3}), animate_45)
        return Record({'duration': 1.05, 'animate': lambda t, *_unused: impact_frame('snare', t, vines)})

    def animate_46(group, _argument_1):
        _value_47 = _argument_1
        color = get(_value_47, 'color')
        range = get(_value_47, 'range')
        layers = get(_value_47, 'layers')
        size = get(_value_47, 'size')
        onLand = get(_value_47, 'onLand')
        incoming = construct(T.Group)
        group.add(incoming)
        rock = mesh(incoming, construct(T.DodecahedronGeometry, size * 0.65), 0x514039)
        fire = flame(incoming, color)
        fire.scale.set(2.6, 4.6, 1)
        fire.position.y = 1
        shock = arc(group, color, 1, 0.1)
        shock.rotation.x = pi / 2
        debris = scatter(group, layers * 6, color, construct(T.IcosahedronGeometry, 0.16), range, 5)
        landed = False

        def animate_48(t):
            nonlocal landed
            arrived, blast = impact_frame('meteor', t, incoming, rock, shock, range)
            if arrived and (not landed):
                landed = True
                onLand()
            debris(blast, landed)
        return Record({'duration': 1.31, 'animate': animate_48})

    def animate_49(group, _argument_1):
        _value_50 = _argument_1
        color = get(_value_50, 'color')
        range = get(_value_50, 'range')
        layers = get(_value_50, 'layers')

        def animate_51(_, i):

            def animate_52(_, j):
                p = j / 35
                angle = p * TAU * 0.72
                return construct(T.Vector3, cos(angle) * p * range, sin(p * pi) * 1.25 + i * 0.38, sin(angle) * p * range)
            spiral = construct(T.CatmullRomCurve3, array_from(Record({'length': 36}), animate_52))
            return mesh(group, construct(T.TubeGeometry, spiral, 35, 0.07, 5, False), color if remainder(i, 2) else 0x9760ff, 0.9)
        arms = array_from(Record({'length': layers}), animate_51)
        core = mesh(group, construct(T.IcosahedronGeometry, 0.86, 0), 0x362058)
        stones = construct(T.InstancedMesh, construct(T.DodecahedronGeometry, 1, 0), construct(T.MeshStandardMaterial, Record({'color': 0x292333, 'emissive': 0x57349b, 'emissiveIntensity': 0.55, 'flatShading': True, 'transparent': True, 'depthWrite': False})), 15)
        piece = construct(T.Object3D)
        stones.frustumCulled = False
        stones.instanceMatrix.setUsage(T.DynamicDrawUsage)
        group.add(stones)
        return Record({'duration': 1.92, 'animate': lambda t, *_unused: impact_frame('storm', t, core, stones, piece, arms, range)})
    impacts = Record({
        'shield': animate_27,
        'fire': animate_29,
        'ice': animate_32,
        'gust': animate_35,
        'spark': animate_37,
        'nova': animate_39,
        'stone': animate_41,
        'snare': animate_43,
        'meteor': animate_46,
        'storm': animate_49,
    })
