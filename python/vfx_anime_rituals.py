"""Anime rituals spell geometry and animation."""
from vfx_bridge import Record, Uint8Array, array_from, coalesce, construct, cos, floor, get, hypot, integer, js_round, loop_range, pi, remainder, sequence_map, sequence_reduce, sin
envelope = lambda t, a, b, c, d, *_unused: ease(t, a, b) * (1 - ease(t, c, d))
haloSize = 64

def glow(parent, texture, color):
    item = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture(texture), 'color': color, 'opacity': 0, 'blending': T.AdditiveBlending, 'transparent': True, 'depthWrite': False, 'toneMapped': False})))
    parent.add(item)
    return item

def ritualCue(spell, t):
    _value_1 = get(ritualTiming, spell.form)
    beats = get(_value_1, 'beats')
    launch = get(_value_1, 'launch')
    land = get(_value_1, 'land')
    end = get(_value_1, 'end')
    marks = coalesce(beats, lambda: [land])
    pulse = max(sequence_map(marks, lambda at, *_unused: envelope(t, at - 0.027, at + 0.039, at + 0.076, at + 0.24)))
    weight = 0.52 if spell.form == 'compass' else 1.14 if spell.form == 'guanyin' else 1.25
    return Record({'color': spell.color, 'shadow': envelope(t, 0.03, coalesce(launch, lambda: 0.48), marks[-1], end) * weight * 0.39, 'flash': pulse * weight * 0.48, 'shake': pulse * weight, 'fov': pulse * weight * 3})

def sunArt(group, spell):
    _value_2 = ritualTiming.cruelSun
    launch = get(_value_2, 'launch')
    land = get(_value_2, 'land')
    end = get(_value_2, 'end')
    star = construct(T.Group)
    group.add(star)
    material = construct(T.ShaderMaterial, Record({'toneMapped': False, 'uniforms': Record({'age': Record({'value': 0})}), 'vertexShader': """varying vec3 ray;varying vec3 nView;
          void main(){ray=position;nView=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
        """, 'fragmentShader': """varying vec3 ray,nView;uniform float age;
          float hash(vec3 p){return fract(sin(dot(p,vec3(126.1,311.7,63.2)))*43758.54);}
          float noise(vec3 p){
            vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
            float a=mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y);
            float b=mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y);
            return mix(a,b,f.z);
          }
          void main(){
            vec3 n=normalize(ray);
            float fuel=noise(n*4.+age*.4)*.58+noise(n*13.-age*.89)*.32+noise(n*39.+age)*.10;
            float loops=.5+.5*sin(fuel*41.+dot(n,vec3(11.,-7.,9.))-age*6.);
            float dark=pow(1.-abs(nView.z),2.);
            float raised=smoothstep(.25,.69,fuel+.14*loops);
            vec3 melt=mix(vec3(.84,.073,.004),vec3(1.,.78,.27),raised);
            vec3 light=mix(melt,vec3(1.,.97,.75),smoothstep(.41,.83,raised)*(1.-dark*.52));
            gl_FragColor=vec4(light,1.);
            #include <colorspace_fragment>
          }"""}))
    star.add(construct(T.Mesh, construct(T.SphereGeometry, 1, 48, 32), material))
    halo = glow(star, 'flash', 0xffa436)
    halo.material.map = solarHalo
    tongues = array_from(Record({'length': 20}), lambda *_unused: glow(star, 'flame', 0xff9b27))
    blast = glow(group, 'flash', 0xffc761)
    blast.material.map = solarHalo
    hot = construct(T.PointLight, 0xffa345, 0, 19)
    group.add(hot)
    embers = array_from(Record({'length': 24}), lambda _, i, *_unused: glow(group, 'spark' if remainder(i, 4) else 'smoke', 0xffaa44 if remainder(i, 4) else 0xb24b20))

    def animate_3(t):
        reach = coalesce(get(group.userData, 'ritualReach'), lambda: 0)
        flight = ease(t, launch, land)
        charge = ease(t, 0.01, launch)
        live = 1 - ease(t, land + 0.015, land + 0.23)
        star.visible = live > 0.01
        star.position.set((1 - flight) * 0.65, 0.95 + charge * 0.58 + sin(flight * pi) * 1.82, -0.46 - flight * (reach - 0.46))
        star.scale.setScalar((0.13 + charge * 1.28 + flight * 0.61) * live)
        material.uniforms.age.value = t
        halo.scale.setScalar(4.52)
        halo.material.opacity = 0.9
        for i, tongue in enumerate(tongues):
            a = i * 2.39996 + t * 0.72
            phase = remainder(i * 0.618034 + t * 2.5, 1)
            tongue.position.set(sin(a) * 0.94, cos(a) * 0.94, (remainder(i, 4) - 1.5) * 0.27)
            tongue.material.rotation = -a
            tongue.material.opacity = sin(phase * pi) * 0.69
            tongue.scale.set(0.41 + phase * 0.36, 0.57 + phase * 0.88, 1)
        shock = envelope(t, land - 0.015, land + 0.084, land + 0.16, land + 0.63)
        blast.position.set(0, 1.15, -reach)
        blast.scale.setScalar(1.2 + spell.range * 2.5 * ease(t, land - 0.02, land + 0.21))
        blast.material.opacity = shock * 0.93
        hot.position.copy(star.position if t < land else blast.position)
        hot.intensity = charge * live * 69 + shock * 121
        age = max(0, t - land)
        for i, ember in enumerate(embers):
            a = i * 2.39996
            seed = remainder(i * 0.618034, 1)
            r = 0.71 + age * (2.6 + seed * spell.range * 1.44)
            ember.position.set(cos(a) * r, 0.56 + age * (2.65 + seed * 2.41), -reach + sin(a) * r)
            ember.scale.set(0.26 + seed * 0.72, 0.42 + seed * 0.81, 1)
            ember.material.rotation = a
            ember.material.opacity = envelope(t, land, land + 0.062, land + 0.32, end) * (0.51 + seed * 0.42)
    return animate_3

