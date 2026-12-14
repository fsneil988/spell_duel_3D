"""Infinite domain spell geometry and animation."""
from vfx_bridge import MISSING, Record, array_from, coalesce, construct, cos, get, hypot, js_type, matchMedia, pi, remainder, sequence_reduce, sin
envelope = lambda t, a, b, c, d, *_unused: ease(t, a, b) * (1 - ease(t, c, d))
vertexShader = """
  varying vec3 vLocal;
  varying vec2 vUv;
  varying vec3 vNormal;
  void main(){
    vLocal=position;
    vUv=uv;
    vNormal=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""
fragmentShader = """
  varying vec3 vLocal,vNormal;
  varying vec2 vUv;
  uniform float power,clock,spread,shape;
  uniform vec3 palette;
  float h(vec2 p){return fract(sin(dot(p,vec2(124.1,311.7)))*43758.5453);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
  }
  float band(float x,float width){return exp(-abs(x)/width);}
  void main(){
    vec3 ray=normalize(vLocal+vec3(.00001,0.,0.));
    vec2 q=vUv*2.-1.;
    float r=length(q),a=atan(q.y,q.x+.00001);
    float grain=noise(q*24.+vec2(-clock,clock*.47));
    vec3 color=vec3(.13,.022,.35);
    float alpha=power;
    if(shape<.5){
      vec3 eye=normalize(vec3(.29,.14,-.94));
      vec3 tangent=normalize(cross(vec3(0.,1.,0.),eye));
      vec3 vertical=normalize(cross(eye,tangent));
      vec2 p=vec2(dot(ray,tangent),dot(ray,vertical));
      float forwardness=dot(ray,eye);
      float d=acos(clamp(forwardness,-1.,1.));
      float arg=atan(p.y,p.x+.00001);
      float angle=(arg/6.2831853+.5)*148.;
      float id=floor(angle);
      float seed=h(vec2(id,17.));
      float trace=band(fract(angle)-.50,.076+seed*.081);
      float wide=band(fract(angle)-.50,.29)*.31;
      float speed=fract(d*(1.95+seed*1.95)-clock*(.60+seed*.82)+seed*5.);
      float streak=smoothstep(.20,.76,speed);
      float threads=(trace+wide)*(.29+.71*streak)*(.30+.7*seed);
      float vanish=smoothstep(.11,.31,d);
      float cloud=noise(vec2(arg*3.,d*7.-clock*.27))*.67+noise(vec2(arg*10.,d*18.))* .33;
      float stars=pow(noise(p*163.+vec2(4.1,9.4)),17.)*.48;
      float rim=band(d-.135-cloud*.024,.027);
      vec3 tint=mix(vec3(.22,.049,.55),vec3(.70,.32,.79),cloud);
      color=vec3(.012,.006,.029)+tint*(cloud*.27+threads*vanish*.91);
      color+=vec3(.76,.53,1.)*(trace*streak*vanish*.42+rim*.38+stars*vanish);
      color*=.14+.86*smoothstep(.065,.142,d);
    }else if(shape<1.5){
      float curve=.69+sin(a*11.+clock*1.6)*.023;
      float broken=.46+noise(vec2(a*20.,clock*.47))*.54;
      float contour=(band(r-curve,.019)*.89+band(r-curve*.89,.024)*.42)*broken;
      float strands=pow(.5+.5*cos(a*42.+clock*.79+r*9.),11.)*band(r-.59,.19);
      float outgoing=band(r-(.19+.76*spread),.035);
      color=mix(vec3(.26,.086,.67),vec3(.86,.75,1.),clamp(contour+outgoing*.82,0.,1.));
      alpha=(contour+strands*.53+outgoing*.66)*(1.-smoothstep(.85,1.,r))*power;
    }else{
      float edge=pow(1.-abs(vNormal.z),3.4);
      float striation=pow(.5+.5*cos(vUv.x*97.+clock*2.+grain*4.),12.);
      float rimlight=smoothstep(.08,.24,vUv.y)*(1.-smoothstep(.78,1.,vUv.y));
      color=mix(vec3(.36,.16,.67),vec3(.84,.76,1.),edge*.73+striation*.17);
      alpha=(edge*.81+striation*.36+grain*.13)*rimlight*power;
    }
    color=mix(color,max(color.r,max(color.g,color.b))*palette,step(.01,palette.r));
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
"""

def surface(group, geometry, shape, side, blending):
    material = construct(T.ShaderMaterial, Record({'vertexShader': vertexShader, 'fragmentShader': fragmentShader, 'side': side, 'blending': blending, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'uniforms': Record({'power': Record({'value': 0}), 'clock': Record({'value': 0}), 'spread': Record({'value': 0}), 'shape': Record({'value': shape}), 'palette': Record({'value': construct(T.Color, 0)})})}))
    mesh = construct(T.Mesh, geometry, material)
    group.add(mesh)
    return mesh

def ornament(group, color):
    material = construct(T.SpriteMaterial, Record({'map': vfxTexture('trace'), 'color': color, 'transparent': True, 'opacity': 0, 'depthWrite': False, 'toneMapped': False, 'blending': T.AdditiveBlending}))
    sprite = construct(T.Sprite, material)
    group.add(sprite)
    return sprite

def infiniteDomainCue(t):
    _value_1 = domainTiming
    open = get(_value_1, 'open')
    close = get(_value_1, 'close')
    end = get(_value_1, 'end')
    return Record({'color': 0xa476ef, 'shadow': envelope(t, 0.12, open, close, end) * 0.85, 'flash': envelope(t, open - 0.11, open - 0.025, open + 0.025, open + 0.17) * 0.68 + envelope(t, close - 0.08, close + 0.025, close + 0.055, close + 0.24) * 0.54, 'shake': envelope(t, open - 0.05, open + 0.06, open + 0.13, open + 0.36) * 0.45 + envelope(t, close - 0.08, close + 0.045, close + 0.12, close + 0.36) * 0.57, 'fov': envelope(t, open - 0.25, open + 0.19, close - 0.14, close + 0.52) * 4.8})

def infiniteDomainArt(group, spell, source, _argument_3=MISSING):
    if _argument_3 is MISSING:
        _argument_3 = Record({})
    _value_2 = _argument_3
    timing = coalesce(get(_value_2, 'timing'), lambda: domainTiming)
    tint = get(_value_2, 'tint')
    _value_4 = spell
    range = get(_value_4, 'range')
    _value_5 = timing
    open = get(_value_5, 'open')
    close = get(_value_5, 'close')
    end = get(_value_5, 'end')
    beats = get(_value_5, 'beats')
    sky = surface(group, construct(T.SphereGeometry, 61, 38, 24), 0, T.BackSide, T.NormalBlending)
    sky.renderOrder = -3
    ground = surface(group, construct(T.PlaneGeometry, 2, 2), 1, T.DoubleSide, T.AdditiveBlending)
    ground.rotation.x = -pi / 2
    ground.position.y = 0.045
    boundary = surface(group, construct(T.CylinderGeometry, 1, 1, 1, 64, 1, True), 2, T.DoubleSide, T.AdditiveBlending)
    boundary.position.y = 1.85
    if tint:
        for mesh in [sky, ground, boundary]:
            mesh.material.uniforms.palette.value.setHex(tint)
    shardColors = [tint, 0xffad9f, 0xffe4d0] if tint else [0xecb7ff, 0xb79cff, 0xc3dfff]
    shards = array_from(Record({'length': 46}), lambda _, i, *_unused: ornament(group, shardColors[remainder(i, 3)]))
    gentle = matchMedia('(prefers-reduced-motion: reduce)') if js_type(matchMedia) == 'function' else None

    def animate_6(mesh, t, opacity, spread):
        mesh.visible = opacity > 0.003
        mesh.material.uniforms.power.value = opacity
        mesh.material.uniforms.clock.value = t
        mesh.material.uniforms.spread.value = spread
    set = animate_6

    def animate_7(t):
        motion = t * 0.12 if get(gentle, 'matches') else t
        hold = envelope(t, open - 0.23, open + 0.24, close - 0.04, end - 0.1)
        radius = range * (0.2 + 0.8 * ease(t, 0.15, open + 0.04))
        inside = not source or hypot(source.x - group.position.x, source.z - group.position.z) <= range + 0.08
        set(sky, motion, hold * 0.94 if inside else 0, hold)
        turn = 0 if get(gentle, 'matches') else motion * 0.13
        ground.scale.setScalar(radius * 1.19)
        ground.rotation.z = turn
        wake = sequence_reduce(beats, lambda latest, at, *_unused: at if t >= at else latest, 0)
        set(ground, motion, hold * 0.94, min(1, (t - wake) * 2.2))
        boundary.scale.set(radius, 3.7 + hold * 0.49, radius)
        boundary.rotation.y = -turn * 0.79
        set(boundary, motion, hold * (0.42 if inside else 0.76), hold)
        for i, shard in enumerate(shards):
            phase = remainder(i * 0.137 + motion * (0.62 + remainder(i, 4) * 0.071), 1)
            a = i * 2.399963 - motion * 0.51
            rad = radius * (0.11 + phase * 0.96)
            shard.position.set(cos(a) * rad, 0.16 + remainder(i * 13, 31) * 0.117, sin(a) * rad)
            shard.scale.set(0.2 + phase * 0.32, 0.12 + phase * 0.88, 1)
            shard.material.rotation = a + motion * 0.62
            shard.material.opacity = hold * (0.27 + 0.61 * phase)
    return animate_7

def configure(dependencies):
    global domainTiming, T, vfxTexture, ease, TAU
    domainTiming = dependencies.domainTiming
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    ease = T.MathUtils.smoothstep
    TAU = pi * 2
