// CardCapture home, the opening (2026-12-24): twelve cards on a table in the dark, and the visitor holds the light.
// The card under the light lifts, is read and shows its price; one of them is worth most of the pile. Scrolling turns
// the lights on and puts the pile in order. Without WebGL, or with reduced motion, the same twelve cards stand in a
// plain grid with their prices (home.css, .hunt:not(.h-gl)).
// Units are inches: a card is 2.5 x 3.5. x is right, z is towards the visitor, y is up from the table.
import { THREE, reduce, clamp, lerp, span, smooth, inOut, out, settle, CW, CH, texture, drawn, cardGeometry } from "./kit.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const sec = document.getElementById("hunt");
if (sec && !reduce) { try { start(); } catch (e) { sec.classList.remove("h-gl"); console.warn(e); } }

function start() {
  const cfg = JSON.parse(sec.dataset.hunt), N = cfg.cards.length;
  const stick = sec.querySelector(".stick"), canvas = sec.querySelector(".hgl"), $ = (s) => sec.querySelector(s);
  const label = $(".hread"), L = { found: $(".hread .found"), name: $(".hread .nm"), print: $(".hread .pr"), price: $(".hread .usd") };
  const frame = $(".hframe path"), sweep = $(".hframe line"), chips = [...sec.querySelectorAll(".hchip")];
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  gl.toneMapping = THREE.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  sec.classList.add("h-gl");

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07090a);
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 200);

  // the table: a play mat's cloth, so the light has something to rake across
  const cloth = drawn(512, 512, (x, w, h) => {
    const im = x.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const px = i % w, py = i / w | 0, r = Math.sin(px * 127.1 + py * 311.7) * 43758.5453, n = (r - Math.floor(r)) * 30 + ((px + py) % 4 < 2 ? 14 : 0) + (py % 2 ? 6 : 0);
      im.data.set([176 + n, 180 + n, 178 + n, 255], i * 4);
    }
    x.putImageData(im, 0, 0);
  }, gl);
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(26, 26);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cloth, bumpMap: cloth, bumpScale: .6, color: 0x1d2a2b, roughness: 1, envMapIntensity: .35 }));
  mat.receiveShadow = true; scene.add(mat);

  const lamp = new THREE.SpotLight(0xfff6ea, 0, 0, .2, .55, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 5; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .02;
  scene.add(lamp, lamp.target);

  const leaf = cardGeometry(.035).rotateX(-Math.PI / 2), edge = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: .9 });
  const blank = drawn(2, 2, (x) => { x.fillStyle = "#fff"; x.fillRect(0, 0, 2, 2); });

  // Where they lie: [across, down] in the pile's own area (-1…1), turn in degrees. Later in `pile` lies on top.
  const WIDE = [[-.80, -.66, -17], [-.24, -.80, 9], [.33, -.62, -8], [.84, -.78, 21], [-.86, .06, 12], [-.33, .02, -24], [.22, .10, 15], [.76, .00, -11], [-.66, .78, -7], [-.10, .74, 19], [.44, .84, -19], [.90, .70, 8]];
  const TALL = [[-.70, -.84, -14], [.06, -.90, 10], [.78, -.76, -9], [-.80, -.24, 17], [-.04, -.30, -20], [.70, -.18, 13], [-.62, .34, -10], [.12, .30, 16], [.82, .42, -17], [-.78, .88, 9], [-.02, .86, -12], [.70, .94, 20]];
  const cards = cfg.cards.map((d, i) => {
    const face = new THREE.MeshStandardMaterial({ map: blank, color: 0x101414, roughness: .62, envMapIntensity: .8 });
    const mesh = new THREE.Mesh(leaf, [face, edge]); mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh);
    const c = { ...d, i, mesh, face, lift: 0, push: [0, 0], read: false, born: 0, home: null, k: 0 };
    texture(d.img, gl).then((t) => { face.map = t; face.color.set(0xffffff); c.ready = true; }, () => { c.ready = true; });
    return c;
  });
  const prize = cards[cfg.prize];
  const order = [...cards].sort((a, b) => b.usd - a.usd);      // the tidy pile: dearest first

  // seen at a slant while the pile is searched, straight from above once it stands in order
  function look(k) {
    const d = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(13)), a = THREE.MathUtils.degToRad(tall ? 12 : 17) * (1 - k);
    cam.up.set(0, 0, -1); cam.position.set(0, Math.cos(a) * d, Math.sin(a) * d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  }
  let W = 0, H = 0, tall = false, short = false, viewW = 1, viewH = 1, area = null;
  const money = (n) => cfg.format.replace("{v}", n.toLocaleString(cfg.lang === "da" ? "da-DK" : "en-US", { minimumFractionDigits: n < 100 && n % 1 ? 2 : 0, maximumFractionDigits: n < 100 && n % 1 ? 2 : 0 }));
  function fit() {
    const w = stick.clientWidth, h = stick.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h; tall = W / H < 1; short = tall && H < 700;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75)); gl.setSize(W, H, false);
    viewH = tall ? Math.max(9.4 / (W / H), 12) : Math.max(11.2, 15.4 / (W / H)); viewW = viewH * W / H;
    cam.aspect = W / H; cam.updateProjectionMatrix(); look(0);
    // the pile's area: right of the words on a wide screen, under them on a tall one
    area = tall ? { x: 0, z: viewH * .115, w: viewW * .40, h: viewH * .25 } : { x: viewW * .168, z: viewH * .03, w: viewW * .275, h: viewH * .36 };
    cards.forEach((c, i) => {
      const [x, y, r] = (tall ? TALL : WIDE)[c.at];
      c.home = { x: area.x + x * area.w, z: area.z + y * area.h, r: THREE.MathUtils.degToRad(-r), y: .02 + c.z * .038 };
    });
    const cols = 4, rows = N / cols, room = tall ? { x: 0, z: viewH * (short ? .075 : .10), w: viewW * .455, h: viewH * (short ? .265 : .245) } : { x: area.x, z: viewH * (H < 540 ? .075 : .035), w: area.w * 1.04, h: viewH * (H < 540 ? .385 : .43) };
    const gap = tall ? 1.1 : 1.16, foot = tall ? 1.25 : .9, s = Math.min(room.w * 2 / cols / (CW * gap), room.h * 2 / rows / (CH + foot), 1);
    order.forEach((c, i) => {
      c.tidy = { x: room.x + ((i % cols) - (cols - 1) / 2) * CW * gap * s, z: room.z - .2 + (Math.floor(i / cols) - (rows - 1) / 2) * (CH + foot) * s, s };
    });
    // the price tags are as wide as the cards they stand under; where that is too small to read, the currency is left to the headline
    const f = Math.min(13, (CW * gap * s * W / viewW - 15) / 5.3), bare = f < 10;
    chips.forEach((k, i) => { k.style.fontSize = `${bare ? 11 : f.toFixed(1)}px`; k.textContent = bare ? money(cards[i].usd).replace(/[^0-9.,]/g, "") : money(cards[i].usd); });
    frame.ownerSVGElement.setAttribute("viewBox", `0 0 ${W} ${H}`);
  }

  // ---------- who holds the light ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const light = { x: 0, z: 0, tx: 0, tz: 0 };
  let byHand = false, lastHand = -1e9, picked = null, pickedAt = 0, t0 = 0, u = 0, found = false, seen = 0, total = 0, prev = 0;
  const aim = (cx, cy) => {
    const r = stick.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2); ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(floor, hit)) { light.tx = hit.x; light.tz = hit.z; byHand = true; lastHand = performance.now(); sec.classList.add("h-held"); }
  };
  stick.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch" || e.isPrimary) aim(e.clientX, e.clientY); });
  stick.addEventListener("pointerdown", (e) => aim(e.clientX, e.clientY));
  const inside = (c, x, z, m) => { const h = c.home, a = h.r, dx = x - h.x, dz = z - h.z, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); return Math.abs(lx) < CW / 2 + m && Math.abs(lz) < CH / 2 + m; };
  const under = (x, z) => {
    if (picked && inside(picked, x, z, -.25)) return picked;
    let best = null; for (const c of cards) if (c.ready && inside(c, x, z, 0) && (!best || c.z > best.z)) best = c;
    return best;
  };

  // ---------- drawing ----------
  const v = new THREE.Vector3(), to = new THREE.Vector3(), beam = new THREE.Vector3(), qFlat = new THREE.Quaternion(), qHeld = new THREE.Quaternion(), eu = new THREE.Euler();
  const place = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * CW / 2, .035, b * CH / 2));
  const onScreen = (m) => corner.map((p) => { v.copy(p).applyMatrix4(m.matrixWorld).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; });
  const whole = (n) => cfg.format.replace("{v}", n.toLocaleString(cfg.lang === "da" ? "da-DK" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const nEl = $("[data-n]"), sumEl = $("[data-sum]");
  let sum = 0, fr = null;

  function read(c) {
    if (c.read) return;
    c.read = true; seen++; total += c.usd; nEl.textContent = seen;
    if (c === prize) { found = true; sec.classList.add("h-found"); }
  }

  function frameAt(now) {
    const dt = Math.min(.05, (now - prev) / 1000 || .016); prev = now;
    fit();
    const k = (rate) => 1 - Math.exp(-rate * dt);
    const age = (now - t0) / 1000;
    // scroll: the light finds the prize by itself, then the room is lit and the pile is put in order
    const r = sec.getBoundingClientRect(), goal = clamp(-r.top / Math.max(1, r.height - innerHeight));
    u += (goal - u) * k(9); if (Math.abs(goal - u) < .0005) u = goal;
    const show = u > .05 && u < .34, lit = smooth(span(u, .32, .52)), tidy = span(u, .36, .80); look(inOut(span(u, .36, .74)));

    if (show) { light.tx = prize.home.x; light.tz = prize.home.z; }
    else if (now - lastHand > 7000 || !byHand) {                 // nobody holds it: it wanders from card to card, and never to the prize
      const walk = cfg.walk, leg = 2.6, q = Math.max(0, age - 1.5) / leg, i = Math.floor(q), a = cards[walk[i % walk.length]];
      light.tx = a.home.x + Math.sin(now / 900) * .16; light.tz = a.home.z + Math.cos(now / 1100) * .16;
    }
    light.x += (light.tx - light.x) * k(byHand && !show ? 16 : 4.2); light.z += (light.tz - light.z) * k(byHand && !show ? 16 : 4.2);

    const want = lit > .02 || age < 1.3 ? null : under(light.x, light.z);
    if (want !== picked) { picked = want; pickedAt = now; if (want) { L.found.textContent = want.game; L.name.textContent = want.name; L.print.textContent = want.print; label.classList.toggle("big", want === prize); } }
    const held = picked ? (now - pickedAt) / 1000 : 0, scan = span(held, .22, .62);
    if (picked && held > .62) read(picked);

    // the lamp: a hand's light over the table, narrow on a card, wide when the room is lit
    const on = smooth(span(age, .15, 1.1)), tight = picked ? .098 : .15, wideA = Math.atan(Math.max(viewW, viewH) * .72 / 26);
    // it follows a lifted card up from the table, so the card stays in the light and the rest falls into the dark
    beam.set(light.x, 0, light.z); if (picked) beam.lerp(picked.mesh.position, picked.lift);
    beam.lerp(to.set(area.x, 0, area.z), lit); lamp.target.position.copy(beam);
    lamp.position.set(beam.x - 5, beam.y + 26, beam.z + lerp(1, -4, lit));
    const ang = lerp((tall ? 1.05 : 1) * tight, wideA, inOut(lit)); lamp.angle += (ang - lamp.angle) * (lit > 0 ? 1 : k(10)); lamp.penumbra = lerp(.6, .95, lit);
    lamp.intensity = on * lerp(4.6, 2.9, lit);
    scene.environmentIntensity = on * lerp(.045, .16, lit);

    cards.forEach((c, i) => {
      // dealt onto the table as the page opens
      const deal = span(age, .1 + c.z * .07, .75 + c.z * .07); c.mesh.visible = c.ready && deal > 0;
      const h = c.home, isP = c === picked;
      c.lift += ((isP ? 1 : 0) - c.lift) * k(isP ? 8 : 6.5);
      // its neighbours make room
      let px = 0, pz = 0;
      if (picked && !isP) { const dx = h.x - picked.home.x, dz = h.z - picked.home.z, d = Math.hypot(dx, dz) || 1, f = Math.max(0, 1 - d / 4.6) * .8; px = dx / d * f; pz = dz / d * f; }
      c.push[0] += (px - c.push[0]) * k(7); c.push[1] += (pz - c.push[1]) * k(7);
      const e = c.lift, L1 = out(deal);
      const tu = inOut(clamp(tidy * 1.55 - order.indexOf(c) * .05)), arc = Math.sin(Math.PI * tu) * (1.2 + c.z * .12);
      let x = h.x + c.push[0], z = h.z + c.push[1], y = h.y + (1 - L1) * 7;
      x = lerp(lerp(x + (1 - L1) * (tall ? 2 : 6), x, L1), c.tidy.x, tu); z = lerp(z + (1 - L1) * 9, c.tidy.z, tu); y = lerp(y, .03, tu) + arc;
      to.set(lerp(x, area.x, tall ? .72 : .16), .4, tall ? lerp(z, area.z - area.h * .56, .86) : lerp(z, area.z + .3, .42)).lerp(cam.position, tall ? (short ? .36 : .46) : .32);
      c.mesh.position.set(lerp(x, to.x, e), lerp(y, to.y, e), lerp(z, to.z, e));
      eu.set(0, lerp(h.r + (1 - L1) * 1.6, 0, tu), 0); qFlat.setFromEuler(eu);
      // held up to the eye, and turned a little by the hand that holds the light
      const nx = clamp((light.x - h.x) / CW, -.6, .6), nz = clamp((light.z - h.z) / CH, -.6, .6);
      eu.set((tall ? .2 : .29) + nz * .34 + Math.sin(now / 1300) * .025, 0, -nx * .42 + Math.sin(now / 1700) * .03); qHeld.setFromEuler(eu);
      c.mesh.quaternion.slerpQuaternions(qFlat, qHeld, e);
      const s = lerp(1, c.tidy.s, tu); c.mesh.scale.set(s, 1, s);
    });
    scene.updateMatrixWorld(); gl.render(scene, cam);

    // the viewfinder: loose around the light, closed on the card it finds
    const pc = picked ? onScreen(picked.mesh) : null, lk = pc ? out(span(held, .05, .42)) : 0;
    const c0 = place(light.x, 0, light.z), px1 = W / viewW, hw = CW * .56 * px1, hh = CH * .56 * px1;
    const loose = [[c0[0] - hw, c0[1] - hh], [c0[0] + hw, c0[1] - hh], [c0[0] + hw, c0[1] + hh], [c0[0] - hw, c0[1] + hh]];
    let q = loose;
    if (pc) { const xs = pc.map((p) => p[0]), ys = pc.map((p) => p[1]), m = 11, bx = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m]; q = [[bx[0], bx[1]], [bx[2], bx[1]], [bx[2], bx[3]], [bx[0], bx[3]]]; }
    if (!fr) fr = q.map((p) => [...p]);
    fr.forEach((p, i) => { p[0] += (q[i][0] - p[0]) * k(18); p[1] += (q[i][1] - p[1]) * k(18); });
    const len = Math.min(fr[1][0] - fr[0][0], fr[3][1] - fr[0][1]) * .15, dir = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    frame.setAttribute("d", fr.map((p, i) => `M${(p[0] + dir[i][0] * len).toFixed(1)} ${p[1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}L${p[0].toFixed(1)} ${(p[1] + dir[i][1] * len).toFixed(1)}`).join(""));
    frame.style.opacity = (span(age, 1, 1.5) * (1 - span(u, .3, .36)) * lerp(.5, 1, lk)).toFixed(3);
    if (scan > 0 && scan < 1 && pc) {
      const yy = lerp(fr[0][1] + 11, fr[3][1] - 11, smooth(scan));
      sweep.setAttribute("x1", fr[0][0] + 11); sweep.setAttribute("x2", fr[1][0] - 11); sweep.setAttribute("y1", yy); sweep.setAttribute("y2", yy); sweep.style.opacity = Math.sin(Math.PI * scan).toFixed(3);
    } else sweep.style.opacity = 0;

    // what it read
    const lv = picked ? smooth(span(held, .5, .78)) : 0;
    if (picked) L.price.textContent = money(held > 1.05 ? picked.usd : Math.max(1, Math.round(picked.usd * out(span(held, .5, 1.05)))));
    if (pc && !tall) {
      const lw = label.offsetWidth, right = fr[1][0] + 26, side = right + lw < W - 16 ? right : fr[0][0] - 26 - lw;
      label.style.transform = `translate3d(${side.toFixed(1)}px, ${clamp((fr[0][1] + fr[3][1]) / 2 - label.offsetHeight / 2, 80, H - label.offsetHeight - 20).toFixed(1)}px, 0)`;
      label.classList.toggle("left", side < right);
    } else if (tall) label.style.transform = "";
    label.style.opacity = lv.toFixed(3);

    // the price stays with a card that has been read; in the end every card has one
    cards.forEach((c, i) => {
      const o = Math.max(c.read ? (1 - clamp(c.lift * 3)) * span(now - (c.freed ||= now), 0, 300) * (1 - span(tidy, 0, .1)) * (picked ? 0 : 1) : 0, smooth(span(tidy, .82, 1)));
      if (c === picked) c.freed = 0;
      chips[i].style.opacity = o.toFixed(3);
      if (o > 0) { const p = place(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z + CH / 2 * c.mesh.scale.z * (tidy > .5 ? 1 : .0)); chips[i].style.transform = `translate(-50%, ${tidy > .5 ? "8px" : "-50%"}) translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`; }
    });
    const aimSum = tidy > .5 ? cfg.total : total; sum += (aimSum - sum) * k(14); if (Math.abs(aimSum - sum) < .01) sum = aimSum;
    sumEl.textContent = whole(sum); nEl.textContent = tidy > .5 ? N : seen;
    sec.classList.toggle("h-tidy", u > .5); sec.classList.toggle("h-lit", u > .33); sec.classList.toggle("h-moved", u > .02);
  }

  let raf = 0, near = true;
  const loop = (now) => { raf = near && !document.hidden ? requestAnimationFrame(loop) : 0; frameAt(now); };
  const wake = () => { if (!raf && near && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { near = e.isIntersecting; wake(); }).observe(sec);
  document.addEventListener("visibilitychange", wake);
  fit(); light.x = light.tx = area.x; light.z = light.tz = area.z;
  // dealt when the first cards have their pictures, or after two seconds whatever the line is like
  const wait = performance.now(), begin = () => { if (cards.filter((c) => c.ready).length >= 8 || performance.now() - wait > 2000) { t0 = performance.now(); sec.classList.add("h-ready"); wake(); } else setTimeout(begin, 40); };
  t0 = 1e12; begin();
  if (new URLSearchParams(location.search).has("hunt")) window.__hunt = { cards, light, aim, place, state: () => ({ picked: picked?.name, seen, total, found, u }) };   // for the screenshots
}
