// "Trade until it's level." — the community. Two collectors build two stacks, a sheet for each dollar; the right half of
// the headline climbs with the right-hand stack until the line runs straight across. Then the room: every pair in it is
// doing the same. The app weighs a trade in just this way. Cards and prices are real; the people are examples. (2026-12-23)
import { THREE, stage, lerp, span, smooth, inOut, out, settle, paperwork, drawn, CW, CH } from "./kit.js";

const sec = document.getElementById("turn");
if (sec) stage(sec, build);

function build(st) {
  const { gl, scene, cam, cfg } = st, DOLLAR = .0122, paper = paperwork(gl);
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  // the app's community room: near black, with the light coming from above in rose
  scene.background = drawn(4, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#17151a"); g.addColorStop(.42, "#0d0e11"); g.addColorStop(1, "#0b0d10"); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  scene.fog = new THREE.Fog(0x0b0d10, 32, 70);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.ShadowMaterial({ opacity: .62 })); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  const lamp = new THREE.DirectionalLight(0xfff6ee, 3), rose = new THREE.DirectionalLight(0xff8ab0, .45), sky = new THREE.HemisphereLight(0xf2f4f8, 0x22252a, .75);
  lamp.position.set(-9, 22, 15); rose.position.set(15, 3, -14); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 5; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .03;
  Object.assign(lamp.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 70 }); scene.add(lamp, rose, sky);

  // one pair: a card on the left, and on the right what it takes to match it
  const AT = [[0, 0], [-11.4, -8.5], [11.2, -7]], APART = 2.15;
  const pairs = cfg.pairs.map((pr, n) => {
    const g = new THREE.Group(); g.position.set(AT[n][0], 0, AT[n][1]); scene.add(g);
    const side = (s, x, first) => {
      let y = .03;
      const bands = s.cards.map((c, i) => {
        const high = c.usd * DOLLAR - (i ? .035 : 0), b = { ...c, y, high, pile: paper.pile(g, x, y, 0, high, n * 20 + i + (x > 0 ? 9 : 0)), card: paper.card(g, c.img, st.wake), x, tilt: (i % 2 ? -1 : 1) * .03 * i };
        if (n === 0) { b.tag = document.createElement("span"); b.tag.className = "ttag" + (first ? " left" : ""); b.tag.innerHTML = "<i></i><b></b>"; b.tag.children[0].textContent = c.name; b.tag.children[1].textContent = c.price; st.tags.appendChild(b.tag); }
        y += high + .035; return b;
      });
      const who = document.createElement("span"); who.className = "twho"; who.innerHTML = '<img alt="" width="52" height="52"><b></b><i></i>'; who.children[0].src = s.face; who.children[1].textContent = s.name; st.tags.appendChild(who);
      return { bands, x, who, tall: y, n };
    };
    return { g, n, l: side(pr.left, -APART, true), r: side(pr.right, APART, false) };
  });
  const hero = pairs[0], NS = "http://www.w3.org/2000/svg", line = document.createElementNS(NS, "path"); line.setAttribute("class", "t-line"); st.svg.appendChild(line);
  const [ha, hb] = sec.querySelectorAll(".thalf"), eye = new THREE.Vector3(), at = new THREE.Vector3(), p = new THREE.Vector3();
  const money = (v) => cfg.format.replace("{v}", v.toLocaleString(cfg.lang === "da" ? "da-DK" : "en-US", v % 1 > .004 && v % 1 < .996 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }));
  // when each card is put down, and how long its worth takes to count out
  const LAND = [[.0, .1], [.13, .3], [.33, .43], [.46, .52], [.55, .61]];

  function lay(s, i, from, to, u) {
    const b = s.bands[i], fly = out(span(u, from - .05, from + .012)), k = settle(span(u, from + .01, to)), side = Math.sign(s.x), way = s.n ? 0 : 1;
    b.card.visible = fly > 0; b.pile.set(b.high * k); b.now = b.high * k;
    b.card.position.set(b.x + (1 - fly) * side * 13 * way, b.y + b.now + (1 - fly) * (way ? 5 : 14) + .01, (1 - fly) * 5 * way); b.card.rotation.set((1 - fly) * .5, b.tilt + (1 - fly) * side * -.9, (1 - fly) * side * -.4);
    return fly > .98 ? b.y + b.now : 0;
  }

  return {
    still: .985,
    pose(u) {
      let top = 0; lay(hero.l, 0, -1, -.9, u);
      hero.r.bands.forEach((_, i) => { top = Math.max(top, lay(hero.r, i, ...LAND[i + 1], u)); });
      hero.top = top;
      pairs.slice(1).forEach((q, n) => { const a = .82 + n * .02, w0 = .77 + n * .02; q.g.visible = u > w0 - .05; lay(q.l, 0, w0, w0 + .07, u); q.r.bands.forEach((_, i) => { const m = q.r.bands.length, w = .13 / m; lay(q.r, i, a + i * w, a + i * w + w * .9, u); }); });
      pairs.forEach((q, n) => n && q.g.position.set(...(st.tall ? [n % 2 ? -1.6 : 1.6, 0, -14 * n] : [AT[n][0], 0, AT[n][1]])));
      const t = inOut(span(u, .7, .94)), sway = Math.sin(span(u, 0, .66) * Math.PI) * .1;
      const el = lerp(lerp(40, 23, smooth(span(u, .04, .6))), st.tall ? 40 : 30, t) * Math.PI / 180, az = sway + t * -.12;
      const far = st.tall ? lerp(54, 84, t) : lerp(23, 45, t);
      scene.fog.near = far * 1.25; scene.fog.far = far * 2.9;
      at.set(0, lerp(st.tall ? 2.7 : 2.9, st.tall ? 4 : 2.2, t), lerp(0, st.tall ? -9 : -3, t));
      eye.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(far); cam.position.copy(eye).add(at); cam.lookAt(at);
      cam.setViewOffset(st.W, st.H, 0, st.H * (st.tall ? lerp(-.05, .2, t) : lerp(-.05, .12, t)), st.W, st.H);
      sec.classList.toggle("w-done", u > .86); sec.classList.toggle("t-out", u > .72);
      return { focus: far, aper: 500, blur: 1.6 * t };
    },
    overlay(u, place) {
      const goal = hero.l.tall, z = CH / 2, yl = place(p.set(-APART, goal, z))[1], yr = place(p.set(APART, Math.max(.05, hero.top), z))[1];
      if (!st.tall) { ha.style.transform = `translateY(${yl.toFixed(1)}px) translateY(-108%)`; hb.style.transform = `translateY(${yr.toFixed(1)}px) translateY(-108%)`; }
      else ha.style.transform = hb.style.transform = "";
      // the line: under each half at its own height, and straight across once they meet
      const xl = place(p.set(-APART + CW / 2, goal, z))[0], xr = place(p.set(APART - CW / 2, Math.max(.05, hero.top), z))[0], k = inOut(span(u, .61, .66)), mid = lerp(xl, xr, k);
      line.setAttribute("d", `M0 ${yl}H${xl}` + (k > 0 ? `H${mid}` : "") + (hero.top ? `M${xr} ${yr}H${st.W}` : "")); line.style.opacity = 1 - span(u, .7, .75);
      for (const s of [hero.l, hero.r]) { const side = Math.sign(s.x); let last = yl - (st.tall ? 12 : 4);
        for (const b of [...s.bands].reverse()) {                                     // from the top down, never above the line and never on each other
          const [x] = place(p.set(s.x + side * (CW / 2 + .3), b.y + b.now / 2, z)), on = b.now > b.high * .4; let [, y] = place(p.set(s.x, b.y + b.now / 2, z));
          if (on) { y = Math.max(y, last + (st.tall ? 34 : 24)); last = y; }
          b.tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${side < 0 ? "-100%" : "0"},-50%)`; b.tag.classList.toggle("in", u < .72 && on); } }
      for (const q of pairs) for (const s of [q.l, q.r]) {
        s.who.classList.toggle("far", q.n > 0);
        const [x, y] = place(p.set(q.g.position.x + s.x, 0, q.g.position.z + z + .75)); s.who.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-10%) scale(${(q.n ? lerp(.6, .8, span(u, .7, .9)) : lerp(1, .8, span(u, .7, .9))).toFixed(3)})`;
        s.who.children[2].textContent = s.bands.some((b) => b.now > 0) ? money(s.bands.reduce((a, b) => a + (b.high ? b.usd * Math.min(1, Math.max(0, b.now / b.high)) : 0), 0)) : "";
        s.who.style.opacity = q.n ? span(u, .82, .9) : 1;
      }
    },
  };
}
