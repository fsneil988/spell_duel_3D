"""Spell scenes spell geometry and animation."""
from vfx_bridge import _mapper, Float32Array, Record, array_from, atan2, call_optional, coalesce, construct, cos, floor, get, integer, loop_range, pi, remainder, sin, sqrt
clamp = lambda x, *_unused: max(0, min(1, x))

def luminous(group, geometry, color, opacity=1):
    material = construct(T.MeshBasicMaterial, Record({'color': color, 'opacity': opacity, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending}))
    object = construct(T.Mesh, geometry, material)
    group.add(object)
    return object

def particles(group, count, geometry, color, pose, material=None):
    batch = construct(T.InstancedMesh, geometry, coalesce(material, lambda: construct(T.MeshBasicMaterial, Record({'color': color, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending}))), count)
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.frustumCulled = False
    group.add(batch)
    piece = construct(T.Object3D)
    pose = _mapper(pose)

    def animate_77(t):
        for i in loop_range(0, integer(count)):
            seed = remainder(i * 71 + 19, count) / count
            pose(piece, i / count, seed, t, i)
            piece.updateMatrix()
            batch.setMatrixAt(i, piece.matrix)
        batch.instanceMatrix.needsUpdate = True
    return animate_77

def smoke(group, color, count, profile=0):
    base = construct(T.PlaneGeometry, 1, 1)
    geometry = construct(T.InstancedBufferGeometry).copy(base)
    base.dispose()
    geometry.instanceCount = count
    geometry.setAttribute('seed', construct(T.InstancedBufferAttribute, construct(Float32Array, array_from(Record({'length': count}), lambda _, i, *_unused: i / count)), 1))
    uniforms = Record({
        'age': Record({'value': 0}),
        'tint': Record({'value': construct(T.Color, color)}),
        'profile': Record({'value': profile}),
    })
    material = construct(T.ShaderMaterial, Record({'uniforms': uniforms, 'transparent': True, 'depthWrite': False, 'vertexShader': """
          attribute float seed;
          uniform float age,profile;
          varying vec2 local;
          varying float life,phase;
          void main(){
            float random=fract(seed*27.9+.31);
            life=clamp((age-random*.25)*1.3,0.,1.);
            phase=seed;
            float a=seed*6.283185+life*.9;
            float d=(.2+life*(1.9+min(1.,profile)*2.3))*(.73+random*.55);
            vec3 center=vec3(cos(a)*d,.28+life*(.75+random*1.65),sin(a)*d);
            if(profile>1.5){
              float height=seed*7.1;
              a=seed*66.+age*13.+height;
              d=(.31+height*.30)*(.46+life*.64);
              center=vec3(cos(a)*d,height,sin(a)*d);
            }
            vec4 view=modelViewMatrix*vec4(center,1.);
            float depth=-view.z;
            life*=smoothstep(.18,.63,depth);
            view.xy+=position.xy*(.16+life*(1.8+random*.7));
            gl_Position=projectionMatrix*view;
            local=uv*2.-1.;
          }
        """, 'fragmentShader': """
          uniform vec3 tint;
          uniform float profile;
          varying vec2 local;
          varying float life,phase;
          void main(){
            float seed=phase*23.;
            float disrupt=.19*sin(local.x*12.+seed+life*8.)*sin(local.y*8.-seed);
            float mask=1.-smoothstep(.19,.96,length(local)+disrupt);
            float alpha=mask*smoothstep(0.,.08,life)*(1.-smoothstep(.35,1.,life));
            if(alpha<.012) discard;
            vec3 ember=vec3(.94,.24,.057);
            float hot=(1.-smoothstep(.07,.5,life))*mask;
            if(profile>1.5) hot=0.;
            gl_FragColor=vec4(mix(tint*(.45+.45*mask),ember,hot*.76),alpha*.72);
          }
        """}))
    cloud = construct(T.Mesh, geometry, material)
    cloud.frustumCulled = False
    group.add(cloud)

    def animate_78(t):
        uniforms.age.value = t
    return animate_78

def orient(group, heading):
    space = construct(T.Group)
    if heading:
        space.rotation.y = atan2(-heading.x, -heading.z)
    group.add(space)
    return space

