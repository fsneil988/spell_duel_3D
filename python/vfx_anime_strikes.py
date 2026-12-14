"""Anime strikes spell geometry and animation."""
from vfx_bridge import Record, array_from, coalesce, construct, cos, get, integer, loop_range, pi, remainder, sequence_forEach, sin
envelope = lambda t, a, b, c, d, *_unused: smooth(t, a, b) * (1 - smooth(t, c, d))

def animeStrikeCue(spell, t):
    _value_1 = get(animeStrikes, spell.form)
    launch = get(_value_1, 'launch')
    land = get(_value_1, 'land')
    end = get(_value_1, 'end')
    impact = envelope(t, land - 0.03, land + 0.032, land + 0.07, land + 0.25)
    heavy = 1.25 if spell.form == 'kingKong' else 0.99 if spell.form == 'rasenshuriken' else 0.62
    return Record({'color': spell.color, 'shadow': envelope(t, 0.05, launch, land + 0.13, end) * 0.32, 'flash': impact * 0.55 * heavy, 'shake': impact * heavy, 'fov': envelope(t, launch - 0.12, land, land + 0.13, end) * 3.2 * heavy})

def glow(group, texture, color):
    sprite = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(texture), 'color': color, 'opacity': 0, 'transparent': True, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
    group.add(sprite)
    return sprite

def windSheet(group, size, mode, tint):
    material = construct(T.ShaderMaterial, Record({'uniforms': Record({'age': Record({'value': 0}), 'alpha': Record({'value': 0}), 'mode': Record({'value': mode}), 'tint': Record({'value': construct(T.Color, tint)})}), 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending, 'toneMapped': False, 'vertexShader': """
          varying vec2 tex;
          void main(){tex=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
        """, 'fragmentShader': """
          varying vec2 tex;
          uniform float alpha,age,mode;
          uniform vec3 tint;
          float band(float x,float w){return exp(-abs(x)/w);}
          void main(){
            float r=length(tex),a=atan(tex.y,tex.x+.00001);
            float flow=a*4.-age*24.+r*5.1;
            float curl=.5+.5*cos(flow);
            float wing=.24+.71*pow(curl,2.8);
            float bevel=band(r-wing,.032);
            float fill=(1.-smoothstep(wing-.06,wing+.02,r))*smoothstep(.19,.37,r);
            float threads=pow(.5+.5*cos(flow*2.+r*47.),11.)*fill;
            float wave=band(r-.82+.045*sin(a*11.-age*10.),.047);
            float spiral=band(sin(a*5.+r*19.-age*26.),.19);
            float strength=mode<.5 ? bevel+fill*.39+threads*.43 :
              wave*.74+spiral*smoothstep(.15,.46,r)*.48;
            vec3 color=mix(tint,vec3(.95,.99,1.),clamp(bevel*.76+threads*.55+wave*.3,0.,1.));
            gl_FragColor=vec4(color,clamp(strength*alpha*(1.-smoothstep(.92,1.,r)),0.,1.));
            #include <colorspace_fragment>
          }
        """}))
    mesh = construct(T.Mesh, construct(T.PlaneGeometry, size, size), material)
    group.add(mesh)
    return mesh

def paint(mesh, t, alpha):
    mesh.visible = alpha > 0.005
    mesh.material.uniforms.age.value = t
    mesh.material.uniforms.alpha.value = alpha

