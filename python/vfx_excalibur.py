"""Excalibur spell geometry and animation."""
from vfx_bridge import Record, array_from, construct, cos, get, pi, remainder, sin
window = lambda t, a, b, c, d, *_unused: smooth(t, a, b) * (1 - smooth(t, c, d))

def excaliburPose(t):
    return Record({'lift': smooth(t, 0.03, 0.69), 'swing': smooth(t, excalibur.launch - 0.035, excalibur.launch + 0.17)})

def excaliburCue(t):
    _value_1 = excalibur
    launch = get(_value_1, 'launch')
    end = get(_value_1, 'end')
    return Record({'color': 0xffd26b, 'shadow': window(t, 0.05, 0.68, 1.48, end) * 0.51, 'flash': window(t, launch - 0.03, launch + 0.03, launch + 0.064, launch + 0.25) * 0.67, 'shake': window(t, launch - 0.02, launch + 0.055, 1.23, 1.96) * 1.09, 'fov': window(t, launch - 0.06, launch + 0.13, 1.44, end) * 4.2})

def makeSword(parent):
    blade = construct(T.Shape).moveTo(-0.13, 0).lineTo(-0.24, 0.22).lineTo(-0.18, 2.04).lineTo(0, 2.43).lineTo(0.18, 2.04).lineTo(0.24, 0.22).lineTo(0.13, 0).closePath()
    sword = construct(T.Mesh, construct(T.ExtrudeGeometry, blade, Record({'depth': 0.055, 'bevelEnabled': True, 'bevelThickness': 0.027, 'bevelSize': 0.025, 'bevelSegments': 2})), construct(T.MeshStandardMaterial, Record({'color': 0xffedb1, 'emissive': 0xffc453, 'emissiveIntensity': 0.65, 'metalness': 0.4, 'roughness': 0.25})))
    parent.add(sword)
    bronze = construct(T.MeshStandardMaterial, Record({'color': 0xcd8c2c, 'emissive': 0xffac27, 'emissiveIntensity': 0.25}))
    gold = construct(T.Mesh, construct(T.TorusGeometry, 0.31, 0.054, 8, 28, pi * 1.55), bronze)
    gold.rotation.z = -pi * 0.27
    gold.scale.y = 0.45
    handle = construct(T.Mesh, construct(T.CylinderGeometry, 0.059, 0.072, 0.43, 10), construct(T.MeshStandardMaterial, Record({'color': 0x1d263b, 'roughness': 0.69})))
    handle.position.y = -0.24
    sword.add(gold, handle)
    return sword

def flare(parent, texture, tint):
    sprite = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(texture), 'color': tint, 'opacity': 0, 'blending': T.AdditiveBlending, 'transparent': True, 'depthWrite': False, 'toneMapped': False})))
    parent.add(sprite)
    return sprite

def lightCurrent(parent):
    material = construct(T.ShaderMaterial, Record({'uniforms': Record({'age': Record({'value': 0}), 'opacity': Record({'value': 0}), 'ground': Record({'value': 0})}), 'side': T.DoubleSide, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'blending': T.AdditiveBlending, 'vertexShader': """varying vec2 p;
          void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
        """, 'fragmentShader': """varying vec2 p;uniform float age,opacity,ground;
          float band(float a,float width){return exp(-abs(a)/width);}
          void main(){
            float x=p.x,y=p.y*2.-1.;
            float roll=x*40.+age*47.;
            float wave=sin(roll)*.095+sin(roll*2.17)*.043;
            float tip=smoothstep(0.,.10,x)*(1.-smoothstep(.94,1.,x));
            float spread=mix(.56,1.05,smoothstep(.12,.95,x));
            float r=abs(y-wave)/spread;
            float spine=band(r,.155), flame=band(r,.43);
            float threads=pow(.5+.5*sin(y*34.+sin(roll*.5)*3.+roll),10.);
            float wakes=band(abs(y+wave*.5)-.59,.065)*(.53+.47*sin(roll*.5));
            vec3 gold=mix(vec3(1.,.28,.012),vec3(1.,.92,.59),clamp(spine*1.42+flame*.38,0.,1.));
            vec3 color=mix(gold,vec3(1.,.99,.90),spine*.83);
            float energy=mix(spine+flame*.58,wakes*.88+flame*.46,ground);
            float alpha=(energy+threads*flame*.40)*tip*(1.-smoothstep(.76,1.,abs(y)))*opacity;
            gl_FragColor=vec4(color,clamp(alpha,0.,1.));
            #include <colorspace_fragment>
          }
        """}))
    sheet = construct(T.Mesh, construct(T.PlaneGeometry, 1, 1), material)
    sheet.rotation.y = pi / 2
    parent.add(sheet)
    return sheet

