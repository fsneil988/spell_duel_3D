"""Void cast spell geometry and animation."""
from vfx_bridge import Record, array_from, call_optional, coalesce, construct, cos, exp, get, pi, remainder, sequence_map, sign, sin
beat = lambda t, a, b, c, d, *_unused: ease(t, a, b) * (1 - ease(t, c, d))
vertexShader = """
  varying vec3 surface;
  varying vec3 normalView;
  varying vec2 pixel;
  void main(){
    surface=position;
    normalView=normalize(normalMatrix*normal);
    pixel=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""
fragmentShader = """
  varying vec3 surface,normalView;
  varying vec2 pixel;
  uniform vec3 tint;
  uniform float age,power,part;
  float hash(vec3 v){return fract(sin(dot(v,vec3(127.1,311.7,74.7)))*43758.5453);}
  float noise(vec3 v){
    vec3 i=floor(v),f=fract(v);
    f=f*f*(3.-2.*f);
    float xy0=mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y);
    float xy1=mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y);
    return mix(xy0,xy1,f.z);
  }
  float textureCloud(vec3 p){
    float sum=0.,amp=.53;
    for(int i=0;i<5;i++){sum+=amp*noise(p);p=p*2.06+vec3(4.7,2.1,-3.4);amp*=.51;}
    return sum;
  }
  void main(){
    float r=length(pixel),a=atan(pixel.y,pixel.x+.00001);
    vec3 p=normalize(surface+.00001);
    float turbulence=textureCloud(p*5.8+vec3(age*.7,-age*.6,age*.2));
    float rim=pow(1.-abs(normalView.z),2.3);
    float turn=sin(p.z*17.+p.x*3.1+age*7.0+turbulence*6.5);
    float rollers=pow(.5+.5*turn,3.4);
    float knots=pow(smoothstep(.52,.78,textureCloud(p*13.+age*.73)),2.);
    float edge=1.-smoothstep(.83,1.,max(abs(pixel.x),abs(pixel.y)));
    vec3 rgb=tint;
    float opacity=0.;
    if(part<.5){
      float heat=clamp(turbulence*.65+rollers*.43+knots*.31+rim*.71,0.,1.);
      rgb=mix(tint*.063,tint,heat);
      rgb=mix(rgb,vec3(.94,.94,1.),smoothstep(.83,1.,heat)*.89);
      opacity=power;
    }else if(part<1.5){
      float cloud=textureCloud(vec3(pixel*7.,age*.95));
      float swirl=pow(.5+.5*cos(a*6.-r*15.+age*9.+cloud*6.),5.);
      float ring=exp(-abs(r-.63+(cloud-.5)*.27)*22.);
      opacity=(ring*.59+swirl*smoothstep(.22,.52,r)*(1.-smoothstep(.63,.99,r))*.64)*power*edge;
      rgb=mix(tint,vec3(1.,.91,1.),ring*.61+swirl*.19);
    }else{
      float cloud=textureCloud(vec3(pixel*11.,age*1.7));
      float front=exp(-abs(r-.73+(cloud-.5)*.24)*27.);
      float splinters=pow(.5+.5*sin(a*27.+r*30.+cloud*7.),18.);
      rgb=mix(tint,vec3(1.,.90,1.),front*.81);
      opacity=(front*.83+splinters*(1.-smoothstep(.31,.96,r))*.67)*power*edge;
    }
    gl_FragColor=vec4(rgb,clamp(opacity,0.,1.));
    #include <colorspace_fragment>
  }
