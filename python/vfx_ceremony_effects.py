"""Ceremony effects spell geometry and animation."""
from vfx_bridge import Record, array_from, call_optional, coalesce, construct, get, pi, remainder
from presentation import ceremony_cue, rift_pose, sun_pose, seal_pose, ceremony_impact
vertexShader = """
  varying vec3 p;
  varying vec3 n;
  varying vec2 uv0;
  void main(){
    p=position;
    n=normalize(normalMatrix*normal);
    uv0=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""
fragmentShader = """
  varying vec3 p;
  varying vec3 n;
  varying vec2 uv0;
  uniform vec3 tint;
  uniform float mode,clock,opacity;
  float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
  float noise(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(
      mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float turbulence(vec3 v){
    float a=0.,weight=.54;
    for(int i=0;i<5;i++){a+=noise(v)*weight;v=v*2.15+2.6;weight*=.52;}
    return a;
  }
  void main(){
    vec2 q=uv0*2.-1.;
    float a=atan(q.y,q.x+.00001),r=length(q);
    float f=turbulence(vec3(q*5.,clock*.61));
    vec3 color=tint;
    float alpha=0.;
    if(mode<.5){
      vec3 surface=normalize(p);
      vec3 warp=vec3(noise(surface*2.9+clock*.17),noise(surface*4.-clock*.22),noise(surface*3.2+clock*.3));
      float magma=turbulence(surface*5.4+warp*1.6+vec3(clock*.25,-clock*.34,0));
      float granules=noise(surface*52.+vec3(0,clock,0));
      float heat=clamp((magma-.26)*1.87+granules*.19,0.,1.);
      float rim=pow(1.-abs(n.z),2.3);
      color=mix(vec3(.29,.019,.005),tint,smoothstep(.05,.54,heat));
      color=mix(color,vec3(1.,.96,.81),smoothstep(.52,.98,heat)*.90+rim*.08);
      alpha=1.;
    }else if(mode<1.5){
      float gap=.36+.035*sin(a*6.+clock*2.)+f*.065;
      float flow=pow(.5+.5*cos(a*4.-r*16.+clock*5.+f*7.),4.);
      float band=exp(-abs(r-gap)*40.);
      float feather=(1.-smoothstep(.47,.99,r))*smoothstep(.25,.54,r);
      float strands=(.20+.80*flow)*feather*(.45+.55*f);
      color=mix(vec3(.20,.018,.37),mix(tint,vec3(1.,.68,.72),band*.7),band*.68+flow*.36);
      alpha=band*.86+strands*.83;
    }else if(mode<2.5){
      float arc=.63+.026*sin(a*7.+clock*2.1)+.032*(f-.5);
      float line=exp(-abs(r-arc)*63.)+.64*exp(-abs(r-arc*.83)*54.);
      float cog=pow(.5+.5*cos(a*32.+clock*.59),16.);
      vec2 grid=abs(fract(vec2(a*7.64,r*23.+clock*.11))-.5);
      float marks=(1.-smoothstep(.05,.115,grid.x))*smoothstep(.14,.19,grid.y)*(1.-smoothstep(.28,.34,grid.y));
      float script=(.40*cog+.88*marks)*exp(-abs(r-.738)*72.);
      alpha=(line+script)*.88;
      color=mix(tint,vec3(1.,.92,.69),min(1.,line*.75+script*.48));
    }else if(mode<3.5){
      float tongue=pow(.5+.5*sin(a*11.+f*9.+clock*3.),5.);
      float rip=r+f*.105-tongue*.095;
      float corona=exp(-abs(rip-.43)*16.)*smoothstep(.18,.39,r);
      float rays=tongue*(1.-smoothstep(.49,1.,r))*smoothstep(.36,.57,r);
      color=mix(tint,vec3(1.,.92,.71),clamp(corona*.88,0.,1.));
      alpha=corona*.61+rays*.65;
    }else{
      float spokes=pow(.5+.5*cos(a*21.+r*18.+f*8.),16.);
      float wave=exp(-abs(r-.64+f*.15)*17.);
      color=mix(tint,vec3(1.,.94,.82),wave*.68);
      alpha=wave*.71+spokes*(1.-smoothstep(.43,.89,r))*.62;
    }
    float edge=mode<.5?1.:1.-smoothstep(.84,1.,max(abs(q.x),abs(q.y)));
    gl_FragColor=vec4(color,clamp(alpha*opacity*edge,0.,1.));
    #include <colorspace_fragment>
  }
"""

def shader(group, geometry, mode, color):
    solid = mode == 0
    material = construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'side': T.DoubleSide, 'uniforms': Record({'tint': Record({'value': construct(T.Color, color)}), 'mode': Record({'value': mode}), 'clock': Record({'value': 0}), 'opacity': Record({'value': 0})}), 'transparent': not solid, 'depthWrite': solid, 'blending': T.NormalBlending if solid else T.AdditiveBlending, 'toneMapped': False}))
    object = construct(T.Mesh, geometry, material)
    group.add(object)
    return object

def setAge(object, time, alpha):
    object.material.uniforms.clock.value = time
    object.material.uniforms.opacity.value = alpha
    object.visible = alpha > 0.004

def glow(group, map, color):
    sprite = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(map), 'color': color, 'opacity': 0, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
    group.add(sprite)
    return sprite

def level(group, size, kind, color):
    ring = shader(group, construct(T.PlaneGeometry, 2, 2), kind, color)
    ring.rotation.x = -pi / 2
    ring.scale.setScalar(size)
    return ring

def rockSwarm(group, color, count):
    material = construct(T.MeshStandardMaterial, Record({'color': 0x433441, 'emissive': color, 'emissiveIntensity': 0.27, 'metalness': 0.26, 'roughness': 0.81, 'flatShading': True}))
    rocks = construct(T.InstancedMesh, construct(T.DodecahedronGeometry, 0.34, 0), material, count)
    rocks.instanceMatrix.setUsage(T.DynamicDrawUsage)
    rocks.frustumCulled = False
    group.add(rocks)
    part = construct(T.Object3D)

    def animate_1(frames):
        rocks.visible = len(frames) > 0
        if not rocks.visible:
            return
        for _entry in enumerate(frames):
            _value_2 = _entry
            i = get(_value_2, 0)
            position, rotation, scale = get(_value_2, 1)
            part.position.set(*position)
            part.rotation.set(*rotation)
            part.scale.setScalar(scale)
            part.updateMatrix()
            rocks.setMatrixAt(i, part.matrix)
        rocks.instanceMatrix.needsUpdate = True
    return animate_1

def ceremonyCue(form, t):
    color, shadow, flash, shake, fov = ceremony_cue(form, t)
    return Record({'color': color, 'shadow': shadow, 'flash': flash, 'shake': shake, 'fov': fov})

def createCeremony(group, spell, duration, source):
    _value_3 = spell
    form = get(_value_3, 'form')
    range = get(_value_3, 'range')
    radius = min(range, 6.7)
    color = 0xe04e80 if form == 'rift' else 0xff8839
    target = construct(T.Vector3)
    begin = coalesce(call_optional(get(source, 'clone')).sub(group.position), lambda: construct(T.Vector3, 0, 1.2, 6))
    flash = glow(group, 'flash', color)
    columns = [] if form == 'rift' else array_from(Record({'length': 5}), lambda _, i, *_unused: glow(group, 'flame', 0xff5e26 if remainder(i, 2) else 0xffc865))
    dust = array_from(Record({'length': 6}), lambda _, i, *_unused: glow(group, 'smoke' if remainder(i, 2) else 'twirl', color))
    ring = level(group, radius, 1 if form == 'rift' else 4, color)
    ring.position.y = 0.035
    rockCount = 65 if form == 'rift' else 33
    debris = rockSwarm(group, color, rockCount)
    drawMain = None
    if form == 'rift':
        portal = shader(group, construct(T.PlaneGeometry, 2, 2), 1, color)
        core = construct(T.Mesh, construct(T.SphereGeometry, 1, 32, 20), construct(T.MeshBasicMaterial, Record({'color': 0x090514, 'toneMapped': False})))
        group.add(core)
        filaments = array_from(Record({'length': 3}), lambda *_unused: level(group, 1, 1, color))

        def animate_4(t):
            open, radiusNow, height, yaw = rift_pose(t, radius, begin.x, begin.z)
            portal.position.set(0, height, -0.35)
            portal.scale.set(radiusNow * 1.69, radiusNow * 1.47, 1)
            portal.rotation.set(0.19, yaw, t * 0.16)
            core.position.copy(portal.position)
            core.scale.set(radiusNow * 0.62, radiusNow * 0.54, radiusNow * 0.42)
            core.visible = open > 0.025
            setAge(portal, t, open * 0.99)
            for i, ribbon in enumerate(filaments):
                ribbon.position.y = portal.position.y + (i - 1) * radiusNow * 0.19
                ribbon.rotation.set(-pi / 2 + i * 0.1, t * 0.1, t * (-1 if remainder(i, 2) else 1))
                ribbon.scale.setScalar(radiusNow * (1.12 + i * 0.38))
                setAge(ribbon, t, open * (0.62 - i * 0.12))
            target.copy(portal.position)
        drawMain = animate_4
    elif form == 'sun':
        star = shader(group, construct(T.SphereGeometry, 1, 54, 33), 0, 0xff9e34)
        halos = array_from(Record({'length': 3}), lambda _, i, *_unused: shader(group, construct(T.PlaneGeometry, 2, 2), 3, 0xff5e2b if i == 2 else 0xffa735))
        flying = glow(group, 'flame', 0xff913b)

        def animate_5(t):
            position, size, flight, starLight, haloLight, fireLight = sun_pose(t, radius, begin.x, begin.y, begin.z)
            target.set(*position)
            star.position.copy(target)
            star.scale.setScalar(max(0.01, size))
            star.rotation.y = t * 0.39
            setAge(star, t, starLight)
            for i, halo in enumerate(halos):
                halo.position.copy(target)
                halo.scale.setScalar(size * (2.23 + i * 0.41))
                halo.rotation.set(i * 0.48, i * 1.08, t * (1 if remainder(i, 2) else -1))
                setAge(halo, t, haloLight * (0.82 - i * 0.16))
            flying.position.copy(target)
            flying.position.y += flight * 1.0
            flying.scale.set(size * 2.6, size * 5.2, 1)
            flying.material.rotation = -0.2
            flying.material.opacity = fireLight
        drawMain = animate_5
    else:

        def animate_6(_, i):
            item = level(group, radius * (1.03 - i * 0.105), 2, 0xffcf71 if i == 1 else color)
            item.position.y = 0.22 + i * 1.2
            item.rotation.x += 0.16 + i * 0.055
            return item
        seals = array_from(Record({'length': 3}), animate_6)
        shaft = shader(group, construct(T.CylinderGeometry, 0.13, 0.63, 4.3, 18, 1, True), 3, color)
        shaft.position.y = 2.2

        def animate_7(t):
            target.set(0, 1.12, 0)
            frames, shaftLight = seal_pose(t, radius)
            for _entry in enumerate(frames):
                _value_8 = _entry
                i = get(_value_8, 0)
                height, rotation, scale, light = get(_value_8, 1)
                item = seals[i]
                item.rotation.z = rotation
                item.position.y = height
                item.scale.setScalar(scale)
                setAge(item, t, light)
            setAge(shaft, t, shaftLight)
        drawMain = animate_7

    def animate_9(progress):
        t = progress * duration
        drawMain(t)
        _value_10 = ceremony_impact(form, t, radius, target.y, len(columns), len(dust), rockCount)
        plumes = get(_value_10, 0)
        clouds = get(_value_10, 1)
        rocks = get(_value_10, 2)
        flashScale, flashLight = get(_value_10, 3)
        ringScale, ringLight = get(_value_10, 4)
        for _entry in enumerate(plumes):
            _value_11 = _entry
            i = get(_value_11, 0)
            position, scale, rotation, opacity = get(_value_11, 1)
            flame = columns[i]
            flame.position.set(*position)
            flame.scale.set(*scale)
            flame.material.rotation = rotation
            flame.material.opacity = opacity
        flash.position.set(0, 1.01, 0)
        flash.scale.setScalar(flashScale)
        flash.material.opacity = flashLight
        ring.scale.setScalar(ringScale)
        setAge(ring, t, ringLight)
        for _entry in enumerate(clouds):
            _value_12 = _entry
            i = get(_value_12, 0)
            position, scale, rotation, opacity = get(_value_12, 1)
            cloud = dust[i]
            cloud.position.set(*position)
            cloud.scale.setScalar(scale)
            cloud.material.rotation = rotation
            cloud.material.opacity = opacity
        debris(rocks)
    return animate_9

def configure(dependencies):
    global T, vfxTexture
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
