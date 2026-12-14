"""Spell objects spell geometry and animation."""
from vfx_bridge import Float32Array, MISSING, Record, array_from, call_optional, coalesce, construct, cos, floor, get, integer, loop_range, pi, remainder, sin
from presentation import rock_paths, rock_frame, bolt_pose

def stoneGeometry():
    geometry = construct(T.IcosahedronGeometry, 1, 2)
    positions = geometry.attributes.position
    colors = construct(Float32Array, positions.count * 3)
    rock = construct(T.Color, 0x797069)
    mineral = construct(T.Color, 0xac9076)
    tint = construct(T.Color)
    for i in loop_range(0, integer(positions.count)):
        x = positions.getX(i)
        y = positions.getY(i)
        z = positions.getZ(i)
        strata = sin(x * 6 + y * 9 + z * 3)
        grit = sin(x * 21 - z * 17 + y * 11)
        fracture = 1 + 0.17 * strata + 0.095 * grit
        positions.setXYZ(i, x * fracture, y * fracture * 0.81, z * fracture * 1.16)
        tint.copy(rock).lerp(mineral, max(0, strata) ** 4 * 0.75).multiplyScalar(0.91 + grit * 0.13 + strata * 0.14)
        colors.set([tint.r, tint.g, tint.b], i * 3)
    geometry.setAttribute('color', construct(T.BufferAttribute, colors, 3))
    geometry.computeVertexNormals()
    return geometry

def stoneMaterial():
    return construct(T.MeshStandardMaterial, Record({'vertexColors': True, 'flatShading': True, 'roughness': 0.96, 'emissive': 0x4e382b, 'emissiveIntensity': 0.2}))

def makeStoneShot(parent):
    rock = construct(T.Mesh, stoneGeometry(), stoneMaterial())
    rock.name = 'stone-projectile'
    rock.scale.setScalar(0.66)
    parent.add(rock)
    return lambda seconds, *_unused: rock.rotation.set(0.35 + seconds * 8, 0.42 + seconds * 6, seconds * 4)

def makeRockBurst(parent, spread, _argument_2=MISSING):
    if _argument_2 is MISSING:
        _argument_2 = Record({})
    _value_1 = _argument_2
    count = coalesce(get(_value_1, 'count'), lambda: 28)
    groundHeight = get(_value_1, 'groundHeight')
    rocks = construct(T.InstancedMesh, stoneGeometry(), stoneMaterial(), count)
    rocks.name = 'rock-spray'
    rocks.frustumCulled = False
    parent.add(rocks)
    pose = construct(T.Object3D)
    lifetime = 1.18
    paths = rock_paths(count, spread)

    def draw(time):
        rocks.visible = time < lifetime
        if not rocks.visible:
            return
        frames = rock_frame(paths, time, lifetime)
        for _entry in enumerate(frames):
            _value_3 = _entry
            i = get(_value_3, 0)
            x, z, height, size, rotation, scale = get(_value_3, 1)
            floor = groundHeight(parent.position.x + x, parent.position.z + z) - parent.position.y if groundHeight else 0
            pose.position.set(x, max(floor + size * 0.45, height), z)
            pose.rotation.set(*rotation)
            pose.scale.setScalar(scale)
            pose.updateMatrix()
            rocks.setMatrixAt(i, pose.matrix)
        rocks.instanceMatrix.needsUpdate = True
    draw(0)
    return Record({'draw': draw, 'lifetime': lifetime})

def makeStarBolt(parent, from_, to):
    bolt = construct(T.Group)
    bolt.name = 'starfall-crossbow-bolt'
    parent.add(bolt)
    shaft = construct(T.MeshStandardMaterial, Record({'color': 0x41415b, 'metalness': 0.72, 'roughness': 0.4}))
    glow = construct(T.MeshBasicMaterial, Record({'color': 0xc6acff, 'toneMapped': False}))

    def part(geometry, material, z):
        mesh = construct(T.Mesh, geometry, material)
        mesh.position.z = z
        bolt.add(mesh)
        return mesh
    part(construct(T.CylinderGeometry, 0.037, 0.049, 0.91, 8), shaft, -0.1).rotation.x = pi / 2
    part(construct(T.ConeGeometry, 0.14, 0.37, 4), glow, 0.5).rotation.x = pi / 2
    vane = construct(T.BufferGeometry)
    vane.setAttribute('position', construct(T.Float32BufferAttribute, [0.035, 0, -0.25, 0.2, 0, -0.55, 0.041, 0, -0.59], 3))
    fletching = construct(T.MeshBasicMaterial, Record({'color': 0x9068e4, 'side': T.DoubleSide, 'toneMapped': False}))
    for i in loop_range(0, integer(3)):
        part(vane, fletching, 0).rotation.z = i * pi * 2 / 3
    direction = construct(T.Vector3)
    forward = construct(T.Vector3, 0, 0, 1)
    travel = to.clone().sub(from_)

    def animate_4(progress):
        position, heading = bolt_pose(progress, travel.x, travel.y, travel.z)
        bolt.position.set(*position)
        direction.set(*heading)
        if direction.lengthSq() > 0.001:
            bolt.quaternion.setFromUnitVectors(forward, direction.normalize())
        bolt.visible = progress < 1
    return animate_4

