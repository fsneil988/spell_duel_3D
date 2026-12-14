"""Eclipse kagune spell geometry and animation."""
from vfx_bridge import Record, array_from, coalesce, construct, cos, get, integer, invoke, loop_range, pi, remainder, sequence_map, sin
span = lambda t, a, b, c, d, *_unused: smooth(t, a, b) * (1 - smooth(t, c, d))

def sprite(group, map, color):
    item = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(map), 'color': color, 'opacity': 0, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
    group.add(item)
    return item

def duelCue(form, t):
    eclipse = form == 'eclipse'
    _value_1 = eclipseTiming if eclipse else kaguneTiming
    beats = get(_value_1, 'beats')
    end = get(_value_1, 'end')
    last = beats[-1]
    tap = max(sequence_map(beats, lambda at, *_unused: span(t, at - 0.018, at + 0.019, at + 0.026, at + 0.11)))
    finish = span(t, last - 0.038, last + 0.026, last + 0.075, last + 0.31)
    return Record({'color': 0x69c8ee if eclipse else 0x903249, 'shadow': span(t, 0.08, 0.44, last + 0.12, end - 0.05) * (0.33 if eclipse else 0.66), 'flash': max(tap * (0.23 if eclipse else 0.38), finish * 0.54), 'shake': max(tap * 0.46, finish * 1.25), 'fov': span(t, 0.16, 0.39, 0.4, 0.67) * -2.4 + finish * 5.1})

def bladeWake(group):
    material = construct(T.ShaderMaterial, Record({'uniforms': Record({'opacity': Record({'value': 0}), 'tint': Record({'value': construct(T.Color, 0x61dcff)}), 'motion': Record({'value': 0})}), 'side': T.DoubleSide, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False, 'vertexShader': 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'fragmentShader': """varying vec2 p;uniform float opacity,motion;uniform vec3 tint;
          float band(float x,float w){return exp(-abs(x)/w);}
          void main(){
            float curve=p.y+.68-p.x*p.x*.94;
            float tip=(1.-smoothstep(.80,1.,abs(p.x)));
            float line=band(curve,.052);
            float haze=band(curve+.18,.16)*.63+band(curve+.34,.083)*.23;
            float fine=pow(.5+.5*cos(p.x*81.+p.y*36.-motion*29.),9.)*haze;
            vec3 color=mix(tint,vec3(.91,1.,1.),line*.92);
            gl_FragColor=vec4(color,clamp((line+haze+fine*.22)*tip*opacity,0.,1.));
            #include <colorspace_fragment>
          }"""}))
    wake = construct(T.Mesh, construct(T.PlaneGeometry, 1, 1), material)
    group.add(wake)
    return wake

def sword(group, pale):
    root = construct(T.Group)
    group.add(root)
    spine = construct(T.MeshStandardMaterial, Record({'color': 0x367d72 if pale else 0x181b29, 'metalness': 0.63, 'roughness': 0.31, 'emissive': 0x147a62 if pale else 0x12364b, 'emissiveIntensity': 0.36}))
    trim = construct(T.MeshStandardMaterial, Record({'color': 0x8befc6 if pale else 0x7faecb, 'metalness': 0.51, 'roughness': 0.26, 'emissive': 0x237a65 if pale else 0x235877, 'emissiveIntensity': 0.37}))
    grip = construct(T.MeshStandardMaterial, Record({'color': 0x1b2030, 'roughness': 0.66}))
    parts = [[armorPlate([[-0.14, 0], [-0.18, 0.18], [-0.12, 1.73], [0, 2.15], [0.14, 1.72], [0.18, 0.18], [0.14, 0]], 0.067), spine, 0, 0, 0], [armorPlate([[0, 0.11], [0.055, 0.4], [0.039, 1.72], [0, 2.09], [-0.046, 1.62], [-0.056, 0.36]], 0.019), trim, 0, 0, 0.091], [armorPlate([[-0.31, 0.025], [-0.2, 0.133], [0, 0.07], [0.2, 0.133], [0.31, 0.025], [0.14, -0.07], [-0.14, -0.07]], 0.15), trim, 0, 0, -0.036], [construct(T.CylinderGeometry, 0.063, 0.066, 0.45, 9), grip, 0, -0.25, 0.035], [construct(T.OctahedronGeometry, 0.094), trim, 0, -0.51, 0.035]]
    for geo, mat, x, y, z in parts:
        mesh = construct(T.Mesh, geo, mat)
        mesh.position.set(x, y, z)
        root.add(mesh)
    return root