def guanyinArt(group, spell):
    _value_4 = ritualTiming.guanyin
    beats = get(_value_4, 'beats')
    end = get(_value_4, 'end')
    statue = construct(T.Group)
    group.add(statue)
    gold = construct(T.MeshStandardMaterial, Record({'color': 0xfbd67e, 'emissive': 0xa96718, 'emissiveIntensity': 0.52, 'roughness': 0.37, 'metalness': 0.31}))
    trim = construct(T.MeshStandardMaterial, Record({'color': 0x9f6023, 'emissive': 0xdd8419, 'emissiveIntensity': 0.34, 'roughness': 0.55}))
    oval = construct(T.SphereGeometry, 1, 24, 16)
    cylinder = construct(T.CylinderGeometry, 1, 1, 1, 16)
    up = construct(T.Vector3, 0, 1, 0)

    def part(parent, geometry, mat, x, y, z, width, height, depth):
        mesh = construct(T.Mesh, geometry, mat)
        mesh.position.set(x, y, z)
        mesh.scale.set(width, height, depth)
        parent.add(mesh)
        return mesh

    def animate_5(_argument_0):
        x, y = _argument_0
        return construct(T.Vector2, x, y)
    body = construct(T.LatheGeometry, sequence_map([[0, 0], [1.33, 0], [1.47, 0.29], [1.19, 0.54], [0.83, 1.16], [0.57, 1.68], [0.66, 2.21], [0.41, 2.46], [0.31, 2.65], [0, 2.65]], animate_5), 36)
    part(statue, body, gold, 0, 0.53, 0, 1, 1, 1)
    part(statue, oval, gold, 0, 3.7, -0.06, 0.51, 0.69, 0.48)
    part(statue, oval, trim, 0, 4.23, -0.065, 0.44, 0.29, 0.42)
    part(statue, oval, gold, 0, 4.49, -0.045, 0.22, 0.38, 0.2)
    for side in [-1, 1]:
        part(statue, oval, gold, side * 0.48, 3.63, -0.1, 0.115, 0.33, 0.14)
        eye = part(statue, oval, trim, side * 0.18, 3.77, -0.43, 0.123, 0.025, 0.024)
        eye.rotation.z = side * 0.12
        part(statue, oval, gold, side * 0.61, 0.84, -0.19, 0.82, 0.32, 0.63)
    part(statue, oval, gold, 0, 3.62, -0.49, 0.087, 0.145, 0.088)
    part(statue, oval, trim, 0, 3.45, -0.48, 0.14, 0.024, 0.028)
    halo = part(statue, construct(T.TorusGeometry, 1, 0.022, 7, 76), gold, 0, 3.47, 0.43, 2.43, 2.25, 1)
    wrist = construct(T.Vector3)
    elbow = construct(T.Vector3)
    shoulder = construct(T.Vector3)
    axis = construct(T.Vector3)

    def bone(parent):
        return part(parent, cylinder, gold, 0, 0, 0, 0.14, 1, 0.14)

    def link(mesh, start, stop, radius):
        axis.subVectors(stop, start)
        mesh.position.copy(start).lerp(stop, 0.5)
        mesh.scale.set(radius, axis.length(), radius)
        mesh.quaternion.setFromUnitVectors(up, axis.normalize())

    def makeArm():
        upper = bone(statue)
        lower = bone(statue)
        palm = construct(T.Group)
        statue.add(palm)
        part(palm, oval, gold, 0, 0.15, 0, 0.28, 0.37, 0.13)
        for i in loop_range(0, integer(4)):
            part(palm, oval, gold, (i - 1.5) * 0.132, 0.46 + (1 - abs(i - 1.5) * 0.28) * 0.14, 0, 0.067, 0.27, 0.08)
        part(palm, oval, gold, -0.27, 0.31, 0.01, 0.1, 0.24, 0.085).rotation.z = 0.46
        return Record({'upper': upper, 'lower': lower, 'palm': palm})
    arms = array_from(Record({'length': 16}), makeArm)
    flash = glow(group, 'flash', 0xffdb91)
    dust = array_from(Record({'length': 12}), lambda _, i, *_unused: glow(group, 'trace' if remainder(i, 3) else 'smoke', 0xffc16d))

    def animate_6(t):
        reach = coalesce(get(group.userData, 'ritualReach'), lambda: 0)
        appear = envelope(t, 0.12, 0.62, beats[-1] + 0.16, end)
        statue.visible = appear > 0.01
        statue.scale.setScalar(0.8 + appear * 0.55)
        statue.position.set(0, -2.5 * (1 - appear), 1.68)
        gold.emissiveIntensity = 0.48 + appear * 0.46
        halo.rotation.z = t * 0.13
        for _entry in enumerate(arms):
            _value_7 = _entry
            i = get(_value_7, 0)
            _value_8 = get(_value_7, 1)
            upper = get(_value_8, 'upper')
            lower = get(_value_8, 'lower')
            palm = get(_value_8, 'palm')
            side = -1 if remainder(i, 2) else 1
            index = floor(i / 2)
            spread = (index + 0.6) / 8
            angle = -0.46 + spread * 2.34
            shoulder.set(side * 0.46, 2.0 + spread * 0.56, 0.02 + spread * 0.68)
            beat = beats[0] if i == 0 else beats[1] if i == 1 else beats[2] if i == 2 else None
            thrust = 0 if beat == None else envelope(t, beat - 0.16, beat, beat + 0.032, beat + 0.25)
            wrist.set(side * (0.79 + sin(angle + 0.65) * 2.15), 1.29 + sin(angle) * 2.26, 0.4 + spread * 0.82)
            if thrust > 0:
                wrist.lerp(axis.set((i - 1) * 0.22, 0.7, (-reach - statue.position.z) / statue.scale.z), thrust)
            elbow.copy(shoulder).lerp(wrist, 0.45)
            elbow.x += side * (0.38 + spread * 0.29)
            elbow.y += 0.22 + thrust * 0.48
            link(upper, shoulder, elbow, 0.18)
            link(lower, elbow, wrist, 0.145)
            palm.position.copy(wrist)
            palm.rotation.set(thrust * -1.49, 0.04, side * (0.21 + spread * 0.45) * (1 - thrust))
            palm.scale.setScalar(1 + thrust * 1.45)
        at = sequence_reduce(beats, lambda last, beat, *_unused: beat if t >= beat else last, -4)
        age = t - at
        impact = envelope(age, 0, 0.037, 0.075, 0.26)
        flash.position.set(0, 0.52, -reach)
        flash.scale.setScalar(1.24 + spell.range * 1.69 * ease(age, 0, 0.2))
        flash.material.opacity = impact * 0.82
        for i, puff in enumerate(dust):
            a = i * 2.39996
            rad = (0.21 + i * 0.052 + age) * spell.range
            puff.position.set(cos(a) * rad, 0.19 + age * (0.81 + remainder(i, 4) * 0.49), -reach + sin(a) * rad)
            puff.material.rotation = a
            puff.scale.set(0.62 + age * 0.91, 0.34 + age * 0.68, 1)
            puff.material.opacity = envelope(age, 0, 0.04, 0.09, 0.32) * 0.62
    return animate_6