def makeTargetMist(parent, color, range, dense=False):
    cloud = construct(T.Group)
    cloud.name = 'target-mist'
    parent.add(cloud)
    radius = min(3.8, range * 0.72)
    drawCloud = makeDensePoisonCloud(cloud, radius) if dense else None

    def animate_5(_, i):
        sprite = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture('smoke'), 'color': color, 'transparent': True, 'depthWrite': False, 'opacity': 0})))
        cloud.add(sprite)
        return Record({'sprite': sprite, 'angle': i * 2.39996, 'spread': radius * (0.22 + remainder(i, 7) * 0.115), 'phase': i * 0.37})
    puffs = array_from(Record({'length': 15}), animate_5)

    def animate_6(t):
        envelope = T.MathUtils.smoothstep(t, 0, 0.09) * (1 - T.MathUtils.smoothstep(t, 0.69, 1))
        for _entry in puffs:
            _value_7 = _entry
            sprite = get(_value_7, 'sprite')
            angle = get(_value_7, 'angle')
            spread = get(_value_7, 'spread')
            phase = get(_value_7, 'phase')
            yaw = angle + t * 1.45
            drift = spread * (0.45 + t * 0.55)
            sprite.position.set(cos(yaw) * drift, 0.32 + remainder(phase, 1) * 1.65 + sin(t * 6 + phase) * 0.22, sin(yaw) * drift)
            sprite.scale.set((2.55 + spread * 0.44) * (1 + t * 0.48), 1.25 + spread * 0.36 + t * 0.52, 1)
            sprite.material.opacity = envelope * (0.4 + remainder(phase, 1) * 0.36)
            sprite.material.rotation = phase - t * 0.52
        call_optional(drawCloud, t)
        cloud.visible = envelope > 0
    return animate_6

def makeDensePoisonCloud(parent, radius):
    geometry = construct(T.PlaneGeometry, 2, 2)

    def animate_8(_, i):
        mesh = construct(T.Mesh, geometry, construct(T.ShaderMaterial, Record({'transparent': True, 'depthWrite': False, 'uniforms': Record({'age': Record({'value': 0}), 'strength': Record({'value': 0}), 'seed': Record({'value': i * 2.39996})}), 'vertexShader': """
                varying vec2 p;
                void main(){
                  p=uv*2.0-1.0;
                  vec4 center=modelViewMatrix*vec4(0,0,0,1);
                  vec2 size=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
                  gl_Position=projectionMatrix*(center+vec4(position.xy*size,0,0));
                }
              """, 'fragmentShader': """
                varying vec2 p;
                uniform float age,strength,seed;
                float hash(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
                float noise(vec2 x){
                  vec2 i=floor(x),f=fract(x);
                  f=f*f*(3.0-2.0*f);
                  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
                }
                void main(){
                  vec2 flow=p*3.1+vec2(seed,-age*1.8);
                  float broad=noise(flow),detail=noise(flow*2.35+vec2(age*2.1,0));
                  float mass=broad*.68+detail*.32;
                  float edge=1.0-smoothstep(.20,1.0,length(p)+(.5-mass)*.55);
                  float density=smoothstep(.24,.76,mass)*edge;
                  vec3 color=mix(vec3(.10,.28,.045),vec3(.53,.84,.18),smoothstep(.36,.76,mass));
                  gl_FragColor=vec4(color,density*strength);
                  #include <colorspace_fragment>
                }
              """})))
        mesh.frustumCulled = False
        parent.add(mesh)
        return mesh
    layers = array_from(Record({'length': 9}), animate_8)

    def animate_9(t):
        fade = T.MathUtils.smoothstep(t, 0, 0.055) * (1 - T.MathUtils.smoothstep(t, 0.7, 1))
        for i, mesh in enumerate(layers):
            rising = i >= 5
            angle = i * 2.39996 + t * (1.0 if rising else 0.6)
            spread = radius * (0.32 if rising else 0.56) * (0.6 + 0.4 * t)
            mesh.position.set(cos(angle) * spread, 0.9 + t * 0.42 + remainder(i, 3) * 0.18 if rising else 0.52, sin(angle) * spread)
            mesh.scale.set(radius * (0.55 if rising else 0.76), 1.45 if rising else 0.79, 1)
            mesh.material.uniforms.age.value = t
            mesh.material.uniforms.strength.value = fade * (0.54 if rising else 0.65)
    return animate_9

