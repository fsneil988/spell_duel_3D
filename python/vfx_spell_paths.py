"""Spell paths spell geometry and animation."""
from vfx_bridge import _mapper, Record, array_from, coalesce, construct, cos, floor, get, integer, loop_range, pi, remainder, sequence_map, sin
point = lambda x, y, z, *_unused: construct(T.Vector3, x, y, z)
polar = lambda angle, r, y, *_unused: point(cos(angle) * r, y, sin(angle) * r)

def chain(count, steps, position, width):
    return array_from(Record({'length': count}), lambda _, i, *_unused: Record({'points': array_from(Record({'length': steps}), lambda _, j, *_unused: position(i, j / (steps - 1))), 'width': width}))

def worldPaths(group, id, color, layers, range, source):
    paths = _mapper(patterns[id])(layers, coalesce(range, lambda: 2.6), source)
    vertices = []
    uvs = []
    for _entry in enumerate(paths):
        _value_26 = _entry
        index = get(_value_26, 0)
        _value_27 = get(_value_26, 1)
        points = get(_value_27, 'points')
        width = get(_value_27, 'width')

        def animate_25(p, i):
            tangent = points[min(i + 1, len(points) - 1)].clone().sub(points[max(0, i - 1)])
            direction = tangent.clone().cross(up)
            if direction.lengthSq() < 1e-05:
                direction.set(1, 0, 0)
            return direction.normalize().multiplyScalar(width * (0.72 + 0.28 * sin(i / len(points) * PI)))
        sides = sequence_map(points, animate_25)
        for j in loop_range(1, integer(len(points))):
            for i, v in [[j - 1, -1], [j, -1], [j, 1], [j - 1, -1], [j, 1], [j - 1, 1]]:
                p = points[i].clone().addScaledVector(sides[i], v)
                vertices.extend((p.x, p.y, p.z))
                uvs.extend((i / (len(points) - 1), v, index / len(paths)))
    geometry = construct(T.BufferGeometry)
    geometry.setAttribute('position', construct(T.Float32BufferAttribute, vertices, 3))
    geometry.setAttribute('pathData', construct(T.Float32BufferAttribute, uvs, 3))
    uniforms = Record({
        't': Record({'value': 0}),
        'color': Record({'value': construct(T.Color, color)}),
        'intensity': Record({'value': 0.76 + layers * 0.1}),
    })
    material = construct(T.ShaderMaterial, Record({'uniforms': uniforms, 'transparent': True, 'depthWrite': False, 'side': T.DoubleSide, 'blending': T.AdditiveBlending, 'vertexShader': """
          attribute vec3 pathData;
          varying vec3 path;
          void main(){
            path=pathData;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }
        """, 'fragmentShader': """
          varying vec3 path;
          uniform float t,intensity;
          uniform vec3 color;
          void main(){
            float local=max(0.,t-path.z*.10);
            float front=min(1.05,local*3.9);
            float reveal=1.-smoothstep(front-.07,front,path.x);
            float endFade=1.-smoothstep(.25,1.,local);
            float streak=.58+.42*cos(25.*path.x-18.*local+path.z*14.);
            float edge=max(0.,1.-abs(path.y));
            float core=pow(edge,7.);
            float alpha=clamp((pow(edge,1.45)*streak+core*.5)*reveal*endFade*intensity,0.,.95);
            gl_FragColor=vec4(mix(color,vec3(1.),core*.94),alpha);
          }
        """}))
    mesh = construct(T.Mesh, geometry, material)
    group.add(mesh)

    def animate_28(t):
        uniforms.t.value = max(0, (t - 0.27) / 0.73) if id == 'meteor' else t
    return animate_28