def energyBall(parent, shuriken):
    group = construct(T.Group)
    parent.add(group)
    tint = 0xff5bdc if shuriken else 0x79dfff
    sphere = construct(T.Mesh, construct(T.SphereGeometry, 1, 32, 20), construct(T.ShaderMaterial, Record({'uniforms': Record({'age': Record({'value': 0}), 'tint': Record({'value': construct(T.Color, tint)})}), 'toneMapped': False, 'vertexShader': """varying vec3 p;
            void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
          """, 'fragmentShader': """varying vec3 p;uniform float age;uniform vec3 tint;
            void main(){
              vec3 n=normalize(p);
              float a=atan(n.z,n.x+.00001);
              float weave=pow(.5+.5*sin(a*7.+n.y*15.+sin(n.y*8.-age*17.)*3.-age*31.),5.);
              float rip=pow(.5+.5*cos(a*13.-n.y*24.+age*36.),10.);
              vec3 base=mix(tint*.44,tint,weave*.88);
              gl_FragColor=vec4(mix(base,vec3(.92,.99,1.),weave*.67+rip*.25),1.);
              #include <colorspace_fragment>
            }
          """})))
    group.add(sphere)
    halo = glow(group, 'flash', tint)
    streams = [windSheet(group, 2.75, 1, tint), windSheet(group, 2.9, 1, 0x8cf0ff)]
    streams[0].rotation.x = pi * 0.35
    streams[1].rotation.y = pi * 0.31
    knives = windSheet(group, 5.85, 0, 0xaaf1ff) if shuriken else None
    if knives:
        knives.rotation.x = -pi * 0.36

    def animate_2(t, size):
        group.visible = size > 0.035
        group.scale.setScalar(size)
        sphere.material.uniforms.age.value = t
        sphere.rotation.y = t * 5
        halo.scale.setScalar(3.45)
        halo.material.opacity = 0.52
        sequence_forEach(streams, lambda mesh, *_unused: paint(mesh, t, 0.66))
        if knives:
            paint(knives, t, 0.99)
    return Record({'group': group, 'draw': animate_2})

def giantFist(parent):
    group = construct(T.Group)
    parent.add(group)
    geometry = construct(T.SphereGeometry, 1, 32, 22)
    skin = construct(T.MeshStandardMaterial, Record({'color': 0x200e20, 'emissive': 0xad1635, 'emissiveIntensity': 0.17, 'roughness': 0.39, 'metalness': 0.23}))
    edge = construct(T.MeshStandardMaterial, Record({'color': 0x741e36, 'emissive': 0x95223b, 'emissiveIntensity': 0.32, 'roughness': 0.52}))

    def knuckle(mat, x, y, z, w, h, d):
        mesh = construct(T.Mesh, geometry, mat)
        mesh.position.set(x, y, z)
        mesh.scale.set(w, h, d)
        group.add(mesh)
        return mesh
    knuckle(skin, 0, -0.04, 0.16, 1.06, 0.79, 0.89)
    for i in loop_range(0, integer(4)):
        x = (i - 1.5) * 0.49
        knuckle(skin, x, 0.33, -0.5, 0.3, 0.49 - i * 0.035, 0.58 - i * 0.025)
        knuckle(edge, x, 0.48, -0.78, 0.232, 0.28 - i * 0.025, 0.28)
    knuckle(skin, 0.91, -0.24, -0.28, 0.36, 0.49, 0.59).rotation.z = -0.53
    knuckle(edge, 0.76, -0.25, -0.61, 0.3, 0.3, 0.32).rotation.z = -0.31
    return group

