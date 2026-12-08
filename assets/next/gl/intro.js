// CardCapture home, feature intros in the grammar of "And now, a community." (2026-12-08, Marley: "mere af den
// måde ved introduktionen til forskellige funktioner"). Each is a pinned section driven by scrolling: a two-line
// headline, things dealt in 3D, threads that show how they belong together, a focus pull, then the section itself.
//   page  — "One photo. A whole page, priced.": nine cards dealt into a binder page, one photo frames it, and the
//           reading order runs through the pockets, pricing each (CardCapture's own prices, dated).
//   grade — "Every corner, measured.": the Venusaur card from the grading section, its four measures dealt
//           around it with a thread to the part of the card each one reads, then the estimate (never a grade).
// three.js (MIT) and Lemo-Opuscar's depth of field (MIT, see dof.js). No requests beyond this site's own files.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeDof } from "./dof.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const expoInOut = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2);
const quintInOut = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2);
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, "Segoe UI", Roboto, sans-serif';
const NS = "http://www.w3.org/2000/svg";
const load = (src) => new Promise((ok) => { const i = new Image(); i.decoding = "async"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });


// ---------- shared pieces ----------
function roundedMask(w, h, r) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.beginPath(); x.roundRect(0, 0, w, h, r); x.fill();
  return new THREE.CanvasTexture(c);
}
function sheenTexture() {
  // a narrow foil shine: a soft band of teal, violet, white, pink and gold that slides across the card. It adds
  // colour, never a wash of light (the old lacquer mirrored the room and could blind a card; Marley 12-08)
  const c = document.createElement("canvas"); c.width = 512; c.height = 512;
  const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0.0, "rgba(255,255,255,0)"); g.addColorStop(0.40, "rgba(255,255,255,0)");
  g.addColorStop(0.445, "rgba(110,235,220,0.32)"); g.addColorStop(0.475, "rgba(190,175,255,0.5)"); g.addColorStop(0.5, "rgba(255,255,255,0.55)");
  g.addColorStop(0.525, "rgba(255,170,215,0.5)"); g.addColorStop(0.555, "rgba(255,215,140,0.3)");
  g.addColorStop(0.60, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.repeat.set(0.5, 0.5);
  return t;
}
// a printed card: dark edge, the picture, a black lacquer that only adds the room's reflections, a band of sheen
function makeCard(gl, src, h, onReady) {
  const w = h * 0.716;
  const g = new THREE.Group();
  const mask = roundedMask(358, 500, 17);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.03, 4, 0.12), new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.45, metalness: 0.2 }));
  const faceGeo = new THREE.PlaneGeometry(w, h);
  const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ alphaMap: mask, alphaTest: 0.5, toneMapped: false, color: 0x111416 }));
  face.position.z = 0.016;
  const lacquer = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({
    color: 0x000000, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06,
    iridescence: 0.5, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 520],
    alphaMap: mask, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  lacquer.position.z = 0.017;
  const sheenMap = sheenTexture();
  const sheen = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: sheenMap, alphaMap: mask, transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sheen.position.z = 0.018;
  g.add(slab, face, sheen);   // no lacquer: it mirrored the room and blinded cards
  load(src).then((img) => {
    if (!img) return;
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = gl.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
    face.material.map = tex; face.material.color.set(0xffffff); face.material.needsUpdate = true; onReady();
  });
  return { g, w, h, sheenMap, face };
}
// a thread: an arc that draws itself, with a dot where it lands
function thread(svg) {
  const p = document.createElementNS(NS, "path"), d = document.createElementNS(NS, "circle");
  p.setAttribute("pathLength", "1"); d.setAttribute("r", "4"); svg.append(p, d);
  return {
    set(x1, y1, x2, y2, k, op = 1, bowK = 0.28) {
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      let nx = uy, ny = -ux; if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
      const bow = Math.min(bowK * L, 110), cx = (x1 + x2) / 2 + nx * bow, cy = (y1 + y2) / 2 + ny * bow;
      p.setAttribute("d", `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      p.style.strokeDashoffset = (1 - k).toFixed(4); p.style.opacity = k > 0 ? op : 0;
      d.setAttribute("cx", x2.toFixed(1)); d.setAttribute("cy", y2.toFixed(1)); d.style.opacity = k > 0.97 ? op : 0;
    },
    hide() { p.style.opacity = d.style.opacity = 0; },
  };
}
function rr(x, X, Y, W, H, r) { x.beginPath(); x.roundRect(X, Y, W, H, r); }

// ---------- the stage every intro shares ----------
function start(sec) {
  const cfg = JSON.parse(sec.dataset.intro);
  const build = SCENES[cfg.kind]; if (!build) return;
  const stick = sec.querySelector(".istick"), canvas = sec.querySelector(".igl"), svg = sec.querySelector(".ilinks");
  const labels = sec.querySelector(".ilabels"), heads = [...sec.querySelectorAll(".tl")];

  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  gl.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const cam = new THREE.PerspectiveCamera(28, 16 / 9, 1, 300);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-6, 9, 12); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbdf3ea, 1.0); rim.position.set(9, 4, -8); scene.add(rim);

  let W = 0, H = 0, tall = false, post = null, dirty = true;
  const sc = build({ scene, gl, cfg, svg, labels, cam, ready: () => { dirty = true; queue(); } });

  // the world: night → this feature's colour
  const bgC = document.createElement("canvas"); bgC.width = 64; bgC.height = 64;
  const bgTex = new THREE.CanvasTexture(bgC); bgTex.colorSpace = THREE.SRGBColorSpace; scene.background = bgTex;
  let bgK = -1;
  const paintBg = (k) => {
    k = Math.round(k * 40) / 40; if (k === bgK) return; bgK = k;
    const x = bgC.getContext("2d"), mixc = (a, b) => a.map((v, i) => Math.round(lerp(v, b[i], k)));
    const [c0, c1, c2] = sc.world;
    const g = x.createRadialGradient(32, 20, 2, 32, 24, 52);
    g.addColorStop(0, `rgb(${mixc([17, 25, 26], c0)})`); g.addColorStop(0.52, `rgb(${mixc([9, 12, 13], c1)})`); g.addColorStop(1, `rgb(${mixc([7, 9, 10], c2)})`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); bgTex.needsUpdate = true;
    stick.style.setProperty("--ik", k);
  };

  const resize = () => {
    const w = stick.clientWidth, h = stick.clientHeight;
    if (w === W && h === H) return false;
    W = w; H = h; tall = W / H < 1.05;
    const pr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.5);
    gl.setPixelRatio(pr); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    if (!post) post = makeDof(gl, scene, cam, W * pr, H * pr);
    post.setSize(W, H);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    return true;
  };
  const toScreen = (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };

  function render(u) {
    sc.pose(u, tall, cam.aspect);
    scene.updateMatrixWorld(); cam.updateMatrixWorld();
    const f = sc.focus(u, cam);
    const s = H * gl.getPixelRatio() / 1080;
    post.dof.focus = f.at; post.dof.aper = f.aper * s; post.dof.maxCoc = f.max * s;
    paintBg(expoInOut(clamp(u / 1.1)));
    post.composer.render();
    sc.overlay(u, toScreen, W, H, tall);
    heads.forEach((el, i) => el.classList.toggle("in", u >= sc.HEAD[i]));
    sec.classList.toggle("i-done", u >= sc.DONE);
  }

  let cur = null, raf = 0, visible = false;
  const target = () => { const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)) * sc.END; };
  function tick() {
    raf = 0;
    const t = target(), resized = resize();
    const next = cur === null || reduce ? t : cur + (t - cur) * 0.14;
    const moving = Math.abs(t - next) > 0.002;
    if (resized || dirty || next !== cur) { cur = moving ? next : t; dirty = false; render(cur); }
    if (moving || sc.idle) queue();
  }
  function queue() { if (!raf && visible) raf = requestAnimationFrame(tick); }
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; queue(); }, { rootMargin: "200px 0px" }).observe(sec);
  sec.classList.add("i-gl");
}

// ---------- "One photo. A whole page, priced." ----------
function pageScene({ scene, gl, cfg, svg, labels, ready }) {
  const CH = 3.5, CW = CH * 0.716, G = 0.24, ML = 1.0;
  const PW = 3 * CW + 4 * G + ML, PH = 3 * CH + 4 * G;
  const page = new THREE.Group(); scene.add(page);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(PW, PH, 0.08, 6, 0.3),
    new THREE.MeshPhysicalMaterial({ color: 0x0c1110, roughness: 0.62, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.35 }));
  page.add(slab);
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x050707 });
  [-1, 0, 1].forEach((k) => { const h = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), holeMat); h.position.set(-PW / 2 + ML * 0.5, k * PH * 0.33, 0.041); page.add(h); });
  const gx = (c) => -PW / 2 + ML + G + CW / 2 + c * (CW + G), gy = (r) => PH / 2 - G - CH / 2 - r * (CH + G);
  // the pockets: clear sleeves that catch the room
  const sleeveGeo = new THREE.PlaneGeometry(CW + 0.14, CH + 0.14);
  const sleeveMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.6, transparent: true, opacity: 0.05, depthWrite: false, envMapIntensity: 0.5 });
  const N = cfg.cards.length;
  const DEAL = cfg.cards.map((_, i) => 0.95 + 2.0 * Math.pow(i / (N - 1), 0.72)), FLIGHT = 0.7;
  const cards = cfg.cards.map((c, i) => {
    const card = makeCard(gl, c.img, CH, ready);
    card.slot = [gx(i % 3), gy(Math.floor(i / 3))];
    card.g.visible = false; page.add(card.g);
    const sl = new THREE.Mesh(sleeveGeo, sleeveMat); sl.position.set(card.slot[0], card.slot[1], 0.09); page.add(sl);
    return card;
  });
  // the photo's frame and the reading-order thread (SVG over the canvas), the price chips (DOM)
  const brk = document.createElementNS(NS, "path"); brk.setAttribute("class", "ibrk"); svg.appendChild(brk);
  const trail = document.createElementNS(NS, "path"); trail.setAttribute("class", "itrail"); trail.setAttribute("pathLength", "1"); svg.appendChild(trail);
  const chips = cfg.cards.map((c) => { const s = document.createElement("span"); s.className = "ichip"; s.textContent = c.price; labels.appendChild(s); return s; });
  const PHOTO = 3.35, READ = [3.95, 6.0], END = 7.6;
  const v = new THREE.Vector3();

  return {
    world: [[18, 92, 82], [9, 50, 46], [5, 22, 21]], HEAD: [0.12, 0.7], DONE: 6.2, END,
    pose(u, tall, aspect) {
      const tilt = tall ? 0.42 : 0.8;
      page.rotation.set(-lerp(0.25, tilt, expoInOut(clamp(u / 3.2))), 0, lerp(0.05, tall ? 0 : -0.04, expoInOut(clamp(u / 4))));
      page.position.set(0, 0, 0);
      cards.forEach((c, i) => {
        const f = clamp((u - DEAL[i]) / FLIGHT), e = expoOut(f);
        const land = clamp((u - DEAL[i] - FLIGHT * 0.5) / 0.35);
        c.g.visible = u >= DEAL[i];
        c.g.position.set(lerp(c.slot[0] * 0.4 + (i % 2 ? 5 : -5), c.slot[0], e), lerp(-16, c.slot[1], e), lerp(14, 0.06, e) + 0.03 * Math.sin(Math.PI * land));
        c.g.rotation.set(lerp(0.9, 0, e), lerp(i % 2 ? -0.8 : 0.8, 0, e), lerp(i % 2 ? 0.4 : -0.4, 0, e));
        c.sheenMap.offset.set(0.3 - u * 0.08 + i * 0.02, 0.3 - u * 0.08 + i * 0.02);
      });
      // the camera fits the page under the headline
      // the camera fits the page between the headline and the total: ~52% of the height, its centre ~8% below the middle
      const projH = PH * Math.cos(tilt) + 0.8, need = Math.max(projH / (tall ? 0.5 : innerHeight < 800 ? 0.42 : 0.5), (PW + 0.8) / (0.9 * aspect));
      const z = need / (2 * Math.tan(THREE.MathUtils.degToRad(14))) * lerp(1.12, 1, quintInOut(clamp((u - 0.4) / 6)));
      const lift = need * (tall ? 0.06 : 0.1);
      this.cam.position.set(lerp(1.2, -0.4, expoInOut(clamp(u / 7))), lerp(0.4, -0.2, expoInOut(clamp(u / 7))) + lift, z);
      this.cam.lookAt(0, lift, 0);
    },
    focus(u, cam) {
      return { at: cam.position.distanceTo(page.position), aper: 380, max: lerp(2.4, 0.9, clamp((u - 3) / 1)) };
    },
    overlay(u, toScreen, W, H) {
      // one photo: the frame closes on the page from the edges of the screen
      const pk = quintInOut(clamp((u - PHOTO) / 0.55));
      if (pk > 0) {
        const cs = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => toScreen(page.localToWorld(v.set(sx * (PW / 2 + 0.25), sy * (PH / 2 + 0.25), 0.1))));
        const out = [[0, 0], [W, 0], [W, H], [0, H]];
        const L = Math.min(W, H) * 0.045;
        let d = "";
        cs.forEach(([x, y], i) => {
          const X = lerp(out[i][0], x, pk), Y = lerp(out[i][1], y, pk), sx = i === 0 || i === 3 ? 1 : -1, sy = i < 2 ? 1 : -1;
          d += `M${(X + sx * L).toFixed(1)} ${Y.toFixed(1)}H${X.toFixed(1)}V${(Y + sy * L).toFixed(1)}`;
        });
        brk.setAttribute("d", d); brk.style.opacity = Math.min(1, pk * 1.5);
      } else brk.style.opacity = 0;
      // the reading order: a line through the pockets, row by row, pricing each as it passes
      const rk = clamp((u - READ[0]) / (READ[1] - READ[0]));
      const pts = cards.map((c) => toScreen(page.localToWorld(v.set(c.slot[0], c.slot[1], 0.15))));
      trail.setAttribute("d", "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L"));
      trail.style.strokeDashoffset = (1 - rk).toFixed(4); trail.style.opacity = rk > 0 ? 1 - 0.6 * clamp((u - READ[1]) / 0.6) : 0;
      cards.forEach((c, i) => {
        const [x, y] = toScreen(page.localToWorld(v.set(c.slot[0], c.slot[1] - CH * 0.36, 0.2)));
        const s = chips[i]; s.style.left = x.toFixed(1) + "px"; s.style.top = y.toFixed(1) + "px";
        s.classList.toggle("in", rk >= i / (N - 1) - 0.001 && rk > 0);
      });
    },
  };
}

// ---------- "Every corner, measured." ----------
function gradeScene({ scene, gl, cfg, svg, labels, ready }) {
  const CH = 5.4;
  const card = makeCard(gl, cfg.card, CH, ready); scene.add(card.g);
  const CW = card.w;
  const tileGeo = new RoundedBoxGeometry(3.1, 1.9, 0.1, 6, 0.22), tfGeo = new THREE.PlaneGeometry(3.06, 1.86);
  async function tileTex(m) {
    const c = document.createElement("canvas"); c.width = 930; c.height = 558; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 558); g.addColorStop(0, "#16302f"); g.addColorStop(1, "#0b1817");
    rr(x, 0, 0, 930, 558, 64); x.fillStyle = g; x.fill();
    x.strokeStyle = "rgba(255,255,255,0.10)"; x.lineWidth = 4; rr(x, 2, 2, 926, 554, 62); x.stroke();
    x.fillStyle = "#c9d6d3"; x.font = `600 58px ${FONT}`; x.fillText(m.t, 64, 120);
    x.fillStyle = "#45d6c4"; x.font = `700 230px ${FONT}`; x.fillText(m.r, 58, 380);
    x.fillStyle = "#8fa3a0"; x.font = `500 46px ${FONT}`; x.fillText(`${m.front} ${m.f}  ·  ${m.back} ${m.b}`, 64, 486);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy();
    return t;
  }
  // where on the card each measure reads, in the card's own units
  const AT = [[-CW / 2 + 0.2, 0.0], [CW / 2 - 0.16, CH / 2 - 0.16], [-0.5, -CH / 2 + 0.07], [0.35, 1.0]];
  const tiles = cfg.rows.map((m) => {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(tileGeo, new THREE.MeshPhysicalMaterial({ color: 0x0e1d1c, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 }));
    const face = new THREE.Mesh(tfGeo, new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, toneMapped: false, opacity: 0 }));
    face.position.z = 0.052; g.add(slab, face); g.visible = false; scene.add(g);
    tileTex(m).then((t) => { face.material.map = t; face.material.opacity = 1; face.material.needsUpdate = true; ready(); });
    return g;
  });
  const threads = tiles.map(() => thread(svg));
  const rings = tiles.map(() => { const c = document.createElementNS(NS, "circle"); c.setAttribute("class", "iring"); svg.appendChild(c); return c; });
  const WIDE = [[-5.6, 1.35, -0.2, 0.2], [5.6, 1.35, -0.2, -0.2], [-5.6, -1.65, -0.2, 0.2], [5.6, -1.65, -0.2, -0.2]];
  const TALL = [[-1.75, 4.6, -0.8, 0.12], [1.75, 4.6, -0.8, -0.12], [-1.75, -5.15, -0.8, 0.12], [1.75, -5.15, -0.8, -0.12]];
  const DEAL = [2.0, 2.35, 2.62, 2.84], FLIGHT = 0.75, LINES = 3.3, PULL = 5.2, END = 7.4;
  const v = new THREE.Vector3();
  let isTall = false;

  return {
    world: [[34, 62, 72], [17, 33, 40], [7, 14, 17]], HEAD: [0.12, 0.7], DONE: 5.6, END,
    pose(u, tall, aspect) {
      isTall = tall;
      const e = expoOut(clamp((u - 0.35) / 1.3));
      card.g.position.set(0, lerp(-9, tall ? -0.25 : -0.15, e), lerp(-6, 0.8, e));
      card.g.rotation.set(lerp(0.9, -0.06, e) + Math.sin(u * 0.6) * 0.012, lerp(-2.4, 0.1, e) + Math.sin(u * 0.45) * 0.03, lerp(-0.3, 0, e));
      card.sheenMap.offset.set(0.45 - u * 0.09, 0.45 - u * 0.09);
      const slots = tall ? TALL : WIDE;
      tiles.forEach((g, i) => {
        const [sx, sy, sz, ry] = slots[i], f = clamp((u - DEAL[i]) / FLIGHT), k = expoOut(f);
        g.visible = u >= DEAL[i];
        g.position.set(lerp(0, sx, k), lerp(card.g.position.y, sy, k) + Math.sin(u * 0.7 + i * 1.3) * 0.04 * f, lerp(0.2, sz, k));
        g.rotation.set(lerp(-0.6, 0, k), lerp(0, ry, k), lerp(i % 2 ? -0.35 : 0.35, 0, k));
      });
      const need = tall ? Math.max(15.2 / 0.72, 7.4 / (0.92 * aspect)) : Math.max(8.2 / 0.58, 15.4 / (0.92 * aspect));
      const z = need / (2 * Math.tan(THREE.MathUtils.degToRad(14))) * lerp(1.1, 1, quintInOut(clamp((u - 0.4) / 6.5)));
      this.cam.position.set(lerp(1.4, -0.6, expoInOut(clamp(u / 7))), lerp(1.0, 0.3, expoInOut(clamp(u / 7))) + (tall ? 0.4 : 1.6), z);
      this.cam.lookAt(0, tall ? 0.15 : 1.25, 0);
    },
    focus(u, cam) {
      const pull = expoInOut(clamp((u - PULL) / 1.0));
      return { at: cam.position.distanceTo(card.g.position), aper: 420, max: isTall ? 0 : lerp(1.0, 2.2, pull) };   // on a phone the gather smeared the card
    },
    overlay(u, toScreen) {
      tiles.forEach((g, i) => {
        const k = expoOut(clamp((u - LINES - i * 0.32) / 0.8)), keep = 1 - 0.45 * clamp((u - PULL) / 0.8);
        const side = g.position.x < 0 ? 1 : -1;
        // from the tile's edge nearest the card to the spot it reads
        const a = toScreen(g.localToWorld(v.set(isTall ? 0 : side * 1.55, isTall ? (g.position.y > 0 ? -0.95 : 0.95) : 0, 0.06)));
        const b = toScreen(card.g.localToWorld(v.set(AT[i][0], AT[i][1], 0.02)));
        if (u < DEAL[i] + FLIGHT) threads[i].hide(); else threads[i].set(a[0], a[1], b[0], b[1], k, keep, 0.18);
        const rk = clamp((u - LINES - i * 0.32 - 0.6) / 0.5);
        rings[i].setAttribute("cx", b[0].toFixed(1)); rings[i].setAttribute("cy", b[1].toFixed(1));
        rings[i].setAttribute("r", (6 + 12 * expoOut(rk)).toFixed(1)); rings[i].style.opacity = rk > 0 ? keep * (1 - 0.4 * rk) : 0;
      });
    },
  };
}

const SCENES = {
  page: (ctx) => { const s = pageScene(ctx); s.cam = ctx.cam; return s; },
  grade: (ctx) => { const s = gradeScene(ctx); s.cam = ctx.cam; return s; },
};

// started last: SCENES (a const) must exist before start() reads it
for (const sec of document.querySelectorAll("section.xintro[data-intro]")) {
  try { start(sec); } catch (e) { sec.classList.remove("i-gl"); }
}
