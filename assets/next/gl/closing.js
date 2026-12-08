// CardCapture home, the closing fan (2026-12-08): when the last section arrives, five cards are dealt into a fan,
// faster and faster, the middle one last and heaviest (the film's deck deal), as lacquered slabs the room's light
// slides across; afterwards the fan follows the pointer a little. The DOM fan stays as the fallback.
// three.js (MIT, assets/gl/LICENSE). No requests beyond this site's own files.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

function shineTexture() {
  // a narrow foil shine: a soft band of teal, violet, white, pink and gold that slides across the card. It adds
  // colour, never a wash of light (the old lacquer mirrored the room and could blind a card; Marley 12-08)
  const c = document.createElement("canvas"); c.width = 512; c.height = 512;
  const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0.0, "rgba(255,255,255,0)"); g.addColorStop(0.40, "rgba(255,255,255,0)");
  g.addColorStop(0.445, "rgba(110,235,220,0.32)"); g.addColorStop(0.475, "rgba(190,175,255,0.5)"); g.addColorStop(0.5, "rgba(255,255,255,0.55)");
  g.addColorStop(0.525, "rgba(255,170,215,0.5)"); g.addColorStop(0.555, "rgba(255,215,140,0.3)");
  g.addColorStop(0.60, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  return new THREE.CanvasTexture(c);
}
const fan = document.querySelector(".closing .cfan");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

if (fan) { try { start(); } catch (e) { /* the DOM fan stays */ } }

function start() {
  let W = 0, H = 0, t0 = null, raf = 0, visible = false, ptr = [0, 0];
  const imgs = [...fan.querySelectorAll("img")];
  const canvas = document.createElement("canvas"); canvas.className = "cgl"; canvas.setAttribute("aria-hidden", "true");
  fan.appendChild(canvas);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.setClearColor(0, 0); gl.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const cam = new THREE.PerspectiveCamera(24, 2, 1, 100);
  const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(-4, 6, 8); scene.add(key);

  const mc = document.createElement("canvas"); mc.width = 716; mc.height = 1000;
  const mx = mc.getContext("2d"); mx.fillStyle = "#fff"; mx.beginPath(); mx.roundRect(0, 0, 716, 1000, 33); mx.fill();
  const mask = new THREE.CanvasTexture(mc);
  const body = new RoundedBoxGeometry(0.716, 1, 0.012, 4, 0.03), faceGeo = new THREE.PlaneGeometry(0.716, 1);
  const edge = new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.45, metalness: 0.2 });
  const N = imgs.length, mid = (N - 1) / 2;
  // dealt outside-in, the intervals shrinking; the middle card last
  const order = [0, N - 1, 1, N - 2, Math.floor(mid)], DEAL = [0.0, 0.26, 0.47, 0.63, 0.78], FLIGHT = 0.75;
  const cards = imgs.map((img, i) => {
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const ok = () => { tex.needsUpdate = true; queue(); };
    if (img.complete && img.naturalWidth) ok(); else img.addEventListener("load", ok, { once: true });
    if (img.loading === "lazy") img.loading = "eager";
    const g = new THREE.Group(), pivot = new THREE.Group();
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex, alphaMap: mask, alphaTest: 0.5, toneMapped: false }));
    face.position.z = 0.0062;
    // a foil shine instead of a lacquer (the lacquer mirrored the room and could blind a card)
    const sheenMap = shineTexture(); sheenMap.repeat.set(0.5, 0.5);
    const sheen = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: sheenMap, alphaMap: mask, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sheen.position.z = 0.0066;
    g.add(new THREE.Mesh(body, edge), face, sheen);
    g.position.y = 0.62;            // fanned around a point below the cards, like a hand of cards
    pivot.add(g); scene.add(pivot);
    const k = i - mid, dim = 1 - Math.abs(k) * 0.2;
    face.material.color.setScalar(dim);
    return { pivot, g, k, sheenMap, at: DEAL[order.indexOf(i)] };
  });

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.position.set(0, 0.42, 4.1); cam.lookAt(0, 0.42, 0); cam.updateProjectionMatrix();
  };
  function draw() {
    raf = 0; if (!visible) return;
    resize();
    const now = performance.now() / 1000;
    if (t0 === null) t0 = now;
    const t = reduce ? 9 : now - t0;
    cards.forEach((c) => {
      const f = clamp((t - c.at) / FLIGHT), e = expoOut(f), hero = c.k === 0;
      const land = clamp((t - c.at - FLIGHT * 0.5) / 0.3), press = 1 - (hero ? 0.05 : 0.03) * Math.sin(Math.PI * land);
      c.pivot.rotation.z = lerp(c.k * 0.05, -c.k * 0.21, e) + ptr[0] * -0.03 * e;
      c.pivot.position.set(0, lerp(-1.4, 0, e), Math.abs(c.k) * -0.02 + (hero ? 0.03 : 0));
      c.g.rotation.set(lerp(-0.9, 0, e) + ptr[1] * 0.06 * e + Math.sin(t * 0.5 + c.k) * 0.02 * e,
        lerp(c.k * 0.4, 0, e) + ptr[0] * 0.12 * e + Math.sin(t * 0.4 + c.k * 2) * 0.05 * e, 0);
      c.g.scale.setScalar(press * (hero ? 1.06 : 1));
      c.g.visible = t >= c.at;
    });
    cards.forEach((c) => { const o = 0.3 - c.g.rotation.y * 0.9 - c.pivot.rotation.z * 0.6 + Math.sin(t * 0.22 + c.k) * 0.3; c.sheenMap.offset.set(o, o); });
    gl.render(scene, cam);
    fan.classList.add("gl-on");
    if (!reduce) queue();
  }
  function queue() { if (!raf && visible) raf = requestAnimationFrame(draw); }
  fan.closest(".closing").addEventListener("pointermove", (ev) => {
    if (ev.pointerType === "touch") return;
    ptr = [(ev.clientX / innerWidth - 0.5) * 2, (ev.clientY / innerHeight - 0.5) * 2];
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; queue(); }, { threshold: 0.35 }).observe(fan);
}
