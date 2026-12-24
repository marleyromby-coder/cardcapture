// The stage the home page's 3D chapters share (2026-12-23): a pinned section whose scroll runs u from 0 to 1.
// The renderer is made when the section is near, drawn only while it is on screen, and let go of nothing in between.
// Every chapter speaks one language: height is value (the waterline of the year, the stacks here).
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeDof } from "./dof.js";

export { THREE };
export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const span = (u, a, b) => clamp((u - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const inOut = (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const out = (t) => 1 - (1 - t) ** 4;
export const settle = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-7 * t) * Math.cos(9 * t));   // lands with one small overshoot
export const CW = 2.5, CH = 3.5;                                                                    // a card, in inches

// Pictures are decoded off the main thread, shared between the chapters, and sent to the graphics card one per frame.
const bitmaps = new Map();
const bitmap = (src) => { if (!bitmaps.has(src)) bitmaps.set(src, fetch(src).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: "flipY", premultiplyAlpha: "none" }))); return bitmaps.get(src); };
let upload = Promise.resolve();
const turnOf = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
export async function texture(src, gl) {
  const t = new THREE.Texture(await bitmap(src));
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
  upload = upload.then(turnOf).then(() => gl.initTexture(t)); await upload;
  return t;
}
export function drawn(w, h, paint, gl) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (gl) t.anisotropy = gl.capabilities.getMaxAnisotropy();
  return t;
}
/// A card's outline, extruded: group 0 is the two faces (0–1 across the card), group 1 the cut edge.
export function cardGeometry(depth, w = CW, h = CH, r = .125) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getZ(i)) > .5) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
    else uv.setXY(i, Math.abs(n.getX(i)) > .7 ? p.getY(i) / w : p.getX(i) / w, p.getZ(i) / depth);
  }
  return g;
}

/// The stacks: packs of paper, each laid down by hand, a hair out of line with the one under it. One sheet for each dollar.
export const PACK = .1;
export function paperwork(gl) {
  const cutT = drawn(16, 256, (x, w, h) => {
    for (let y = 0; y < h; y++) { const g = 226 + Math.sin(y * 1.9) * 16 + Math.sin(y * .43) * 12 + (y % 5 === 0 ? -46 : 0); x.fillStyle = `rgb(${g},${g - 3},${g - 9})`; x.fillRect(0, y, w, 1); }
  }, gl);
  const blank = drawn(2, 2, (x) => { x.fillStyle = "#fff"; x.fillRect(0, 0, 2, 2); });   // so the picture can be swapped in without a new shader
  const top = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: .9 }), cut = new THREE.MeshStandardMaterial({ map: cutT, roughness: .9 });
  const pack = cardGeometry(PACK * .96).rotateX(-Math.PI / 2), leaf = cardGeometry(.035).rotateX(-Math.PI / 2);
  return {
    top, cut,
    /// `high` tall, standing on (x, y, z); `set(h)` shows as much of it as has been counted out.
    pile(parent, x, y, z, high, seed) {
      const n = Math.floor(high / PACK); if (!n) return { set() {} };
      const mesh = new THREE.InstancedMesh(pack, [top, cut], n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
      for (let k = 0; k < n; k++) {
        const a = Math.sin(k * 12.9898 + seed * 7) * 43758.5453, b = Math.sin(k * 78.233 + seed * 3) * 12543.123, ra = a - Math.floor(a) - .5, rb = b - Math.floor(b) - .5;
        q.setFromAxisAngle(up, ra * .016); m.compose(new THREE.Vector3(x + ra * .035, y + k * PACK, z + rb * .035), q, one); mesh.setMatrixAt(k, m);
      }
      mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.frustumCulled = false; parent.add(mesh);
      return { set(h) { mesh.count = Math.min(n, Math.max(0, Math.floor(h / PACK + .001))); } };
    },
    /// The card itself, face up.
    card(parent, src, wake) {
      const face = new THREE.MeshStandardMaterial({ color: 0x2a2f32, roughness: .42, map: blank }), mesh = new THREE.Mesh(leaf, [face, top]);
      mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh);
      texture(src, gl).then((t) => { face.map = t; face.color.set(0xffffff); wake(); }, () => {});
      return mesh;
    },
  };
}

export function stage(sec, build) {
  const cfg = JSON.parse(sec.dataset.world), stick = sec.querySelector(".wstick"), canvas = sec.querySelector(".wgl");
  if (!reduce) sec.classList.add("w-on");   // reduced motion: one screen, the finished picture. Otherwise its full height from the start, so nothing on the page moves later
  let st = null, W = 0, H = 0, cur = null, raf = 0, near = false, dirty = true;

  function open() {
    const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    gl.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .05, 300);
    const env = (k) => { scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = k; };
    st = { gl, scene, cam, cfg, sec, env, post: null, wake: () => { dirty = true; queue(); },
           svg: sec.querySelector(".wsvg"), tags: sec.querySelector(".wtags") };
    st.world = build(st); st.ready = false;
    fit(); st.world.pose(target(), st); st.gl.compileAsync(st.scene, st.cam).then(() => { st.ready = true; sec.classList.add("w-ready"); st.wake(); });
  }
  function fit() {
    const w = stick.clientWidth, h = stick.clientHeight;
    if (w === W && h === H) return false;
    W = w; H = h; st.tall = W / H < 1.05; st.W = W; st.H = H;
    const pr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.5);
    st.gl.setPixelRatio(pr); st.gl.setSize(W, H, false);
    st.cam.aspect = W / H; st.cam.updateProjectionMatrix();
    if (!st.post) st.post = makeDof(st.gl, st.scene, st.cam, W * pr, H * pr);
    st.post.setSize(W, H); st.svg?.setAttribute("viewBox", `0 0 ${W} ${H}`);
    return true;
  }
  const v = new THREE.Vector3();
  const place = (p) => { v.copy(p).project(st.cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };
  function draw(u) {
    const f = st.world.pose(u, st) || {};
    st.scene.updateMatrixWorld(); st.cam.updateMatrixWorld();
    const s = H * st.gl.getPixelRatio() / 1080, d = st.post.dof;
    d.focus = f.focus ?? 30; d.aper = (f.aper ?? 0) * s; d.maxCoc = (f.blur ?? 0) * s;
    st.post.composer.render();
    st.world.overlay?.(u, place, st);
    stick.style.setProperty("--u", u.toFixed(4));
  }
  const target = () => { const r = sec.getBoundingClientRect(); return reduce ? (st.world.still ?? 1) : clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  function tick() {
    raf = 0; if (!st || !st.ready || !near) return;
    const t = target(), sized = fit(), next = cur === null || reduce ? t : cur + (t - cur) * .13, moving = Math.abs(t - next) > .0003;
    if (sized || dirty || next !== cur) { cur = moving ? next : t; dirty = false; draw(cur); }
    if (moving) queue();
  }
  function queue() { if (!raf && near) raf = requestAnimationFrame(tick); }
  addEventListener("scroll", queue, { passive: true }); addEventListener("resize", queue);
  new IntersectionObserver(([e]) => {
    near = e.isIntersecting;   // made more than a screen ahead, so the work is over before it is seen
    if (near && !st) { try { open(); } catch (err) { near = false; sec.classList.replace("w-on", "w-flat"); console.warn(err); return; } }
    queue();
  }, { rootMargin: "120% 0px" }).observe(sec);
}