def compassArt(group, spell):
    _value_9 = ritualTiming.compass
    end = get(_value_9, 'end')
    _value_10 = spell
    range = get(_value_10, 'range')
    floor = construct(T.Mesh, construct(T.PlaneGeometry, range * 2.23, range * 2.23), construct(T.ShaderMaterial, Record({'uniforms': Record({'strength': Record({'value': 0}), 'front': Record({'value': 0})}), 'side': T.DoubleSide, 'blending': T.AdditiveBlending, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'vertexShader': 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'fragmentShader': """varying vec2 p;uniform float strength,front;
          float band(float x,float w){return exp(-abs(x)/w);}
          void main(){
            float r=length(p),a=atan(p.y,p.x);
            float wedge=mod(a+3.14159265/6.,3.14159265/3.)-3.14159265/6.;
            float d=abs(sin(wedge))*r,q=cos(wedge)*r;
            float spine=band(d-.022,.008)*(1.-smoothstep(.855,.934,q));
            float split=band(d-.80*abs(q-.45),.009)*smoothstep(.33,.53,q)*(1.-smoothstep(.66,.78,q));
            float split2=band(d-.70*abs(q-.22),.010)*smoothstep(.18,.36,q)*(1.-smoothstep(.47,.58,q));
            float tip=band(length(vec2(q-.904,d))-.041,.009);
            float angleTicks=pow(.5+.5*cos(a*12.),12.);
            float ticks=band(r-.931,.009)*angleTicks;
            float core=band(r-.14,.011)+band(r-.24,.008);
            float diamond=band(abs(q-.75)+d*.81-.077,.008);
            float scan=band(r-front*.91,.035);
            float key=spine+split+split2+tip+core+ticks+diamond;
            vec3 color=mix(vec3(.045,.39,1.),vec3(.83,.98,1.),clamp(key,0.,1.));
            float alpha=(key*.87+scan*.47+exp(-r*r*5.)*.17)*strength*(1.-smoothstep(front-.06,front+.04,r));
            gl_FragColor=vec4(color,clamp(alpha,0.,1.));
            #include <colorspace_fragment>
          }"""})))
    floor.rotation.x = -pi / 2
    floor.position.y = 0.028
    group.add(floor)
    targets = array_from(Record({'length': 8}), lambda *_unused: Record({'marker': glow(group, 'magic', 0x58caff), 'flash': glow(group, 'flash', 0xe1f5ff)}))
    needles = array_from(Record({'length': 22}), lambda *_unused: glow(group, 'trace', 0x69d6ff))

    def animate_11(t):
        rise = envelope(t, 0.09, 0.53, 2.67, end)
        floor.material.uniforms.front.value = ease(t, 0.04, 0.63) * 1.08
        floor.material.uniforms.strength.value = rise
        marks = coalesce(get(group.userData, 'compassTargets'), lambda: [])
        for _entry in enumerate(targets):
            _value_12 = _entry
            i = get(_value_12, 0)
            _value_13 = get(_value_12, 1)
            marker = get(_value_13, 'marker')
            flash = get(_value_13, 'flash')
            mark = get(marks, i)
            kick = envelope(t - mark.hit, 0, 0.029, 0.056, 0.23) if mark else 0
            marker.material.opacity = rise * 0.7 if mark else 0
            flash.material.opacity = kick * 0.94
            if not mark:
                continue
            marker.position.set(mark.x, 1.48, mark.z)
            marker.scale.setScalar(0.83 + kick * 0.47)
            marker.material.rotation = t * 1.7
            flash.position.copy(marker.position)
            flash.position.y = 0.93
            flash.scale.set(1.25 + kick * 1.21, 0.49 + kick * 0.68, 1)
        for i, needle in enumerate(needles):
            a = i * 2.39996
            phase = remainder(i * 0.618034 + t * 0.64, 1)
            r = range * (0.27 + remainder(i, 7) * 0.106)
            needle.position.set(sin(a) * r, 0.15 + phase * (1.35 + remainder(i, 4) * 0.43), cos(a) * r)
            needle.scale.set(0.095, 0.34 + phase * 0.84, 1)
            needle.material.rotation = sin(a) * 0.39
            needle.material.opacity = rise * sin(phase * pi) * 0.28
    return animate_11

def configure(dependencies):
    global ritualTiming, T, vfxTexture, ease, haloPixels, solarHalo, ritualArt
    ritualTiming = dependencies.ritualTiming
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
    ease = T.MathUtils.smoothstep
    haloPixels = construct(Uint8Array, haloSize * haloSize * 4)
    for i in loop_range(0, integer(haloSize * haloSize)):
        x = 2 * (remainder(i, haloSize) + 0.5) / haloSize - 1
        y = 2 * (floor(i / haloSize) + 0.5) / haloSize - 1
        radius = hypot(x, y)
        alpha = (1 - ease(radius, 0, 1)) ** 2.4
        haloPixels.set([255, 255, 255, js_round(255 * alpha)], i * 4)
    solarHalo = construct(T.DataTexture, haloPixels, haloSize, haloSize)
    solarHalo.magFilter = T.LinearFilter
    solarHalo.needsUpdate = True
    ritualArt = Record({'cruelSun': sunArt, 'guanyin': guanyinArt, 'compass': compassArt})