def eclipseArt(group):
    _value_2 = eclipseTiming
    beats = get(_value_2, 'beats')
    end = get(_value_2, 'end')
    swords = [sword(group, False), sword(group, True)]
    ribbons = array_from(Record({'length': 7}), lambda *_unused: bladeWake(group))
    glints = array_from(Record({'length': 21}), lambda _, i, *_unused: sprite(group, 'trace' if remainder(i, 4) else 'spark', 0x78dfff if remainder(i, 3) else 0x89ffbd))
    crossing = [bladeWake(group), bladeWake(group)]
    flare = sprite(group, 'spark', 0xb3f6ff)

    def animate_3(t):
        reach = coalesce(get(group.userData, 'duelReach'), lambda: 0)
        elapsed = beats.findLastIndex(lambda beat, *_unused: beat <= t + 0.078)
        live = span(t, 0.02, 0.2, 1.97, end - 0.24)
        for i, blade in enumerate(swords):
            side = -1 if i == 0 else 1
            drive = 0 if elapsed < 0 else sin((t - beats[elapsed]) * 19 + i * pi) * 0.5 + 0.5
            blade.visible = live > 0.01
            blade.position.set(side * (0.53 + 0.27 * drive), 1.19 + 0.4 * drive, -min(reach, reach * 0.57 + drive * reach * 0.34))
            blade.rotation.set(-0.55 - drive * 1.63, side * (0.34 + drive * 1.06), side * (0.3 + drive * 0.83))
            blade.scale.setScalar(live * (0.65 + drive * 0.26))
        for i, wake in enumerate(ribbons):
            index = elapsed - i
            age = -1 if index < 0 else t - beats[index]
            alpha = span(age, -0.086, 0.008, 0.06, 0.26)
            wake.visible = alpha > 0.009
            if not wake.visible:
                continue
            a = index * 2.39996
            wake.position.set(0.33 * sin(a), 1.42 + 0.51 * cos(a), -reach + 0.6 * sin(a * 0.7))
            wake.rotation.set(0.5 * sin(a), 0.73 * cos(a), a)
            wake.scale.set(3.0 + alpha * 0.91, 1.32 + alpha, 1)
            wake.material.uniforms.tint.value.setHex(0x52f0af if remainder(index, 2) else 0x47b8ff)
            wake.material.uniforms.opacity.value = alpha * 0.83
            wake.material.uniforms.motion.value = t
        finish = span(t, 1.86, 1.94, 2.03, 2.38)
        for i, wake in enumerate(crossing):
            wake.visible = finish > 0.01
            wake.position.set(0, 1.47, -reach)
            wake.rotation.set(0.25, 0.4, -0.72 if i == 0 else 0.81)
            wake.scale.set(5.8 + finish * 1.5, 2.14, 1)
            wake.material.uniforms.tint.value.setHex(0x79ffd0 if i else 0x9edcff)
            wake.material.uniforms.opacity.value = finish
            wake.material.uniforms.motion.value = t
        flare.position.set(0, 1.29, -reach)
        flare.scale.setScalar(2.72 + finish * 3.19)
        flare.material.opacity = finish * 0.83
        for i, shard in enumerate(glints):
            seed = remainder(i * 0.618034, 1)
            phase = remainder(seed + t * 2.8, 1)
            a = i * 2.39996
            r = 0.43 + phase * (1.1 + finish * 2.7)
            shard.position.set(cos(a) * r, 1.3 + sin(a) * r, -reach + phase * 2.9)
            shard.scale.set(0.28 + seed * 0.91, 0.08 + phase * 0.11, 1)
            shard.material.rotation = a
            shard.material.opacity = live * (1 - phase) * (0.34 + seed * 0.6)
    return animate_3