def frostFront(group, range):
    uniforms = Record({'age': Record({'value': 0})})
    material = construct(T.ShaderMaterial, Record({'uniforms': uniforms, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'vertexShader': """
          varying vec2 vUv;
          void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
        """, 'fragmentShader': """
          uniform float age;
          varying vec2 vUv;
          void main(){
            vec2 p=vec2(vUv.x*2.-1.,1.-vUv.y);
            float front=min(.99,age*2.4);
            float wing=.29+p.y*.62;
            float spread=1.-smoothstep(wing*.73,wing,abs(p.x));
            float behind=1.-smoothstep(front-.1,front+.015,p.y);
            float seam=pow(abs(sin(p.x*36.+sin(p.y*37.)*.8)*sin(p.y*54.)),14.);
            float wave=exp(-abs(p.y-front)*36.)*.78;
            float alpha=(.22+seam*.42+wave)*spread*behind*(1.-smoothstep(.59,1.,age));
            if(alpha<.015) discard;
            gl_FragColor=vec4(mix(vec3(.13,.54,.94),vec3(.72,.97,1.),min(1.,seam+wave)),alpha);
          }
        """}))
    ice = construct(T.Mesh, construct(T.PlaneGeometry, range * 0.88, range), material)
    ice.rotation.x = -PI / 2
    ice.position.set(0, 0.035, -range / 2)
    group.add(ice)

    def animate_79(t):
        uniforms.age.value = t
    return animate_79

def stageSpell(group, id, options):
    return _mapper(scenes[id])(group, options)