def makeDrainRay(parent):
    up = construct(T.Vector3, 0, 1, 0)
    axis = construct(T.Vector3)
    end = construct(T.Vector3)
    geometry = construct(T.CylinderGeometry, 1, 1, 1, 10)
    core = construct(T.Mesh, geometry, construct(T.MeshBasicMaterial, Record({'color': 0xffdeed, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'fog': False})))
    core.name = 'siphon-ray-core'
    aura = construct(T.Mesh, geometry, construct(T.MeshBasicMaterial, Record({'color': 0xf449ac, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'fog': False, 'blending': T.AdditiveBlending})))
    parent.add(core, aura)
    tip = construct(T.Object3D)
    tip.name = 'siphon-ray-end'
    parent.add(tip)
    beadGeometry = construct(T.SphereGeometry, 0.13, 10, 8)

    def animate_10():
        bead = construct(T.Mesh, beadGeometry, construct(T.MeshBasicMaterial, Record({'color': 0xff78bc, 'transparent': True, 'depthWrite': False, 'toneMapped': False, 'fog': False, 'blending': T.AdditiveBlending})))
        parent.add(bead)
        return bead
    beads = array_from(Record({'length': 7}), animate_10)

    def animate_11(t, endpoint):
        tip.position.copy(endpoint)
        end.copy(endpoint)
        length = end.length()
        opacity = 1 - T.MathUtils.smoothstep(t, 0.65, 1)
        core.visible = aura.visible = length > 0.001
        if length > 0.001:
            axis.copy(end).divideScalar(length)
            core.position.copy(end).multiplyScalar(0.5)
            core.quaternion.setFromUnitVectors(up, axis)
            aura.position.copy(core.position)
            aura.quaternion.copy(core.quaternion)
            core.scale.set(0.045, length, 0.045)
            aura.scale.set(0.13 + sin(t * 29) * 0.035, length, 0.13 + sin(t * 29) * 0.035)
        core.material.opacity = opacity * 0.91
        aura.material.opacity = opacity * 0.51
        for i, bead in enumerate(beads):
            progress = remainder(i / len(beads) + t * 1.45, 1)
            bead.position.copy(end).multiplyScalar(progress)
            bead.scale.setScalar(0.64 + sin(progress * pi) * 0.65)
            bead.material.opacity = opacity * 0.87
    return animate_11

def makeLifeDrainPulse(parent):
    band = construct(T.Mesh, construct(T.TorusGeometry, 0.88, 0.025, 8, 54), construct(T.MeshBasicMaterial, Record({'color': 0xff4f77, 'transparent': True, 'depthTest': False, 'depthWrite': False, 'toneMapped': False, 'blending': T.AdditiveBlending})))
    parent.add(band)
    glow = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture('flash'), 'color': 0xff547f, 'transparent': True, 'depthTest': False, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
    parent.add(glow)

    def animate_12():
        spark = construct(T.Sprite, construct(T.SpriteMaterial, Record({'map': vfxTexture('spark'), 'color': 0xff7590, 'transparent': True, 'depthTest': False, 'depthWrite': False, 'blending': T.AdditiveBlending, 'toneMapped': False})))
        parent.add(spark)
        return spark
    sparks = array_from(Record({'length': 12}), animate_12)

    def animate_13(t):
        fade = 1 - T.MathUtils.smoothstep(t, 0.12, 1)
        band.rotation.set(pi * 0.48 + t * 0.45, t * 1.6, t * 1.8)
        band.scale.setScalar(1.1 - t * 0.38)
        band.position.y = -0.13 + t * 0.57
        band.material.opacity = fade * 0.78
        glow.scale.setScalar(2.2 + t * 0.85)
        glow.material.opacity = fade * 0.72
        for i, spark in enumerate(sparks):
            angle = i * 2.39996 + t * 4.3
            radius = (1 - t) * (0.85 + remainder(i, 4) * 0.27)
            spark.position.set(cos(angle) * radius, remainder(i, 4) * 0.2 - 0.52 + t * 0.82, sin(angle) * radius)
            spark.scale.setScalar((0.25 + remainder(i, 3) * 0.1) * fade)
            spark.material.opacity = fade * 0.87
    return animate_13

def configure(dependencies):
    global T, vfxTexture
    T = dependencies.T
    vfxTexture = dependencies.vfxTexture
