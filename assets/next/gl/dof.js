// Physical depth of field for the web, cut down from Lemo-Opuscar's core/three/post.js
// (MIT, Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab, https://github.com/lemomo-ai/lemo-opuscar):
// scene → (MSAA + depth) → circle of confusion ∝ |1/focus − 1/z| → spiral gather → tone mapping.
// No ambient occlusion and no bloom (the site has no glow); fewer samples, so it runs on a phone.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const coc = {
  uniforms: { tColor: { value: null }, tDepth: { value: null }, focus: { value: 30 }, aper: { value: 4 }, maxCoc: { value: 10 }, near: { value: 1 }, far: { value: 200 } },
  vertexShader: vs,
  fragmentShader: `
    #include <packing>
    varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform float focus, aper, maxCoc, near, far;
    void main(){
      float z = -perspectiveDepthToViewZ(texture2D(tDepth, vUv).x, near, far);
      float c = clamp(aper * (1.0/focus - 1.0/z), -maxCoc, maxCoc);
      gl_FragColor = vec4(texture2D(tColor, vUv).rgb, c);
    }`,
};
const gather = {
  uniforms: { tIn: { value: null }, res: { value: new THREE.Vector2(1, 1) }, maxCoc: { value: 10 } },
  vertexShader: vs,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tIn; uniform vec2 res; uniform float maxCoc;
    void main(){
      vec4 c0 = texture2D(tIn, vUv); float a0 = abs(c0.a);
      if (maxCoc < .5) { gl_FragColor = vec4(c0.rgb, 1.); return; }
      vec3 acc = c0.rgb / (a0*a0 + 1.); float wsum = 1. / (a0*a0 + 1.);
      const int N = 48;
      for (int i = 0; i < N; i++) {
        float r = maxCoc * sqrt((float(i) + .5) / float(N));
        float th = float(i) * 2.39996;
        vec4 s = texture2D(tIn, vUv + vec2(cos(th), sin(th)) * r / res);
        float sa = abs(s.a);
        if (s.a > c0.a) sa = min(sa, max(a0, 0.));
        float w = smoothstep(r - 1.5, r + .5, sa) / (sa*sa + 1.);
        acc += s.rgb * w; wsum += w;
      }
      gl_FragColor = vec4(acc / wsum, 1.);
    }`,
};

class DofPass extends Pass {
  constructor(scene, camera, w, h) {
    super(); this.scene = scene; this.camera = camera; this.needsSwap = true;
    this.rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
    this.rtC = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    this.coc = new FullScreenQuad(new THREE.ShaderMaterial(coc));
    this.gat = new FullScreenQuad(new THREE.ShaderMaterial(gather));
    this.gat.material.uniforms.res.value.set(w, h);
    this.focus = 30; this.aper = 4; this.maxCoc = 10;
  }
  setSize(w, h) {
    this.rt.setSize(w, h); this.rt.depthTexture.image.width = w; this.rt.depthTexture.image.height = h;
    this.rtC.setSize(w, h); this.gat.material.uniforms.res.value.set(w, h);
  }
  render(renderer, writeBuffer) {
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.camera);
    const u = this.coc.material.uniforms;
    u.tColor.value = this.rt.texture; u.tDepth.value = this.rt.depthTexture; u.focus.value = this.focus;
    u.aper.value = this.aper; u.maxCoc.value = this.maxCoc; u.near.value = this.camera.near; u.far.value = this.camera.far;
    renderer.setRenderTarget(this.rtC); this.coc.render(renderer);
    const g = this.gat.material.uniforms; g.tIn.value = this.rtC.texture; g.maxCoc.value = this.maxCoc;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.gat.render(renderer);
  }
}

export function makeDof(renderer, scene, camera, w, h) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
  const dof = new DofPass(scene, camera, w, h);
  composer.addPass(dof); composer.addPass(new OutputPass());
  // CSS pixels; the composer multiplies by the pixel ratio and passes device pixels on to the passes
  const setSize = (cssW, cssH) => composer.setSize(cssW, cssH);
  return { composer, dof, setSize };
}