def excaliburArt(group, width):
    _value_2 = excalibur
    launch = get(_value_2, 'launch')
    travel = get(_value_2, 'travel')
    end = get(_value_2, 'end')
    length = get(_value_2, 'length')
    sword = makeSword(group)
    chime = flare(group, 'flash', 0xffd26d)
    crest = flare(group, 'flash', 0xffdf8d)
    sheets = array_from(Record({'length': 3}), lambda *_unused: lightCurrent(group))
    sheets[1].rotation.order = 'YXZ'
    sheets[1].rotation.x = pi / 2
    sheets[1].material.uniforms.ground.value = 1
    sheets[2].rotation.order = 'YXZ'
    sheets[2].rotation.x = -0.52
    motes = array_from(Record({'length': 44}), lambda _, i, *_unused: flare(group, 'spark' if remainder(i, 4) else 'trace', 0xffa529 if remainder(i, 3) else 0xfff0ae))
    goldLight = construct(T.PointLight, 0xffc857, 0, 12)
    group.add(goldLight)

    def animate_3(t):
        gather = window(t, 0, 0.78, launch, 1.34)
        _value_4 = excaliburPose(t)
        lift = get(_value_4, 'lift')
        swing = get(_value_4, 'swing')
        front = T.MathUtils.clamp((t - launch) / travel, 0, 1)
        flow = window(t, launch, launch + 0.08, 1.43, end)
        sword.visible = t < 1.45
        sword.position.set(0.31 * (1 - lift), 0.15 + 0.64 * lift - 0.83 * swing, -0.32 + 0.34 * lift - 0.73 * swing)
        angle = T.MathUtils.lerp(-0.3, 1.29, lift)
        sword.rotation.set(T.MathUtils.lerp(angle, -1.62, swing), 0.04, -0.36 * (1 - lift) + 0.14 * swing)
        sword.scale.setScalar(0.61 + 0.42 * gather)
        sword.material.emissiveIntensity = 0.39 + gather * 1.45
        chime.position.set(0, 1.82, 0).applyQuaternion(sword.quaternion).multiplyScalar(sword.scale.x).add(sword.position)
        chime.scale.setScalar(0.18 + gather * 4.2)
        chime.material.opacity = gather * 0.45
        crest.position.set(0, 0.44, -front * length)
        crest.scale.set(2.25 + flow * 4.5, 1.04 + flow * 1.9, 1)
        crest.material.opacity = flow * (1 - smooth(t, 1.42, 1.8)) * 0.78
        goldLight.position.copy(chime.position if t < launch else crest.position)
        goldLight.intensity = gather * 15 + flow * 27
        for i, sheet in enumerate(sheets):
            distance = max(0.05, front * length)
            sheet.position.set(0, -1.1 if i == 1 else 0.48 if i == 2 else 0.17, -distance * 0.5)
            sheet.scale.set(distance, width * (3.1 if i == 1 else 1.75 if i == 2 else 1.51), 1)
            sheet.visible = flow > 0.005
            sheet.material.uniforms.age.value = t
            sheet.material.uniforms.opacity.value = flow * [1, 0.65, 0.56][i]
        for i, mote in enumerate(motes):
            seed = remainder(i * 0.61803398875, 1)
            a = i * 2.39996 + t * 0.49
            phase = remainder(seed + t * (0.39 + seed * 0.38), 1)
            radius = (1 - phase) * (3.8 - gather * 1.27)
            wake = (1 - phase) * front * length if front > 0 else 0
            mote.position.set(cos(a) * radius * (0.65 if front > 0 else 1), -0.86 + phase * 3.6, -wake + sin(a) * radius * 0.45)
            mote.material.opacity = (0.3 + 0.62 * seed) * sin(phase * pi) * max(gather, flow * 0.91)
            mote.material.rotation = a
            mote.scale.set(0.12 + seed * 0.28, 0.14 + seed * (0.71 if front > 0 else 0.37), 1)
    return animate_3

def configure(dependencies):
    global excalibur, T, vfxTexture, smooth
    excalibur = dependencies.excalibur
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    smooth = T.MathUtils.smoothstep
