import * as THREE from 'three';

// Pass 1: flat two-tone colour. Pass 2: view normal + part id. Final: ink wherever id, crease or depth breaks.
const idMaterial = new THREE.ShaderMaterial({
  vertexShader: `
    attribute float partId; varying vec3 vN; varying float vId;
    void main(){ vId = partId; vN = normalMatrix * normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `
    varying vec3 vN; varying float vId;
    void main(){ vec3 n = normalize(vN); gl_FragColor = vec4(n, vId); }`,
});

const composite = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tColor: { value: null }, tId: { value: null }, tDepth: { value: null },
    res: { value: new THREE.Vector2() }, px: { value: 1 },
    near: { value: 1 }, far: { value: 100 },
    ink: { value: new THREE.Color('#351d2d') },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tColor, tId, tDepth; uniform vec2 res; uniform float px, near, far; uniform vec3 ink;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    float invZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return (far - d*(far-near)) / (near*far); }
    // x: outline, y: crease
    vec2 edge(vec2 uv, float r){
      vec4 c = texture2D(tId, uv); float zc = invZ(uv); vec2 e = vec2(0.);
      for (int i = 0; i < 4; i++) {
        vec2 dir = i==0 ? vec2(1,0) : i==1 ? vec2(0,1) : i==2 ? vec2(.7,.7) : vec2(.7,-.7);
        vec2 o = dir * r / res;
        vec4 a = texture2D(tId, uv+o), b = texture2D(tId, uv-o);
        if (abs(a.a-b.a) > .5 || abs(a.a-c.a) > .5) e.x = 1.;
        if (abs(invZ(uv+o) + invZ(uv-o) - 2.*zc) / zc > .035) e.x = 1.;
        if (c.a > .5 && dot(a.rgb, b.rgb) < .72) e.y = 1.;
      }
      return e;
    }
    void main(){
      vec2 p = vUv * res / px;
      vec2 wob = vec2(noise(p*.045), noise(p*.045+40.)) + .5*vec2(noise(p*.13+9.), noise(p*.13+70.)) - .75;
      vec2 uv = vUv + wob * 2.6 * px / res;
      float w = px * mix(.55, 1.25, noise(p*.02+5.)) * clamp(26. * invZ(uv), .55, 1.35);
      vec2 e = (edge(uv, w) + edge(uv, w*.6) + edge(uv, w*1.4)) / 3.;
      float gap = smoothstep(.2, .36, noise(p*.035+90.));
      float line = max(e.x, e.y * gap * .9);
      gl_FragColor = vec4(mix(texture2D(tColor, uv).rgb, ink, line), 1.);
      #include <colorspace_fragment>
    }`,
});

export function createInk() {
  const color = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
  const id = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), composite);
  quad.frustumCulled = false;
  const cam = new THREE.Camera();
  const size = new THREE.Vector2();

  return {
    // Layer 0 gets ink lines. Layer 1 is colour only (ink ticks, petals, road paint).
    render(gl, scene, camera) {
      gl.shadowMap.autoUpdate = false; // only the sky changes shadows, and it asks for it
      gl.getDrawingBufferSize(size);
      if (color.width !== size.x || color.height !== size.y) {
        color.setSize(size.x, size.y);
        id.setSize(size.x, size.y);
      }
      camera.layers.enable(1);
      gl.setRenderTarget(color);
      gl.render(scene, camera);

      const bg = scene.background;
      scene.background = null;
      scene.overrideMaterial = idMaterial;
      camera.layers.set(0);
      gl.setClearColor(0x000000, 0);
      gl.setRenderTarget(id);
      gl.clear();
      gl.render(scene, camera);
      scene.overrideMaterial = null;
      scene.background = bg;

      const u = composite.uniforms;
      u.tColor.value = color.texture; u.tId.value = id.texture; u.tDepth.value = id.depthTexture;
      u.res.value.copy(size); u.px.value = gl.getPixelRatio();
      u.near.value = camera.near; u.far.value = camera.far;
      gl.setRenderTarget(null);
      gl.render(quad, cam);
    },
    dispose() { id.depthTexture.dispose(); color.dispose(); id.dispose(); },
  };
}
