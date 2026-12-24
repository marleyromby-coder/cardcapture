// "Every corner, measured." — the AI-Grading camera. It flies in until the print breaks into dots, follows the edge,
// lets a low light run over the foil, backs off to lay rulers on the borders, and the holder closes. One take, driven
// by scrolling. The figures are the app's example: an estimate, never a grade. (2026-12-23)
import { THREE, stage, clamp, lerp, span, smooth, inOut, out, texture, drawn, cardGeometry, CW, CH } from "./kit.js";

const sec = document.getElementById("gradeintro");
if (sec) stage(sec, build);

const FACE = `
  varying vec2 vUv; varying vec3 vN, vV;
  uniform sampler2D map; uniform float rake, foil, on, dots;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  // one ink's screen: round dots on a turned grid, bigger where there is more ink
  float screen(vec2 p, float a, float ink){ float s = sin(a), c = cos(a); vec2 q = mat2(c, -s, s, c) * p;
    float d = length(fract(q) - .5) * 1.42, w = fwidth(d) * 1.2 + .02; return 1. - smoothstep(-w, w, d - sqrt(clamp(ink, 0., 1.)) * .92); }
  void main(){
    vec3 c = texture2D(map, vUv).rgb; vec2 p = vUv * vec2(1., 1.4) * 300.;
    float px = max(fwidth(p.x), fwidth(p.y)), near = (1. - smoothstep(.16, .42, px)) * dots;
    if (near > .001) {
      vec3 t = sqrt(c); float k = min(1. - t.r, min(1. - t.g, 1. - t.b)) * .75;
      vec3 ink = clamp((1. - t - k) / max(1. - k, .05), 0., 1.);
      vec3 pr = vec3(.97, .96, .93);
      pr *= mix(vec3(1.), vec3(.05, .62, .86), screen(p, .26, ink.r)); pr *= mix(vec3(1.), vec3(.88, .10, .48), screen(p, 1.31, ink.g));
      pr *= mix(vec3(1.), vec3(1., .86, .08), screen(p, 0., ink.b)); pr *= mix(vec3(1.), vec3(.09), screen(p, .785, k));
      c = mix(c, mix(pr * pr, c, .42), near * .72);
    }
    vec3 n = normalize(vN), v = normalize(vV); float lum = dot(c, vec3(.3, .55, .15));
    // etched foil: fine diagonal lines that split the light into colours as the eye moves
    float etch = noise(vec2(dot(vUv, vec2(210., 150.)), dot(vUv, vec2(-6., 9.)))), ph = dot(vUv, vec2(1.1, 1.9)) * 2.6 + v.x * 2.4 + v.y * 1.6 + etch * .5;
    vec3 rain = .5 + .5 * cos(6.2832 * (ph + vec3(0., .33, .67)));
    float band = exp(-pow((vUv.x * .82 + vUv.y * .57 - rake) * 5.2, 2.));
    vec3 col = c * on;
    col += rain * foil * (.05 + band * .42) * (.35 + lum) * (.45 + etch * .8) * on;
    // what a photograph can show: hairlines, seen only where the low light crosses them
    float hair = 0.; for (int i = 0; i < 4; i++) { float f = float(i); vec2 a = vec2(hash(vec2(f, 1.)), hash(vec2(f, 2.))) * .5 + .25, d = normalize(vec2(hash(vec2(f, 3.)) - .5, hash(vec2(f, 4.)) - .5));
      vec2 q = vUv - a; float l = dot(q, d); hair += (1. - smoothstep(0., .0011, abs(dot(q, vec2(-d.y, d.x)) + l * l * .35))) * step(abs(l), .09 + .03 * f); }
    col += vec3(1.) * hair * band * .5 * foil * on;
    col += vec3(1., .97, .92) * band * .05 * foil * on;
    gl_FragColor = vec4(col, 1.);
  }`;

