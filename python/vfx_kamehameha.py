"""Kamehameha spell geometry and animation."""
from vfx_bridge import Float32Array, Record, construct, cos, get, integer, loop_range, pi, remainder, sin
envelope = lambda t, a, b, c, d, *_unused: smooth(t, a, b) * (1 - smooth(t, c, d))
plasmaVertex = """
  varying vec2 pixel;
  void main(){
    pixel=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
"""
plasmaFragment = """
  uniform float age, strength;
  varying vec2 pixel;

  float hash(float n){return fract(sin(n*127.1)*43758.5453);}
  float noise(float n){
    float i=floor(n), f=fract(n);
    return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));
  }
  void main(){
    float along=pixel.y;
    float across=pixel.x*2.-1.;
    float flow=along*48.+age*77.;
    float rip=noise(flow)*.65+noise(flow*2.4)*.35;
    float spine=.078*sin(along*35.+age*19.);
    float muzzle=mix(.45,1.,(1.-smoothstep(.88,1.,along)));
    float front=sqrt(max(0.,1.-pow(1.-min(1.,along/.13),2.)));
    float radius=max(.01,muzzle*front*(.61+(rip-.5)*.30)*strength);
    float edge=abs(across-spine)/radius;
    float light=1.-smoothstep(.43,.79,edge);
    float shell=1.-smoothstep(.87,1.18,edge);
    float aura=exp(-edge*edge*2.3);
    float stream=pow(noise(flow*.62+floor(across*19.)*31.),4.);
    vec3 blue=mix(vec3(.015,.19,1.),vec3(.01,.81,1.),shell);
    vec3 color=mix(blue,vec3(.86,.99,1.),light*.95);
    float alpha=(shell*.88+aura*.35+stream*.38*exp(-edge*edge*.9))*
      strength*(1.-smoothstep(.86,1.,abs(across)));
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
"""

def kamehamehaCue(t):
    _value_1 = kamehameha
    launch = get(_value_1, 'launch')
    fade = get(_value_1, 'fade')
    end = get(_value_1, 'end')
    return Record({'color': 0x34bfff, 'shadow': envelope(t, 0.02, 0.67, fade, end) * 0.42, 'flash': envelope(t, launch - 0.026, launch + 0.022, launch + 0.05, launch + 0.22) * 0.68, 'shake': envelope(t, launch - 0.03, launch + 0.035, launch + 0.16, end) * 0.92, 'fov': envelope(t, 0.18, 0.73, launch, launch + 0.26) * -3.1 + envelope(t, launch, launch + 0.09, fade, end) * 3.8})

def kamehamehaArt(group, width):
    plasma = construct(T.ShaderMaterial, Record({'vertexShader': plasmaVertex, 'fragmentShader': plasmaFragment, 'uniforms': Record({'age': Record({'value': 0}), 'strength': Record({'value': 0})}), 'side': T.DoubleSide, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False}))
    axis = construct(T.Group)
    geometry = construct(T.PlaneGeometry, 1, 1)
    group.add(axis)
    for i in loop_range(0, integer(3)):
        sheet = construct(T.Mesh, geometry, plasma)
        sheet.rotation.y = i * pi / 3
        axis.add(sheet)
    axis.rotation.x = pi / 2

    def flare(map, color):
        sprite = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(map), 'color': color, 'opacity': 0, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
        group.add(sprite)
        return sprite
    halo = flare('magic', 0x319cff)
    core = flare('flash', 0xe3fcff)
    head = flare('flash', 0x6ff7ff)
    count = 64
    coordinates = construct(Float32Array, count * 6)
    sparks = construct(T.BufferGeometry)
    attribute = construct(T.BufferAttribute, coordinates, 3).setUsage(T.DynamicDrawUsage)
    sparks.setAttribute('position', attribute)
    lines = construct(T.LineSegments, sparks, construct(T.LineBasicMaterial, Record({'color': 0x81e7ff, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'opacity': 0})))
    lines.frustumCulled = False
    group.add(lines)
    light = construct(T.PointLight, 0x4cbdff, 0, 7)
    group.add(light)

    def animate_2(t):
        _value_3 = kamehameha
        launch = get(_value_3, 'launch')
        full = get(_value_3, 'full')
        fade = get(_value_3, 'fade')
        end = get(_value_3, 'end')
        length = get(_value_3, 'length')
        charge = envelope(t, 0, launch - 0.04, launch, launch + 0.16)
        thrust = envelope(t, launch, launch + 0.085, fade, end)
        travel = smooth(t, launch, full)
        reach = 0.1 + (length - 0.1) * travel
        swell = width * (0.87 + 0.08 * sin(t * 31) + 0.05 * sin(t * 67))
        axis.visible = thrust > 0.005
        axis.position.z = -reach * 0.5
        axis.scale.set(swell * 3, reach, swell * 3)
        plasma.uniforms.strength.value = thrust
        plasma.uniforms.age.value = t
        light.intensity = charge * 7 + thrust * 17
        halo.material.opacity = charge * 0.72 + thrust * 0.24
        halo.material.rotation = t * 1.9
        halo.scale.setScalar(0.45 + charge * 2.65 + thrust * 1.3)
        core.material.opacity = max(charge * 0.93, thrust * 0.98)
        core.material.rotation = -t * 3.1
        core.scale.setScalar(0.18 + charge * 1.39 + thrust * 0.96)
        head.material.opacity = thrust * 0.88
        head.position.z = -reach
        head.scale.setScalar(0.1 + thrust * swell * 2.95)
        lines.material.opacity = max(charge, thrust) * 0.76
        for i in loop_range(0, integer(count)):
            seed = remainder(i * 0.61803398875, 1)
            angle = i * 2.39996 + t * (1.3 + seed)
            life = remainder(seed + t * (1.4 if axis.visible else 0.85), 1)
            radius = swell * (0.72 + seed * 0.83) if axis.visible else (1 - life) * 2.8 + 0.12
            x = cos(angle) * radius
            y = sin(angle) * radius
            z = -life * reach if axis.visible else (seed - 0.5) * radius
            tail = min(reach + z, 0.2 + seed * 1.04) if axis.visible else 0
            taper = 0.96 if axis.visible else 1.16
            n = i * 2
            attribute.setXYZ(n, x, y, z)
            attribute.setXYZ(n + 1, x * taper, y * taper, z - tail)
        attribute.needsUpdate = True
    return animate_2

def configure(dependencies):
    global kamehameha, T, vfxTexture, smooth
    kamehameha = dependencies.kamehameha
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    smooth = T.MathUtils.smoothstep