def animeStrikeArt(group, spell):
    form = spell.form
    _value_3 = get(animeStrikes, form)
    launch = get(_value_3, 'launch')
    land = get(_value_3, 'land')
    end = get(_value_3, 'end')
    fist = form == 'kingKong'
    shuriken = form == 'rasenshuriken'
    cast = construct(T.Group)
    group.add(cast)
    hand = giantFist(cast) if fist else None
    ball = None if fist else energyBall(cast, shuriken)
    steam = array_from(Record({'length': 12 if fist else 14 if shuriken else 8}), lambda _, i, *_unused: glow(group, 'smoke' if remainder(i, 3) == 0 else 'trace', 0xffe7ec if fist else 0xa5efff))
    wake = windSheet(group, 2, 1, 0xffc7c1 if fist else 0x7be9ff)
    wake.rotation.x = -pi / 2
    shock = windSheet(group, 2, 1, 0xffe8da) if fist else None
    forearm = construct(T.Mesh, construct(T.CylinderGeometry, 0.46, 0.8, 1, 24, 1), construct(T.MeshStandardMaterial, Record({'color': 0x241328, 'emissive': 0xa12236, 'emissiveIntensity': 0.18, 'roughness': 0.53}))) if fist else None
    if forearm:
        group.add(forearm)
        forearm.rotation.x = pi / 2
    blast = glow(group, 'flash', 0xffc4b2 if fist else 0xff9ce8 if shuriken else 0xa9f2ff)
    storm = windSheet(group, 2, 0, 0xccedff) if shuriken else None

    def animate_4(t):
        reach = coalesce(get(group.userData, 'strikeReach'), lambda: 0)
        flight = smooth(t, launch, land)
        charge = smooth(t, 0, launch)
        impact = smooth(t, land, land + 0.12)
        lingering = 1 - smooth(t, land + 0.09, end)
        rise = (1 - flight) * 0.92 + 0.7 * sin(flight * pi) if shuriken else 0.13
        start = -0.22 if fist else -0.52
        z = T.MathUtils.lerp(start, -reach, flight)
        cast.position.set((1 - flight) * (0.46 if fist else 0.35), rise, z)
        visible = (0.12 + 0.88 * charge) * (1 - smooth(t, land + 0.025, land + 0.24))
        if hand:
            hand.visible = visible > 0.035
            hand.scale.setScalar(visible * (0.7 + 0.8 * flight))
            hand.rotation.set(0.19 - 0.34 * flight, -0.27 * (1 - flight), 0.32 * (1 - flight))
            extension = max(0.08, -z - 0.34)
            forearm.visible = extension > 0.1 and visible > 0.18
            forearm.position.set(cast.position.x, cast.position.y, -extension * 0.5)
            forearm.scale.set(visible, extension, visible)
        else:
            ball.draw(t, visible * (1.19 if shuriken else 0.73))
        radius = spell.range * (0.36 + 0.7 * smooth(t, land, land + 0.43))
        wake.position.set(0, -0.86, -reach)
        wake.scale.setScalar(radius)
        paint(wake, t, impact * lingering * 0.85)
        blast.position.set(0, 0.07, -reach)
        blast.scale.setScalar(1.1 + radius * 1.74)
        blast.material.opacity = envelope(t, land - 0.017, land + 0.035, land + 0.07, land + 0.36) * 0.84
        if shock:
            shock.position.set(0, 0.16, -reach)
            shock.scale.setScalar(0.55 + radius * 1.42)
            paint(shock, t, envelope(t, land - 0.025, land + 0.065, land + 0.12, land + 0.46) * 1.1)
        if storm:
            storm.position.set(0, 0.11, -reach)
            storm.rotation.set(-1.1, 0.17 * sin(t * 5), t * 4)
            storm.scale.setScalar(radius)
            paint(storm, t, impact * lingering * 0.93)
        for i, puff in enumerate(steam):
            seed = i / len(steam)
            angle = i * 2.39996 + t * (7 if fist else 12)
            phase = remainder(seed + t * (1.65 if fist else 2.15), 1)
            spread = (1.45 if fist else 0.86) * (1 - phase) + impact * radius * (0.38 + seed * 0.68)
            puff.position.set(cos(angle) * spread, 0.19 + sin(angle) * spread * 0.58, z + (1 - phase) * min(3.8, 0.4 + flight * reach * 0.22))
            puff.material.rotation = angle
            puff.material.opacity = (0.9 if fist else 0.59) * (0.39 + seed * 0.68) * (1 - phase) * charge * lingering
            puff.scale.set(1.05 + phase * 1.3, 0.42 + seed * 0.48, 1)
    return animate_4

def configure(dependencies):
    global animeStrikes, T, vfxTexture, smooth
    animeStrikes = dependencies.animeStrikes
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    smooth = T.MathUtils.smoothstep