"""

def energy(parent, geometry, color, part, solid=False):
    material = construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'side': T.DoubleSide, 'transparent': not solid, 'depthWrite': solid, 'toneMapped': False, 'blending': T.NormalBlending if solid else T.AdditiveBlending, 'uniforms': Record({'tint': Record({'value': construct(T.Color, color)}), 'age': Record({'value': 0}), 'power': Record({'value': 0}), 'part': Record({'value': part})})}))
    mesh = construct(T.Mesh, geometry, material)
    parent.add(mesh)
    return mesh

def glow(parent, map, color):
    item = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(map), 'color': color, 'opacity': 0, 'blending': T.AdditiveBlending, 'transparent': True, 'depthWrite': False, 'toneMapped': False})))
    parent.add(item)
    return item

def draw(item, t, alpha):
    item.visible = alpha > 0.01
    item.material.uniforms.age.value = t
    item.material.uniforms.power.value = alpha

def voidCue(t):
    launch = voidTiming.launch
    land = voidTiming.land
    return Record({'color': 0xb258ff, 'shadow': beat(t, 0.09, 0.57, land + 0.03, 2.95) * 0.68, 'flash': beat(t, launch - 0.045, launch + 0.025, launch + 0.047, launch + 0.24) * 0.77 + beat(t, land - 0.04, land + 0.025, land + 0.061, land + 0.26) * 0.86, 'shake': beat(t, 0.94, 1.17, land + 0.12, 2.74) * 1.24, 'fov': beat(t, 0.45, 0.88, land + 0.19, 2.85) * 5.1})

def voidCastArt(group, source):
    ball = construct(T.SphereGeometry, 1, 48, 30)
    disc = construct(T.PlaneGeometry, 2, 2)
    chargeGroup = construct(T.Group)
    group.add(chargeGroup)
    start = coalesce(call_optional(get(source, 'clone')).sub(group.position), lambda: construct(T.Vector3, 0, 1.4, 7))
    end = construct(T.Vector3, 0, 0.73, 0)
    direction = construct(T.Vector3, -start.x, 0, -start.z).normalize()
    if direction.lengthSq() < 0.005:
        direction.set(0, 0, -1)
    side = construct(T.Vector3, -direction.z, 0, direction.x)
    merge = start.clone().addScaledVector(direction, min(2.7, start.length() * 0.38))
    merge.y = max(1.28, start.y + 0.67)
    powers = [0xff3f62, 0x389aff]

    def animate_1(color):
        node = construct(T.Group)
        chargeGroup.add(node)
        orb = energy(node, ball, color, 0, True)
        rings = array_from(Record({'length': 3}), lambda _, i, *_unused: energy(node, disc, color if i else 0xf0e8ff, 1))
        bloom = glow(node, 'flash', color)
        return Record({'node': node, 'orb': orb, 'rings': rings, 'bloom': bloom})
    pair = sequence_map(powers, animate_1)
    core = construct(T.Group)
    group.add(core)
    violet = energy(core, ball, 0xb54dff, 0, True)
    corona = array_from(Record({'length': 4}), lambda _, i, *_unused: energy(core, disc, 0x5d5cff if i == 2 else 0xe281ff, 1))
    flash = glow(core, 'flash', 0xdb99ff)

    def animate_2(_, arc):

        def animate_3(_, i):
            p = i / 11
            a = p * 4.8 + arc * 2.42
            radius = 0.76 + 0.36 * sin(p * pi)
            return construct(T.Vector3, cos(a) * radius + remainder(i, 2) * 0.21, p * 2.14 - 1.04, sin(a) * radius)
        points = array_from(Record({'length': 12}), animate_3)
        material = construct(T.MeshBasicMaterial, Record({'color': 0xe6a3ff if remainder(arc, 2) else 0xffecff, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'blending': T.AdditiveBlending}))
        wire = construct(T.Mesh, construct(T.TubeGeometry, construct(T.CatmullRomCurve3, points), 23, 0.023 + remainder(arc, 3) * 0.012, 5, False), material)
        core.add(wire)
        return wire
    arcs = array_from(Record({'length': 7}), animate_2)
    wakes = array_from(Record({'length': 12}), lambda _, i, *_unused: glow(group, 'twirl' if remainder(i, 3) else 'trace', 0x9e69ff if remainder(i, 2) else 0xe477fa))
    shell = energy(group, disc, 0xd379ff, 2)
    shell.rotation.x = -pi / 2
    shell.position.y = 0.09
    contact = glow(group, 'flash', 0xd7abff)
    kicked = array_from(Record({'length': 10}), lambda _, i, *_unused: glow(group, 'smoke' if remainder(i, 3) else 'spark', 0x974aee if remainder(i, 2) else 0xcf83ff))
    streak = construct(T.Vector3)

    def animate_4(t):
        forming = ease(t, 0.06, 0.56)
        fusion = ease(t, 0.54, 1.02)
        for _entry in enumerate(pair):
            _value_5 = _entry
            i = get(_value_5, 0)
            _value_6 = get(_value_5, 1)
            node = get(_value_6, 'node')
            orb = get(_value_6, 'orb')
            rings = get(_value_6, 'rings')
            bloom = get(_value_6, 'bloom')
            sign = 1 if i else -1
            node.position.copy(merge).addScaledVector(side, sign * (1 - fusion) * 2.83)
            node.position.y += sin(t * 9 + i) * 0.16 * (1 - fusion)
            size = (0.54 + forming * 0.76) * (1 - fusion * 0.59)
            orb.scale.setScalar(size)
            draw(orb, t, forming * (1 - ease(t, 0.86, 1.02)))
            orb.rotation.set(t * 0.45, t * 0.58 * (1 if i else -1), t * 0.22)
            for j, ring in enumerate(rings):
                ring.rotation.set(j * 0.81 + j * t * 0.28, sign * j * 0.59, t * 3.1 * sign)
                ring.scale.setScalar(size * (1.3 + j * 0.27))
                draw(ring, t, beat(t, 0.04, 0.22, 0.89, 1.1) * (0.84 - j * 0.17))
            bloom.scale.setScalar(size * 2.9)
            bloom.material.opacity = beat(t, 0.12, 0.32, 0.89, 1.02) * 0.64
        flight = T.MathUtils.clamp((t - voidTiming.launch) / (voidTiming.land - voidTiming.launch), 0, 1)
        core.position.copy(merge).lerp(end, flight)
        core.position.y += sin(flight * pi) * 0.76
        energized = beat(t, 0.69, 1.01, voidTiming.land, voidTiming.land + 0.17)
        size = 0.58 + energized * (1.3 + flight * 0.66)
        core.scale.setScalar(size)
        violet.rotation.set(t * 0.55, t * 1.4, t * 0.27)
        draw(violet, t, energized)
        for i, ring in enumerate(corona):
            ring.rotation.set(i * 0.83 + t * 0.48, i * 0.93 - t * 0.34, t * (2.4 + i * 0.31))
            ring.scale.setScalar(1.32 + i * 0.23)
            draw(ring, t, energized * (0.95 - i * 0.11))
        for i, arc in enumerate(arcs):
            arc.rotation.set(t * 3.4 + i * 0.77, i * 1.6 + t * 5.4, i * 0.67 + t * 2)
            arc.material.opacity = energized * (0.28 + 0.72 * sin(t * 17 + i * 0.71) ** 2)
        flash.scale.setScalar(2.0 + 0.36 * sin(t * 14))
        flash.material.opacity = energized * 0.94
        for i, wake in enumerate(wakes):
            lag = i * 0.043
            age = max(0, flight - lag)
            streak.copy(merge).lerp(end, age)
            streak.y += 0.59 + sin(i * 0.89 + t * 7) * 0.5
            streak.addScaledVector(side, sin(i * 2.4 + t * 8) * (0.18 + i * 0.12))
            wake.position.copy(streak)
            wake.scale.set(1.9 + i * 0.11, 1.3 + i * 0.17, 1)
            wake.material.rotation = t * 4 + i * 0.7
            wake.material.opacity = beat(t, voidTiming.launch + 0.019 * i, voidTiming.launch + 0.08 + 0.019 * i, voidTiming.land + 0.013 * i, 2.48 + 0.022 * i) * (0.77 - i * 0.039)
        elapsed = max(0, t - voidTiming.land)
        release = beat(t, voidTiming.land - 0.026, voidTiming.land + 0.045, 2.08, voidTiming.end)
        shell.scale.setScalar(0.2 + elapsed * 11.5)
        draw(shell, t, release * 0.91)
        contact.position.y = 0.77 + elapsed * 0.38
        contact.scale.setScalar(2.1 + elapsed * 10.7)
        contact.material.opacity = release * exp(-elapsed * 4.3)
        for i, particle in enumerate(kicked):
            a = i * 2.399963
            r = elapsed * (2.8 + remainder(i, 3) * 1.88)
            particle.position.set(cos(a) * r, 0.32 + elapsed * (0.9 + remainder(i, 4) * 0.49), sin(a) * r)
            particle.scale.setScalar(1.9 + elapsed * 3.7)
            particle.material.rotation = a + t * 0.37
            particle.material.opacity = release * (0.47 if remainder(i, 3) else 0.72)
    return animate_4

def configure(dependencies):
    global voidTiming, T, vfxTexture, ease
    voidTiming = dependencies.voidTiming
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    ease = T.MathUtils.smoothstep