def configure(dependencies):
    global T, PI, TAU, up, patterns
    T = dependencies.T
    PI = pi
    TAU = PI * 2
    up = construct(T.Vector3, 0, 1, 0)

    def animate_13(n):

        def animate_14(i, t):
            edge = t * 6
            a = TAU * floor(edge) / 6
            b = a + TAU / 6
            panel = polar(a, 1.42, 0.2).lerp(polar(b, 1.42, 0.2), remainder(edge, 1))
            panel.applyAxisAngle(construct(T.Vector3, 1, 0, 0), i * 0.42)
            return panel.applyAxisAngle(up, i * 0.58)
        return chain(3 + n * 2, 25, animate_14, 0.11)

    def animate_15(n, r):
        return chain(n + 4, 20, lambda i, t, *_unused: polar(i * 2.399 + t * 0.7, r * t * (0.7 + remainder(i, 3) * 0.15), sin(t * pi) * (1 + remainder(i, 4) * 0.31)), 0.18)

    def animate_16(n, r):
        return chain(n + 5, 23, lambda i, t, *_unused: polar(i * 2.399 + sin(t * 36 + i) * 0.063, r * t, 0.045 + sin(t * 19) ** 2 * 0.1), 0.11)

    def animate_17(n, r):
        return chain(n + 2, 26, lambda i, t, *_unused: point((t - 0.5) * r * 2.45, sin(t * pi) * (0.45 + i * 0.15), sin(t * 2.7 + i * 0.4) * -0.85 + i * 0.23), 0.19)

    def animate_18(n, r):
        return [*chain(n + 2, 13, lambda i, t, *_unused: point(sin(t * 49 + i) * 0.46 * t, 6.8 * (1 - t), cos(t * 37 + i) * 0.39 * t), 0.17), *chain(7, 13, lambda i, t, *_unused: polar(i * 2.399 + sin(t * 35) * 0.13, t * r * 1.3, 0.08), 0.09)]

    def animate_19(n, r):
        return chain(n + 3, 29, lambda i, t, *_unused: polar(i * TAU / (n + 3) + t * TAU * 0.33, r * (0.15 + t * 0.86), sin(t * pi) * 1.24), 0.3)

    def animate_20(n, r):
        return chain(n + 5, 14, lambda i, t, *_unused: polar(i * 2.399 + sin(t * 28) * 0.08, r * t, 0.11 + sin(t * PI) * (0.16 + remainder(i, 3) * 0.19)), 0.16)

    def animate_21(n, r, source):
        roots = chain(n + 4, 24, lambda i, t, *_unused: polar(i * 2.399 + t * 0.8 + sin(t * 13) * 0.17, r * t, 0.08 + sin(t * 12) ** 2 * 0.13), 0.16)
        if not source:
            return roots

        def animate_22(i, t):
            p = source.clone().multiplyScalar(1 - t)
            p.y = 0.11 + 0.47 * sin(t * PI)
            p.x += sin(t * 12 + i * 2) * sin(t * PI) * 0.36
            p.z += cos(t * 12 + i * 2) * sin(t * PI) * 0.36
            return p
        return [*chain(3, 28, animate_22, 0.22), *roots]

    def animate_23(n, r):
        return [*chain(n + 5, 17, lambda i, t, *_unused: polar(i * 2.399 + t * 0.45, t * r * 1.22, 0.06 + sin(t * PI) * (0.5 + remainder(i, 4) * 0.48)), 0.25), *chain(3, 30, lambda i, t, *_unused: polar(t * TAU + i * 2.1, r * (0.82 + i * 0.12), 0.13 + i * 0.12), 0.25)]

    def animate_24(n, r):
        return chain(n, 34, lambda i, t, *_unused: polar(i * TAU / n + t * TAU * 1.28, r * (0.91 - 0.73 * t), t * 7.7), 0.32)
    patterns = Record({
        'shield': animate_13,
        'fire': animate_15,
        'ice': animate_16,
        'gust': animate_17,
        'spark': animate_18,
        'nova': animate_19,
        'stone': animate_20,
        'snare': animate_21,
        'meteor': animate_23,
        'storm': animate_24,
    })