function build(st) {
  const { gl, scene, cam, cfg } = st, T = .055;
  st.env(.55); scene.background = new THREE.Color(0x090c0d);
  const key = new THREE.DirectionalLight(0xffffff, 1.5), rim = new THREE.DirectionalLight(0xffd9b8, 2.2);
  key.position.set(-5, 7, 9); rim.position.set(7, 3, -6); scene.add(key, rim);

  // the card: face, white core between two printed layers, a plain dark back
  const card = new THREE.Group(); scene.add(card);
  const core = drawn(8, 64, (x, w, h) => { x.fillStyle = "#e9e5dc"; x.fillRect(0, 0, w, h); x.fillStyle = "#24405e"; x.fillRect(0, h * .46, w, h * .09); x.fillStyle = "#8f8a80"; x.fillRect(0, 0, w, 3); x.fillRect(0, h - 3, w, 3); });
  const body = new THREE.Mesh(cardGeometry(T), [new THREE.MeshStandardMaterial({ color: 0x20262a, roughness: .5 }), new THREE.MeshStandardMaterial({ map: core, roughness: .95 })]);
  body.position.z = -T; card.add(body);
  const uni = { map: { value: null }, rake: { value: 0 }, foil: { value: .4 }, on: { value: 0 }, dots: { value: 1 } };
  const face = new THREE.Mesh(cardGeometry(.0005), new THREE.ShaderMaterial({ uniforms: uni, fragmentShader: FACE,
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }` }));
  // from a whole slab's distance the face and the paper under it are one depth: the face wins
  face.position.z = .002; face.material.polygonOffset = true; face.material.polygonOffsetFactor = -2; face.material.polygonOffsetUnits = -8;
  face.visible = false; card.add(face);
  texture(cfg.card, gl).then((t) => { uni.map.value = t; uni.on.value = 1; face.visible = true; st.wake(); }, () => {});

  // the holder: two clear halves and a paper label, as the app draws it
  const HW = 3.2, HH = 5.35, pane = new THREE.MeshBasicMaterial({ map: drawn(256, 428, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.fillStyle = "rgba(214,234,238,.045)"; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, w, h * .8);
      g.addColorStop(.3, "rgba(255,255,255,0)"); g.addColorStop(.305, "rgba(255,255,255,.085)"); g.addColorStop(.46, "rgba(255,255,255,.03)"); g.addColorStop(.465, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false }),
    wall = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ea, transparent: true, opacity: .42, roughness: .12, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false });
  const half = () => { const g = new THREE.Group(), m = new THREE.Mesh(cardGeometry(.1, HW, HH, .22), [pane, wall]); g.add(m); return g; };
  const fore = half(), aft = half(), rail = new THREE.Mesh(cardGeometry(.05, HW - .22, .9, .1), new THREE.MeshStandardMaterial({ color: 0xf4f7f6, roughness: .8 }));
  const words = drawn(1192, 360, (x, w, h) => {
    const F = 'system-ui, -apple-system, "SF Pro Display", "Segoe UI", Roboto, sans-serif';
    x.fillStyle = "#f4f7f6"; x.fillRect(0, 0, w, h); x.fillStyle = "#10181b"; x.font = `700 92px ${F}`; x.fillText(cfg.name, 60, 150); x.font = `500 54px ${F}`; x.fillStyle = "#4d5a5e"; x.fillText(cfg.print, 60, 232); x.fillText("CardCapture", 60, 304);
    x.fillStyle = "#1fa596"; x.beginPath(); x.arc(w - 170, h / 2, 118, 0, 7); x.fill(); x.fillStyle = "#fff"; x.font = `700 150px ${F}`; x.textAlign = "center"; x.fillText(cfg.grade, w - 170, h / 2 + 54);
  }, gl);
  const label = new THREE.Mesh(cardGeometry(.001, HW - .22, .9, .1), new THREE.MeshBasicMaterial({ map: words, toneMapped: false })); label.position.z = .051;
  const head = new THREE.Group(); head.add(rail, label); head.position.y = 2.1; const slab = new THREE.Group(); slab.add(fore, aft, head); slab.position.y = .52; scene.add(slab);

  // the take: where the eye is, what it looks at (card units), how much of the lens is open
  const SHOTS = [
    { u: 0,   eye: [0, .1, 12.4], at: [0, .05, 0], open: 0 },
    { u: .1,  eye: [0, .1, 11.6], at: [0, .05, 0], open: .2 },
    { u: .24, eye: [-1.95, 1.05, 1.55], at: [-1.02, 1.56, 0], open: 1 },
    { u: .33, eye: [-1.55, .98, 1.4], at: [-.98, 1.58, 0], open: 1 },
    { u: .47, eye: [-2.35, -.75, 1.2], at: [-1.02, -1.3, 0], open: 1 },
    { u: .6,  eye: [-2.4, -1.1, 3.6], at: [.12, .35, 0], open: .55 },
    { u: .69, eye: [1.5, .9, 4.6], at: [0, .1, 0], open: .4 },
    { u: .78, eye: [0, 0, 11.4], at: [0, 0, 0], open: 0 },
    { u: .87, eye: [0, 0, 11.4], at: [0, 0, 0], open: 0 },
    { u: 1,   eye: [2.1, .7, 14.2], at: [0, .5, 0], open: 0 },
  ];
  const eyes = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.eye)), false, "centripetal"), ats = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.at)), false, "centripetal");
  const at = new THREE.Vector3(), p = new THREE.Vector3(), NS = "http://www.w3.org/2000/svg";
  const mark = (n) => { const e = document.createElementNS(NS, "path"); e.setAttribute("class", n); st.svg.appendChild(e); return e; };
  const arc = mark("m-line"), run = mark("m-line"), rule = mark("m-line m-rule");
  const nums = cfg.centering.map((t) => { const e = document.createElement("span"); e.className = "mnum"; e.textContent = t; st.tags.appendChild(e); return e; });
  const reads = [...sec.querySelectorAll(".mread")], WHEN = [[.2, .355], [.385, .52], [.55, .705], [.745, .87]];
  const line = (pts, place, close) => "M" + pts.map((q) => place(p.set(...q)).slice(0, 2).map((n) => n.toFixed(1)).join(" ")).join("L") + (close ? "Z" : "");

  return {
    still: .97,
    pose(u) {
      let i = 0; while (i < SHOTS.length - 2 && SHOTS[i + 1].u <= u) i++;
      const a = SHOTS[i], b = SHOTS[i + 1], k = smooth(span(u, a.u, b.u)), t = (i + k) / (SHOTS.length - 1);
      eyes.getPoint(t, cam.position); ats.getPoint(t, at);
      const far = st.tall ? lerp(1.42, 1.0, lerp(a.open, b.open, k)) * lerp(1, 1.16, span(u, .86, .95)) : 1;                          // a phone stands further back for the whole card
      cam.position.sub(at).multiplyScalar(far).add(at);
      cam.lookAt(at);
      const wide = lerp(a.open, b.open, k), beside = 1 - span(wide, 0, 1) * .35;
      if (st.tall) cam.setViewOffset(st.W, st.H, 0, st.H * lerp(lerp(0, .06, span(u, .72, .8)), .13, inOut(span(u, .86, .95))), st.W, st.H); else cam.setViewOffset(st.W, st.H, -st.W * .17 * beside, 0, st.W, st.H);
      uni.rake.value = lerp(-.5, 1.9, span(u, .5, .76)) ; uni.foil.value = .35 + .65 * Math.sin(Math.PI * span(u, .5, .76)) + .25 * span(u, .86, .93);
      if (u > .86) uni.rake.value = lerp(-.4, 1.7, span(u, .88, 1));
      const shut = out(span(u, .86, .955)); slab.visible = u > .855;
      fore.position.set(0, 0, lerp(7, .015, shut)); aft.position.set(0, 0, lerp(-6, -.115, shut)); head.position.z = lerp(6, -.03, shut);
      card.rotation.y = slab.rotation.y = -.16 * span(u, .9, 1); card.position.y = slab.visible ? 0 : 0;
      sec.classList.toggle("w-done", u > .94);
      reads.forEach((e, n) => e.classList.toggle("in", u >= WHEN[n][0] && u < WHEN[n][1]));
      sec.classList.toggle("m-in", u > .13);
      return { focus: cam.position.distanceTo(at), aper: 60 * wide, blur: 22 * wide };
    },
    overlay(u, place) {
      const X = CW / 2, Y = CH / 2, R = .125, k0 = inOut(span(u, .2, .27)) * (1 - span(u, .335, .36)), q = [];
      for (let i = 0; i <= 24; i++) { const a = Math.PI - (Math.PI / 2) * (i / 24); q.push([-X + R + Math.cos(a) * R, Y - R + Math.sin(a) * R, .004]); }
      arc.setAttribute("d", line([[-X, Y - .5, .004], ...q, [-X + .5, Y, .004]], place)); arc.style.opacity = k0;
      const k1 = span(u, .36, .47), end = lerp(Y - R, -Y + R, k1); run.setAttribute("d", line([[-X, Y - R, .004], [-X, end, .004]], place)); run.style.opacity = k1 > 0 ? 1 - span(u, .5, .53) : 0;
      const k2 = inOut(span(u, .755, .81)), gone = 1 - span(u, .85, .875), bx = .105, by = .1, L = 9, o = [[-X, 0, bx, 0], [X, 0, -bx, 0], [0, Y, 0, -by], [0, -Y, 0, by]]; let d = "";
      o.forEach(([x, y, dx, dy], n) => {
        const [x1, y1] = place(p.set(x, y, .004)), [x2, y2] = place(p.set(x + dx, y + dy, .004)), h = dx ? 1 : 0, l = L + 60 * (1 - k2);
        d += `M${x1} ${y1}L${x2} ${y2}`; for (const [a, b] of [[x1, y1], [x2, y2]]) d += h ? `M${a} ${b - l}V${b + l}` : `M${a - l} ${b}H${a + l}`;
        const out = 30; nums[n].style.transform = `translate(${x1 + (h ? (dx > 0 ? -out : out) : 0)}px,${y1 + (h ? 0 : (dy < 0 ? -out + 6 : out - 6))}px) translate(-50%,-50%)`; nums[n].style.opacity = k2 * gone;
      });
      rule.setAttribute("d", d); rule.style.opacity = k2 * gone;
    },
  };
}