def configure(dependencies):
    global T, TAU, PI, scenes
    T = dependencies.T
    TAU = pi * 2
    PI = pi

    def animate_39(group, _argument_1):
        _value_40 = _argument_1
        color = get(_value_40, 'color')

        def animate_41(p, f, s, t):
            a = f * TAU + (t if t < 0.62 else 0.62 - (t - 0.62) * 1.9) * 8
            r = 1.4 + sin(t * PI) * 0.42
            p.position.set(cos(a) * r, sin(f * TAU * 3) * 0.77, sin(a) * r)
            p.rotation.set(f * TAU, a, 0)
            p.scale.setScalar(0.1 + sin(t * PI) * (0.65 + s))
        orbit = particles(group, 24, construct(T.OctahedronGeometry, 0.12), color, animate_41)
        return orbit

    def animate_42(group):
        ash = smoke(group, 0x453240, 13)

        def animate_43(p, f, s, t):
            a = f * TAU + t * 0.7
            r = sqrt(t) * (1.9 + s * 1.7)
            p.position.set(cos(a) * r, sin(t * PI) * (0.45 + s * 1.9), sin(a) * r)
            p.rotation.set(f * TAU + t * 7, t * 7, f * TAU)
            p.scale.set(0.62, 1.1 + s * 2.4, 0.62).multiplyScalar((1 - t) * (0.61 + s))
        tongues = particles(group, 30, construct(T.OctahedronGeometry, 0.12), 0xff8b30, animate_43)

        def animate_44(t):
            ash(t)
            tongues(t)
        return animate_44

    def animate_45(group, _argument_1):
        _value_46 = _argument_1
        range = get(_value_46, 'range')
        heading = get(_value_46, 'heading')
        space = orient(group, heading)
        freezing = frostFront(space, range)

        def animate_47(p, f, s, t, i):
            row = remainder(i, 9) / 8
            lateral = (remainder(i, 5) - 2) * 0.265
            grow = clamp(t * 3.3 - row * 1.5)
            z = -range * (0.11 + 0.86 * row)
            p.position.set(lateral * (1 + row * 1.85), grow * (0.38 + s * 0.33), z)
            p.rotation.set(-0.33 - row * 0.55, 0, lateral * 0.48)
            p.scale.set(1 + row * 0.57, grow * (1.7 + s * 2.7), 1 + row * 0.57)
        frost = particles(space, 45, construct(T.ConeGeometry, 0.12, 0.52, 5), 0xb3f7ff, animate_47)

        def animate_48(t):
            frost(t)
            freezing(t)
        return animate_48

    def animate_49(group, _argument_1):
        _value_50 = _argument_1
        heading = get(_value_50, 'heading')
        space = orient(group, heading)

        def animate_51(p, f, s, t):
            a = f * TAU + t * 4
            r = 0.2 + t * (0.46 + s * 1.7)
            p.position.set(cos(a) * r, 0.33 + sin(a) * r * 0.58, -t * (2 + s * 4))
            p.rotation.set(0.05, sin(a) * 0.34, 0)
            p.scale.set(0.52 + f, 0.7, 1 + t * 1.6)
        stream = particles(space, 35, construct(T.BoxGeometry, 0.038, 0.025, 0.86), 0xa9ffe8, animate_51)
        return stream

    def animate_52(group, _argument_1):
        _value_53 = _argument_1
        color = get(_value_53, 'color')
        source = get(_value_53, 'source')
        spear = construct(T.Group)
        group.add(spear)
        luminous(spear, construct(T.CylinderGeometry, 0.065, 0.105, 2.6, 6), 0xfff5c3)
        heads = luminous(spear, construct(T.OctahedronGeometry, 0.23, 0), color)
        heads.position.y = 1.25

        def animate_54(p, f, s, t):
            x = (1 if f > 0.1 else -1) * (1.15 + 0.5 * t)
            p.position.set(x, 6.6 + sin(t * PI) * 0.5, 0)
            p.rotation.set(0, t * 3, PI / 4)
            p.scale.set(0.15 + sin(t * PI), 0.25, 0.55)
        lenses = particles(group, 2, construct(T.OctahedronGeometry, 0.57, 0), 0xa9efff, animate_54)
        a = coalesce(call_optional(get(source, 'clone')), lambda: construct(T.Vector3, -2, 1.4, 4))
        start = a.clone().lerp(construct(T.Vector3, 0, 3, 0), 0.22)
        path = construct(T.QuadraticBezierCurve3, start, construct(T.Vector3, start.x * 0.36, 5.4, start.z * 0.32), construct(T.Vector3, 0, 0.85, 0))
        shift = construct(T.Vector3)
        tangent = construct(T.Vector3)
        up = construct(T.Vector3, 0, 1, 0)

        def animate_55(t):
            flight = clamp(t * 3.15)
            path.getPoint(flight, shift)
            tangent.copy(path.getTangent(flight))
            spear.position.copy(shift)
            spear.quaternion.setFromUnitVectors(up, tangent)
            spear.scale.setScalar(0.22 + 0.72 * clamp(t * 8))
            lenses(t)
        return animate_55

    def animate_56(group, _argument_1):
        _value_57 = _argument_1
        range = get(_value_57, 'range')
        color = get(_value_57, 'color')

        def animate_58(p, f, s, t):
            lift = clamp(t * 3.4 - f * 0.74)
            out = clamp((t - 0.34) * 1.55)
            p.position.set(0, lift * (0.52 + f * 4.2) * (1 - out * 0.75), 0)
            p.rotation.set(PI / 2, 0, t * 3 + f * 4)
            p.scale.setScalar(0.001 + range * lift * (0.36 + f * 0.29 + out * 0.58))
        circles = particles(group, 5, construct(T.TorusGeometry, 1, 0.03, 5, 30), color, animate_58)
        ash = smoke(group, 0x493744, 16, 1)

        def animate_59(t):
            circles(t)
            ash(clamp((t - 0.21) * 1.18))
        return animate_59

    def animate_60(group, _argument_1):
        _value_61 = _argument_1
        heading = get(_value_61, 'heading')
        space = orient(group, heading)

        def animate_62(p, f, s, t, i):
            side = 1 if remainder(i, 2) == 0 else -1
            row = floor(i / 2) / 9
            step = clamp(t * 3 - row * 0.7)
            p.position.set(side * (0.2 + step * (0.68 + s * 0.46)), sin(step * PI) * 0.83, -row * 4.7)
            p.scale.set(1.35, 0.43 + step * 0.5, 1.6)
            p.rotation.set(step * 2.2, side * row, side * step * 2.8)
        fracture = particles(space, 19, construct(T.DodecahedronGeometry, 0.33, 0), 0xbe946e, animate_62, construct(T.MeshStandardMaterial, Record({'color': 0x4b3640, 'emissive': 0x9f4e28, 'emissiveIntensity': 0.35, 'roughness': 0.76, 'transparent': True, 'depthWrite': False, 'flatShading': True})))
        return fracture

    def animate_63(group, _argument_1):
        _value_64 = _argument_1
        range = get(_value_64, 'range')

        def animate_65(p, f, s, t):
            grow = clamp(t * 2.8 - s * 1.5)
            a = f * TAU + grow * 1.4
            r = range * (0.19 + s * 0.65)
            p.position.set(cos(a) * r, 0.15 + grow * (0.27 + s * 1.25), sin(a) * r)
            p.rotation.set(a, TAU * s, PI * 0.25)
            p.scale.set(1.4, 0.28, 0.92).multiplyScalar(grow * (0.7 + s * 0.81))
        leaves = particles(group, 40, construct(T.OctahedronGeometry, 0.12), 0xbaf56b, animate_65)

        def animate_66(p, f, s, t):
            a = f * TAU
            bloom = clamp((t - s * 0.35 - 0.21) * 3.4)
            p.position.set(cos(a) * range * (0.4 + s * 0.37), 0.19 + bloom * (0.41 + s * 0.74), sin(a) * range * (0.4 + s * 0.37))
            p.rotation.set(a, s * 3, bloom * 2)
            p.scale.set(0.86, 0.4, 0.86).multiplyScalar(bloom)
        buds = particles(group, 15, construct(T.IcosahedronGeometry, 0.14, 0), 0xf1c0d3, animate_66)

        def animate_67(t):
            leaves(t)
            buds(t)
        return animate_67

    def animate_68(group, _argument_1):
        _value_69 = _argument_1
        range = get(_value_69, 'range')
        color = get(_value_69, 'color')
        ember = luminous(group, construct(T.SphereGeometry, 0.91, 20, 12), color, 0.83)
        ring = luminous(group, construct(T.TorusGeometry, 1.42, 0.05, 6, 36), 0xffe29e, 0.81)

        def animate_70(p, f, s, t):
            aim = clamp(t / 0.27)
            a = f * TAU + aim * 3
            shock = clamp((t - 0.27) / 0.73)
            r = (1 - aim) * (1 + s * 5) if t < 0.27 else shock * range * (0.73 + s * 0.68)
            p.position.set(cos(a) * r + t * 0.4, (0.7 + s * 5.3) * (1 - aim) + 5.7 * aim if t < 0.27 else sin(shock * PI) * (1.3 + s * 3.6), sin(a) * r)
            p.rotation.set(t * 9, t * 7, 0)
            p.scale.setScalar(1.1 + s)
        feed = particles(group, 26, construct(T.IcosahedronGeometry, 0.23, 0), 0xefa861, animate_70)

        def animate_71(t):
            flight = clamp(t / 0.27)
            ember.visible = flight < 1
            ember.position.set((1 - flight) * 3, (1 - flight) * 9, flight - 1)
            ember.scale.setScalar(0.5 + flight * 0.88)
            ring.position.copy(ember.position)
            ring.rotation.set(1 + t * 4, 0.35, t * 7)
            ring.visible = ember.visible
            feed(t)
        return animate_71

    def animate_72(group, _argument_1):
        _value_73 = _argument_1
        range = get(_value_73, 'range')
        color = get(_value_73, 'color')
        aperture = construct(T.Mesh, construct(T.SphereGeometry, 1, 24, 16), construct(T.MeshBasicMaterial, Record({'color': 0x0c071b, 'transparent': True, 'depthWrite': False, 'opacity': 0.97})))
        aperture.position.y = 3.7
        group.add(aperture)
        rim = luminous(group, construct(T.TorusGeometry, 1, 0.12, 8, 42), 0xff7d74)

        def animate_74(p, f, s, t):
            inwards = clamp(t / 0.64)
            burst = clamp((t - 0.68) * 3.1)
            a = f * TAU + inwards * TAU * 0.96 + burst * 3
            radius = range * ((1 - inwards) * (0.34 + s * 0.57) + 0.085 + burst * (0.35 + s * 0.47))
            p.position.set(cos(a) * radius, 0.24 + inwards * 3.35 + sin(a * 2) * s - burst * 2.3, sin(a) * radius)
            p.rotation.set(t * 10, f * TAU, a)
            p.scale.set(0.3 + s * 0.65, 0.35 + s, 2.2 + s * 2.1)
        shards = particles(group, 34, construct(T.OctahedronGeometry, 0.16, 0), color, animate_74)
        funnel = smoke(group, 0x70668e, 20, 2)

        def animate_75(p, f, s, t):
            tick = clamp((t - 0.6 - f * 0.2) * 10)
            a = f * TAU
            p.position.set(cos(a) * range * tick * 0.52, 0.35 + s * 2.1, sin(a) * range * tick * 0.52)
            p.rotation.set(s * 0.9, a, tick * 0.3)
            p.scale.setScalar(0.001 + sin(tick * PI) * 1.25)
        cleavers = particles(group, 8, construct(T.BoxGeometry, 3.7, 0.036, 0.095), 0xff696c, animate_75)

        def animate_76(t):
            eclipse = pow(max(0, sin(t * PI)), 0.67)
            aperture.scale.setScalar(0.001 + eclipse * 1.22)
            rim.position.copy(aperture.position)
            rim.rotation.set(0.56 + t * 1.2, t * 2.4, 0)
            rim.scale.setScalar(0.001 + eclipse * 1.43)
            shards(t)
            funnel(t)
            cleavers(t)
        return animate_76
    scenes = Record({
        'shield': animate_39,
        'fire': animate_42,
        'ice': animate_45,
        'gust': animate_49,
        'spark': animate_52,
        'nova': animate_56,
        'stone': animate_60,
        'snare': animate_63,
        'meteor': animate_68,
        'storm': animate_72,
    })