def tendril(group, index):
    positions = []
    uvs = []
    indices = []
    ribs = 44
    sides = 12
    for i in loop_range(0, integer(ribs) + 1):
        for j in loop_range(0, integer(sides) + 1):
            positions.extend((0, i / ribs, 0))
            uvs.extend((j / sides, i / ribs))
            k = i * (sides + 1) + j
            if i and j:
                indices.extend((k, k - 1, k - sides - 1, k - 1, k - sides - 2, k - sides - 1))
    geo = construct(T.BufferGeometry)
    geo.setAttribute('position', construct(T.Float32BufferAttribute, positions, 3))
    geo.setAttribute('uv', construct(T.Float32BufferAttribute, uvs, 2))
    invoke(geo.setIndex, indices)
    material = construct(T.ShaderMaterial, Record({'uniforms': Record({'age': Record({'value': 0}), 'extension': Record({'value': 0}), 'strike': Record({'value': 0}), 'reach': Record({'value': 0}), 'index': Record({'value': index})}), 'side': T.DoubleSide, 'toneMapped': False, 'vertexShader': """
          varying vec2 p;varying float facet;
          uniform float age,extension,strike,reach,index;
          vec3 path(float u){
            float side=mod(index,2.)<.5?-1.:1.;
            float lift=floor(index*.5);
            float spread=sin(u*3.14159265);
            return vec3(side*(.14+spread*(1.47+.63*lift)+u*(.85-.74*strike+lift*.37))+
              sin(age*9.-u*7.+index)*spread*.31,
              .82+spread*(1.15+lift*.94)+u*(.45-.48*strike)+sin(age*12.-u*9.)*spread*.15,
              .30+spread*(1.39-lift*.34)-u*reach*(.58+strike*.45));
          }
          void main(){
            p=uv;
            float u=uv.y*extension;
            vec3 c=path(u);
            vec3 tangent=normalize(path(u+.006)-path(u-.006));
            vec3 side=normalize(cross(tangent,vec3(0.,1.,.05)));
            vec3 rise=cross(side,tangent);
            float angle=uv.x*6.2831853;
            float rib=pow(.5+.5*cos(uv.y*106.-angle*2.),7.);
            float radius=(.14+.22*sin(uv.y*2.9))*(1.-pow(uv.y,3.9))*(1.+.34*rib);
            radius*=min(1.,extension*3.);
            vec3 normal=cos(angle)*side+sin(angle)*rise;
            facet=.35+.65*max(0.,dot(normal,normalize(vec3(.35,.82,.45))));
            gl_Position=projectionMatrix*modelViewMatrix*vec4(c+radius*normal,1.);
          }""", 'fragmentShader': """
          varying vec2 p;varying float facet;
          uniform float age,strike;
          void main(){
            float rib=p.y*107.+sin(p.x*18.)*1.42;
            float shell=pow(.5+.5*cos(rib),9.);
            float vein=pow(.5+.5*sin(rib*.55+p.x*47.+age*2.4),17.);
            vec3 base=mix(vec3(.043,.006,.026),vec3(.53,.016,.059),facet*.68);
            base+=vec3(.48,.020,.033)*(shell*.71+vein*.53);
            base+=vec3(.62,.095,.20)*vein*strike*.69;
            gl_FragColor=vec4(base,1.);
            #include <colorspace_fragment>
          }"""}))
    mesh = construct(T.Mesh, geo, material)
    mesh.frustumCulled = False
    group.add(mesh)
    return mesh

def kaguneArt(group):
    _value_4 = kaguneTiming
    beats = get(_value_4, 'beats')
    end = get(_value_4, 'end')
    coils = array_from(Record({'length': 4}), lambda _, i, *_unused: tendril(group, i))
    shadow = sprite(group, 'smoke', 0x9a294f)
    flash = sprite(group, 'spark', 0xff6285)
    grit = array_from(Record({'length': 23}), lambda _, i, *_unused: sprite(group, 'trace' if remainder(i, 5) else 'spark', 0xea2954 if remainder(i, 2) else 0xb94889))
    light = construct(T.PointLight, 0xd8224c, 0, 10)
    group.add(light)

    def animate_5(t):
        reach = coalesce(get(group.userData, 'duelReach'), lambda: 0)
        ext = span(t, 0.06, 0.43, 1.64, end - 0.12)
        hit = 0
        for at in beats:
            hit = max(hit, span(t, at - 0.018, at + 0.036, at + 0.069, at + 0.24))
        for i, coil in enumerate(coils):
            lash = span(t, beats[i] - 0.14, beats[i] + 0.025, beats[i] + 0.075, beats[i] + 0.28)
            final = span(t, 1.41, 1.54, 1.59, 1.83)
            coil.visible = ext > 0.014
            u = coil.material.uniforms
            u.age.value = t
            u.extension.value = ext * (0.82 + 0.18 * max(lash, final))
            u.strike.value = max(lash, final)
            u.reach.value = reach
        shadow.position.set(0, 1.24, -reach * 0.17)
        shadow.scale.set(4.3, 3.4, 1)
        shadow.material.opacity = ext * 0.38
        flash.position.set(0, 1.13, -reach)
        flash.scale.setScalar(1.67 + hit * 2.78)
        flash.material.opacity = hit * 0.77
        light.position.set(0, 1.7, -reach * 0.56)
        light.intensity = ext * 18 + hit * 28
        for i, chip in enumerate(grit):
            seed = remainder(i * 0.618034, 1)
            phase = remainder(seed + t * 2.1, 1)
            a = i * 2.39996
            r = 0.54 + phase * (1.7 + seed * 0.72)
            chip.position.set(cos(a) * r, 0.8 + sin(a) * r * 0.54 + phase, -reach + phase * 2.65)
            chip.scale.set(0.22 + phase * 0.47, 0.1 + phase * 0.12, 1)
            chip.material.rotation = a
            chip.material.opacity = hit * (1 - phase) * (0.49 + seed * 0.49)
    return animate_5

def configure(dependencies):
    global eclipseTiming, kaguneTiming, T, armorPlate, vfxTexture, smooth, tau
    eclipseTiming = dependencies.eclipseTiming
    kaguneTiming = dependencies.kaguneTiming
    T = dependencies.T
    armorPlate = dependencies.armorPlate
    vfxTexture = dependencies.vfxTexture
    smooth = T.MathUtils.smoothstep
    tau = pi * 2
