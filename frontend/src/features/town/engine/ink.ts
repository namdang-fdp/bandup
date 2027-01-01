import * as THREE from 'three';

// Four samples cost about 10 ms a frame on the owner's laptop and only smooth
// the thin strokes that have no outline.
const SAMPLES = 0;

// Pass 1: flat two-tone colour. Pass 2: surface direction and part id. Final: ink wherever id, crease or depth breaks.
// Half floats hold whole numbers up to 2048, so the direction is packed into two channels and the id split over the others.
const idVertex = `
    attribute float partId;
    varying vec3 vN;
    varying float vId;
    void main() {
        vId = partId;
        vN = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`;
const idFragment = `
    varying vec3 vN;
    varying float vId;
    vec2 signOf(vec2 v) { return vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); }
    vec2 encode(vec3 n) {
        n.xy /= abs(n.x) + abs(n.y) + abs(n.z);
        return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * signOf(n.xy);
    }
    void main() {
        float id = floor(vId + .5);
        // The background is all zero, so the last channel also says "something is here".
        gl_FragColor = vec4(encode(normalize(vN)), mod(id, 2048.), floor(id / 2048.) + 1.);
    }`;

const inkVertex = `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
    }`;
const inkFragment = `
    varying vec2 vUv;
    uniform sampler2D tColor, tId, tDepth;
    uniform vec2 res;
    uniform float px, near, far, shaky, weight;
    uniform vec3 ink;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    vec3 decode(vec2 e) {
        vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
        float t = max(-n.z, 0.);
        n.x += n.x >= 0. ? -t : t;
        n.y += n.y >= 0. ? -t : t;
        return normalize(n);
    }
    bool differs(vec4 a, vec4 b) { return any(greaterThan(abs(a.ba - b.ba), vec2(.5))); }
    float invZ(vec2 uv) { float d = texture2D(tDepth, uv).x; return (far - d * (far - near)) / (near * far); }
    vec2 texel(vec2 uv) { return (floor(uv * res) + .5) / res; }
    // x: outline, y: crease
    vec2 edge(vec2 uv, float r) {
        vec4 c = texture2D(tId, uv);
        vec2 m = texel(uv);
        float zc = invZ(m);
        vec2 e = vec2(0.);
        for (int i = 0; i < 4; i++) {
            vec2 dir = i == 0 ? vec2(1, 0) : i == 1 ? vec2(0, 1) : i == 2 ? vec2(.7, .7) : vec2(.7, -.7);
            vec2 o = dir * r / res;
            vec4 a = texture2D(tId, uv + o), b = texture2D(tId, uv - o);
            if (differs(a, b) || differs(a, c)) e.x = 1.;
            // A flat surface is a straight line in 1/z, but only between texels equally far from the middle one.
            // One texel off is enough to ink the ground near the horizon.
            vec2 d = texel(uv + o) - m;
            if (abs(invZ(m + d) + invZ(m - d) - 2. * zc) / zc > .035) e.x = 1.;
            if (c.a > .5 && dot(decode(a.rg), decode(b.rg)) < .72) e.y = 1.;
        }
        return e;
    }
    void main() {
        vec2 p = vUv * res / px;
        vec2 wobble = vec2(noise(p * .045), noise(p * .045 + 40.)) + .5 * vec2(noise(p * .13 + 9.), noise(p * .13 + 70.)) - .75;
        vec2 uv = vUv + wobble * shaky * px / res;
        float w = px * weight * mix(.55, 1.25, noise(p * .02 + 5.)) * clamp(26. * invZ(uv), .55, 1.35);
        vec2 e = (edge(uv, w) + edge(uv, w * .6) + edge(uv, w * 1.4)) / 3.;
        float gap = smoothstep(.2, .36, noise(p * .035 + 90.));
        float line = max(e.x, e.y * gap * .9);
        gl_FragColor = vec4(mix(texture2D(tColor, uv).rgb, ink, line), 1.);
        #include <colorspace_fragment>
    }`;

/**
 * Draws the scene in ink. Layer 0 gets outlines, layer 1 is colour only (paint, stars).
 * `shaky` is how far a line strays, in pixels, and `weight` how thick it is.
 */
export function createInk({ shaky = 2.6, weight = 1 } = {}) {
    const color = new THREE.WebGLRenderTarget(1, 1, {
        samples: SAMPLES,
        type: THREE.HalfFloatType,
    });
    const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    const id = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthTexture: depth,
    });
    const idMaterial = new THREE.ShaderMaterial({
        vertexShader: idVertex,
        fragmentShader: idFragment,
    });
    const uniforms = {
        tColor: { value: color.texture },
        tId: { value: id.texture },
        tDepth: { value: depth },
        res: { value: new THREE.Vector2() },
        px: { value: 1 },
        shaky: { value: shaky },
        weight: { value: weight },
        near: { value: 1 },
        far: { value: 100 },
        ink: { value: new THREE.Color('#351d2d') },
    };
    const page = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
            depthTest: false,
            depthWrite: false,
            uniforms,
            vertexShader: inkVertex,
            fragmentShader: inkFragment,
        }),
    );
    page.frustumCulled = false;
    const flatCamera = new THREE.Camera();
    const size = new THREE.Vector2();

    return {
        render(
            gl: THREE.WebGLRenderer,
            scene: THREE.Scene,
            camera: THREE.PerspectiveCamera,
        ) {
            gl.getDrawingBufferSize(size);
            if (color.width !== size.x || color.height !== size.y) {
                color.setSize(size.x, size.y);
                id.setSize(size.x, size.y);
            }
            camera.layers.enable(1);
            gl.setRenderTarget(color);
            gl.render(scene, camera);

            const { background } = scene;
            scene.background = null;
            scene.overrideMaterial = idMaterial;
            camera.layers.set(0);
            gl.setClearColor(0x000000, 0);
            gl.setRenderTarget(id);
            gl.clear();
            gl.render(scene, camera);
            scene.overrideMaterial = null;
            scene.background = background;

            uniforms.res.value.copy(size);
            uniforms.px.value = gl.getPixelRatio();
            uniforms.near.value = camera.near;
            uniforms.far.value = camera.far;
            gl.setRenderTarget(null);
            gl.render(page, flatCamera);
        },
        dispose() {
            color.dispose();
            depth.dispose();
            id.dispose();
            idMaterial.dispose();
            page.material.dispose();
            page.geometry.dispose();
        },
    };
}
