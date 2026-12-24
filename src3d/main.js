import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildGeometry, buildOil } from "./parts.js";
import { GROUPS, PARTS, STEPS } from "./data.js";

const $ = id => document.getElementById(id), N = STEPS.length, IDS = Object.keys(PARTS);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = x => x * x * (3 - 2 * x);
const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const LOOK = { // color, metalness, roughness, clearcoat
  red: [0x99120e, 0.05, 0.4, 0.7], black: [0x24272a, 0.55, 0.5, 0], steel: [0x9aa1a7, 0.95, 0.34, 0], chrome: [0xe4e8eb, 1, 0.09, 0], zinc: [0xb9bdb8, 0.9, 0.36, 0],
  brass: [0xc79a45, 1, 0.28, 0], copper: [0xb8693f, 1, 0.34, 0], spring: [0x6d757c, 0.95, 0.3, 0], rubber: [0x17191b, 0, 0.72, 0], seal: [0x2f6fa8, 0, 0.45, 0.2], nylon: [0xe9e4d4, 0, 0.5, 0], fiber: [0x8a4a32, 0, 0.85, 0] };
const SOLID = ["ballDel", "ballIn", "ballRel", "ballOv", "springDel", "springIn", "springOv", "plunger", "pinBase", "pinPivot", "pinPump", "clipBase", "clipPivot", "clipPump", "screw", "release", "screwOv", "plugOv", "handleA", "handleB", "grip"];

let renderer;
function start() {
  const canvas = $("view");
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false }); }
  catch (e) { $("load").textContent = "This page needs WebGL 2 for the 3D view. Use a current version of Chrome, Edge, Firefox or Safari."; return; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.72;
  const cam = new THREE.PerspectiveCamera(28, 1, 10, 6000), ctl = new OrbitControls(cam, canvas);
  ctl.enableDamping = false; ctl.minDistance = 90; ctl.maxDistance = 2600; ctl.maxPolarAngle = Math.PI * 0.93; ctl.zoomToCursor = true;
  const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(260, 620, 420); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -420, right: 620, top: 520, bottom: -300, near: 50, far: 1700 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.ShadowMaterial({ opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.2; floor.receiveShadow = true; scene.add(floor);

  /* ---- parts ---- */
  const G = buildGeometry(), plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), part = {};
  const face = (hex, k) => { // the cut face: the inside of the far wall, drawn flat with hatching
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.28), side: THREE.BackSide, clippingPlanes: [plane], toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <dithering_fragment>", "float h=mod(gl_FragCoord.x" + (k % 2 ? "+" : "-") + "gl_FragCoord.y," + (k % 3 ? "13.0" : "18.0") + "); if(h<1.6) gl_FragColor.rgb*=0.62;"); };
    m.customProgramCacheKey = () => "hatch" + (k % 6); return m; };
  IDS.forEach((id, k) => {
    const c = LOOK[PARTS[id][2]], mat = new THREE.MeshPhysicalMaterial({ color: c[0], metalness: c[1], roughness: c[2], clearcoat: c[3], clearcoatRoughness: 0.25 });
    const g = G[id]; g.computeBoundingBox(); const ctr = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-ctr.x, -ctr.y, -ctr.z);
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.id = id;
    const grp = new THREE.Group(); grp.add(mesh); scene.add(grp);
    const p = part[id] = { id, grp, mesh, mat, ctr, hidden: false, size: g.boundingBox.getSize(new THREE.Vector3()), cut: null };
    if (!SOLID.includes(id)) { p.cut = new THREE.Mesh(g, face(c[0], k)); p.cut.visible = false; grp.add(p.cut); }
  });
  { // name plate on the reservoir tube
    const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 640; const x = cv.getContext("2d");
    x.fillStyle = "#f4f1e8"; x.fillRect(0, 0, 1024, 640); x.strokeStyle = "#1b2023"; x.lineWidth = 12; x.strokeRect(22, 22, 980, 596); x.fillStyle = "#1b2023"; x.fillRect(22, 22, 980, 130);
    x.textAlign = "center"; x.fillStyle = "#ffffff"; x.font = "bold 74px Arial, sans-serif"; x.fillText("HYDRAULIC JACK", 512, 113);
    x.fillStyle = "#1b2023"; x.font = "bold 170px Arial, sans-serif"; x.fillText("2 TON", 512, 325); x.font = "44px Arial, sans-serif"; x.fillText("Rated load 4,000 lb (17.8 kN)", 512, 398);
    x.fillStyle = "#b3201b"; x.font = "bold 46px Arial, sans-serif"; x.fillText("Never work under a load", 512, 490); x.fillText("held only by a jack", 512, 548);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const g = new THREE.CylinderGeometry(42.12, 42.12, 44, 40, 1, true, -0.82, 1.64), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 }));
    const r = part.reservoir; m.position.set(-r.ctr.x, 92 - r.ctr.y, -r.ctr.z); m.receiveShadow = true; m.userData.id = "reservoir"; r.grp.add(m); r.plate = m;
  }
  const oil = buildOil(), oilMesh = {};
  const oilMat = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.82, depthWrite: true, clippingPlanes: [] });
  for (const [k, c] of [["tank", 0xf5c231], ["low", 0xf5c231], ["high", 0x2fd98a]]) { oilMesh[k] = new THREE.Mesh(oil[k], oilMat(c)); oilMesh[k].visible = false; scene.add(oilMesh[k]); }

  /* ---- state ---- */
  const prog = STEPS.map(() => 0); let target = 0, pos = 0, mode = "step", explode = 0, dir = 1, play = 0;
  let theta = 0, ramUp = 0, pumping = 0, strokes = 0, cutOn = false, oilOn = false, sel = null, hover = null, only = null, dirty = true;
  const tmpQ = new THREE.Quaternion(), AX = { y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  const MECH = ["socket", "handleA", "handleB", "grip"];

  function along(w, f, out) { // point at fraction f of a path from the origin through w
    let L = 0, a = [0, 0, 0]; const s = w.map(b => { const d = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2), r = [a, b, d]; L += d; a = b; return r; });
    let q = f * L; for (const [u, v, d] of s) { if (q <= d || v === w[w.length - 1]) { const t = d ? Math.min(1, q / d) : 1; for (let i = 0; i < 3; i++) out[i] += u[i] + (v[i] - u[i]) * t; return; } q -= d; }
  }
  function place() {
    // linkage: the plunger moves straight, the links swing
    const c = Math.cos(theta), s = Math.sin(theta), px = 91 - 35 * c, py = 52 + Math.sqrt(52 * 52 - (px - 56) ** 2), lift = py + 35 * s - 104, sw = -Math.asin((px - 56) / 52);
    const off = {}, ang = {}; IDS.forEach(id => { off[id] = [0, 0, 0]; ang[id] = 0; });
    STEPS.forEach((st, i) => { if (prog[i] > 0) st.m.forEach(m => { const f = ease(clamp((prog[i] - m[2]) / (m[3] - m[2]), 0, 1)); if (f > 0) m[0].forEach(id => { along(m[1], f, off[id]); if (m[4]) { ang[id] += m[4] * f * Math.PI * 2; } }); }); });
    IDS.forEach(id => {
      const p = part[id], g = p.grp, o = off[id]; let x = p.ctr.x, y = p.ctr.y, z = p.ctr.z; g.quaternion.identity();
      if (MECH.includes(id) || id === "pinPivot" || id === "clipPivot") { const dx = x - 56, dy = y - 104; x = px + dx * c - dy * s; y = py + dx * s + dy * c; if (MECH.includes(id)) g.quaternion.setFromAxisAngle(AX.z, theta); }
      else if (id === "linkF" || id === "linkB") { const dy = y - 52; x = 56 - dy * Math.sin(sw); y = 52 + dy * Math.cos(sw); g.quaternion.setFromAxisAngle(AX.z, sw); }
      else if (id === "plunger" || id === "pinPump" || id === "clipPump") y += lift;
      else if (["ram", "ucup", "backup", "screw"].includes(id)) y += ramUp;
      if (id === "ballIn" && ballState > 0) y += 1.6; if (id === "ballDel" && ballState < 0) y += 1.6;
      if (ang[id]) { const ax = ["release", "oringRel", "plugOv", "screwOv"].includes(id) ? AX.z : AX.y; g.quaternion.premultiply(tmpQ.setFromAxisAngle(ax, ang[id])); }
      g.position.set(x + o[0], y + o[1], z + o[2]);
    });
  }
  let ballState = 0, side = false;
  const total = () => prog.reduce((a, b) => a + b, 0), together = () => total() < 1e-4;

  function looks() {
    const oilNow = oilOn;
    IDS.forEach(id => {
      const p = part[id], on = sel === id || hover === id, see = !p.hidden && (!only || only === id);
      p.grp.visible = see && !(cutOn && together() && !only && (side ? plane.constant < 46 && LINKAGE.includes(id) || plane.constant < 80 && PUMP.includes(id) : plane.constant < 22 && ["release", "oringRel", "ballRel"].includes(id))); const ghost = oilNow && (id === "base" || (together() && (id === "reservoir" || id === "cylinder")));
      p.mat.emissive.setHex(on ? 0x2f7fd0 : stepIds.includes(id) && $("mark").checked && mode === "step" ? 0x3a2a00 : 0); p.mat.emissiveIntensity = on ? (sel === id ? 0.55 : 0.3) : 0.8;
      if (p.mat.transparent !== ghost) { p.mat.transparent = ghost; p.mat.needsUpdate = true; } p.mat.opacity = ghost ? 0.24 : 1; p.mat.depthWrite = !ghost; p.mesh.castShadow = !ghost; p.mesh.renderOrder = ghost ? 2 : 0;
      const cl = cutOn && p.cut && !ghost ? [plane] : null; if ((p.mat.clippingPlanes || null) !== cl && !(p.mat.clippingPlanes && cl)) { p.mat.clippingPlanes = cl; p.mat.needsUpdate = true; }
      if (p.cut) p.cut.visible = !!cl; if (p.plate) { p.plate.visible = !ghost; p.plate.material.clippingPlanes = cl; }
    });
    oilMesh.low.visible = oilMesh.high.visible = oilNow && !only; oilMesh.tank.visible = oilNow && together() && !only;
    dirty = true;
  }

  /* ---- camera ---- */
  let fly = null; const bx = new THREE.Box3(), v3 = new THREE.Vector3();
  function boundsOf(ids) { bx.makeEmpty(); ids.forEach(id => { if (part[id].grp.visible) { part[id].grp.updateMatrixWorld(true); bx.expandByObject(part[id].mesh); } }); return bx; }
  function frame(box, az, el, pad, quick) {
    const c = box.getCenter(new THREE.Vector3()), a = az * Math.PI / 180, e = el * Math.PI / 180, d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), up = new THREE.Vector3().crossVectors(d, right).normalize(); const tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect; let dist = 0;
    for (let i = 0; i < 8; i++) { v3.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); const n = v3.dot(d); dist = Math.max(dist, n + Math.abs(v3.dot(right)) / th, n + Math.abs(v3.dot(up)) / tv); }
    dist *= pad || 1.08; const to = { p: c.clone().addScaledVector(d, dist), t: c }; if (quick || calm) { cam.position.copy(to.p); ctl.target.copy(to.t); fly = null; ctl.update(); } else fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: to.p, t1: to.t, k: 0 }; dirty = true;
  }
  const JACK = IDS.filter(i => !["handleB", "grip", "handleA"].includes(i));
  const LINKAGE = ["socket", "handleA", "handleB", "grip", "linkF", "linkB", "pinBase", "pinPivot", "pinPump", "clipBase", "clipPivot", "clipPump"], PUMP = ["plunger", "ballIn", "springIn"];
  const CORE = JACK.filter(i => i !== "socket");
  function home(q) { frame(boundsOf(IDS).clone(), 32, 20, 1.1, q); }
  function viewStep(i) { // the moving parts at both ends of the step, with the base
    if (!$("follow").checked || i < 0 || i >= N) return; const keep = prog.slice(), ids = stepIds, box = new THREE.Box3();
    STEPS.forEach((s, j) => { prog[j] = j < i ? 1 : 0; }); place(); box.union(boundsOf(ids)); if (i > 0) box.union(boundsOf(["base"])); else box.union(boundsOf(JACK)); prog[i] = 1; place(); box.union(boundsOf(ids)); keep.forEach((v, j) => { prog[j] = v; }); place();
    const w = STEPS[i].view; frame(box, w[0], w[1], 1.12);
  }

  /* ---- step card and parts list ---- */
  let stepIds = [];
  function idsOf(i) { const s = []; if (i >= 0 && i < N) STEPS[i].m.forEach(m => m[0].forEach(x => { if (!s.includes(x)) s.push(x); })); return s; }
  function card() {
    const k = dir > 0 ? target - 1 : target, st = STEPS[k];
    stepIds = mode === "step" && st ? idsOf(k) : [];
    if (mode === "explode") { $("sTitle").textContent = "Exploded view"; $("sText").textContent = "Move the slider. All the parts move apart in the order of the disassembly."; $("sTool").textContent = ""; }
    else if (!st || (target === 0 && dir > 0)) { $("sTitle").textContent = target === 0 ? "Jack assembled" : "Jack disassembled"; $("sText").textContent = target === 0 ? (dir < 0 ? "All parts are in place. " : "") + "Select Next part to take the jack apart, or Play to see the complete sequence." : "All the parts are out."; $("sTool").textContent = "Before you start on a real jack: remove the load, lower the ram and open the release valve."; stepIds = []; }
    else { $("sTitle").textContent = (dir > 0 ? "Remove: " : "Install: ") + st.t; $("sText").textContent = dir > 0 ? st.off : st.on; $("sTool").textContent = "Tool: " + st.tool; }
    $("sNum").textContent = mode === "explode" ? "" : "Step " + target + " of " + N; $("bar").value = mode === "explode" ? 0 : target;
    $("bNext").disabled = target >= N; $("bBack").disabled = target <= 0; $("bPlay").disabled = target >= N && play !== 1; $("bRev").disabled = target <= 0 && play !== -1;
    $("bPlay").textContent = play === 1 ? "Stop" : "Play disassembly"; $("bRev").textContent = play === -1 ? "Stop" : "Play reassembly";
    document.querySelectorAll("#list button").forEach(b => { b.classList.toggle("step", stepIds.includes(b.dataset.id)); }); looks(); labels();
  }
  function go(n) { const was = mode; mode = "step"; if (explode) { explode = 0; $("ex").value = 0; } n = clamp(n, 0, N); if (n === target) { if (was !== mode) { card(); if ($("follow").checked) home(); wake(); } return; } dir = n > target ? 1 : -1; stopPump(); target = n; card(); viewStep(dir > 0 ? target - 1 : target); wake(); }
  function select(id) { sel = id; const d = PARTS[id];
    $("info").hidden = !id; if (id) { $("iName").textContent = d[0]; $("iMat").textContent = "Material: " + d[3]; $("iFun").textContent = d[4]; $("iDim").textContent = d[5]; $("bHide").textContent = part[id].hidden ? "Show" : "Hide"; $("bOnly").textContent = only === id ? "Show all" : "Show only this"; }
    document.querySelectorAll("#list button").forEach(b => { const on = b.dataset.id === id; b.setAttribute("aria-pressed", on); b.classList.toggle("off", part[b.dataset.id].hidden); }); looks(); labels(); wake(); }
  GROUPS.forEach(([k, n]) => { const h = document.createElement("h3"); h.textContent = n; $("list").appendChild(h); IDS.filter(i => PARTS[i][1] === k).forEach(id => { const b = document.createElement("button"); b.type = "button"; b.dataset.id = id; b.textContent = PARTS[id][0]; b.onclick = () => select(sel === id ? null : id); b.onmouseenter = () => { hover = id; looks(); wake(); }; b.onmouseleave = () => { hover = null; looks(); wake(); }; $("list").appendChild(b); }); });
  $("count").textContent = IDS.length + " parts";

  /* ---- name labels for the parts of the current step and the selected part ---- */
  const svg = $("lead"), tags = {};
  function labels() { const w = $("mark").checked ? stepIds.slice() : []; if (sel && !w.includes(sel)) w.push(sel); Object.keys(tags).forEach(k => { if (!w.includes(k)) { tags[k].el.remove(); tags[k].ln.remove(); delete tags[k]; } });
    w.forEach(id => { if (tags[id]) return; const el = document.createElement("div"); el.className = "tag"; el.textContent = PARTS[id][0]; $("stage").appendChild(el); const ln = document.createElementNS("http://www.w3.org/2000/svg", "line"); svg.appendChild(ln); tags[id] = { el, ln }; }); dirty = true; }
  function drawLabels() {
    const W = canvas.clientWidth, H = canvas.clientHeight, L = [];
    Object.keys(tags).forEach(id => { const p = part[id], t = tags[id]; v3.copy(p.grp.position); if (["handleA", "handleB", "socket"].includes(id)) v3.x += 10; v3.project(cam); const vis = p.grp.visible && Math.abs(v3.x) < 1 && Math.abs(v3.y) < 1; t.el.style.display = t.ln.style.display = vis ? "" : "none"; if (vis) L.push({ t, x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, w: t.el.offsetWidth }); });
    L.sort((a, b) => a.y - b.y); [0, 1].forEach(side => { const g0 = Math.min(70, W * 0.1), S = L.filter(l => (l.x > W * 0.5 && !(l.x + g0 + l.w > W - 6 && l.x - g0 - l.w >= 6)) === !!side); let y = 8; const xs = S.map(l => l.x), ys = S.map(l => l.y), flat = S.length > 1 && Math.max(...ys) - Math.min(...ys) < 16 * S.length && Math.max(...xs) - Math.min(...xs) > 30; if (flat) { S.sort((a, b) => side ? b.x - a.x : a.x - b.x); y = Math.max(8, Math.min(...ys) - 48 - 25 * S.length); }
      S.forEach(l => { l.ly = flat ? y : Math.max(y, l.y - 11); y = l.ly + 25; }); let lim = H - 30; for (let i = S.length - 1; i >= 0; i--) { S[i].ly = Math.min(S[i].ly, lim); lim = S[i].ly - 25; }
      S.forEach(l => { const gap = Math.min(70, W * 0.1); let lx = side ? l.x + gap : l.x - gap - l.w; lx = clamp(lx, 6, W - l.w - 6); l.t.el.style.transform = "translate(" + lx.toFixed(1) + "px," + l.ly.toFixed(1) + "px)"; const s = l.t.ln; s.setAttribute("x1", l.x); s.setAttribute("y1", l.y); s.setAttribute("x2", side ? Math.max(lx, Math.min(l.x, lx + l.w)) : Math.min(lx + l.w, Math.max(l.x, lx))); s.setAttribute("y2", l.ly + 11); }); });
  }

  /* ---- controls ---- */
  const stopPlay = () => { play = 0; };
  $("bNext").onclick = () => { stopPlay(); go(target + 1); }; $("bBack").onclick = () => { stopPlay(); go(target - 1); };
  $("bPlay").onclick = () => { play = play === 1 ? 0 : 1; if (play) go(target + 1); else card(); }; $("bRev").onclick = () => { play = play === -1 ? 0 : -1; if (play) go(target - 1); else card(); };
  $("bar").max = N; $("bar").oninput = e => { stopPlay(); go(+e.target.value); };
  $("ex").oninput = e => { stopPlay(); stopPump(); mode = "explode"; explode = +e.target.value / 100; dir = 1; target = 0; card(); wake(); };
  $("ex").onchange = () => { if ($("follow").checked) { const k = prog.slice(); setExplode(); place(); home(); k.forEach((v, i) => { prog[i] = v; }); place(); wake(); } };
  function setExplode() { STEPS.forEach((s, i) => { prog[i] = clamp((explode * (N + 3) - i) / 4, 0, 1); }); }
  $("bCut").onclick = () => { cutOn = !cutOn; $("bCut").setAttribute("aria-pressed", cutOn); $("cutRow").hidden = !cutOn; looks(); wake(); };
  $("cutPos").oninput = e => { plane.constant = +e.target.value; looks(); wake(); };
  $("bDir").onclick = () => { side = !side; plane.normal.set(side ? -1 : 0, 0, side ? 0 : -1); plane.constant = 0; $("cutPos").value = 0; $("bDir").textContent = side ? "Cut from the front" : "Cut from the side"; if ($("follow").checked) { const k = boundsOf(together() ? CORE : IDS).clone(); frame(k, side ? 74 : 16, 14, 1.12); } looks(); wake(); };
  $("bOil").onclick = () => { oilOn = !oilOn; $("bOil").setAttribute("aria-pressed", oilOn); $("oilKey").hidden = !oilOn; looks(); wake(); };
  $("bFit").onclick = () => home(); $("mark").onchange = card; $("follow").onchange = wake;
  $("bHide").onclick = () => { part[sel].hidden = !part[sel].hidden; if (only) only = null; select(sel); }; $("bOnly").onclick = () => { only = only === sel ? null : sel; select(sel); if (only) frame(boundsOf([only]).clone(), 32, 20, 1.7); else home(); };
  $("bAll").onclick = () => { IDS.forEach(i => { part[i].hidden = false; }); only = null; select(null); home(); }; $("bClose").onclick = () => select(null);
  function stopPump() { if (pumping) { pumping = 0; theta = 0; ballState = 0; } $("bPump").setAttribute("aria-pressed", "false"); if (target === 0 && mode === "step" && ramUp) { /* the ram goes down before the jack is opened */ } }
  $("bPump").onclick = () => { if (pumping) { stopPump(); place(); dirty = true; return; } stopPlay(); explode = 0; $("ex").value = 0; mode = "step"; if (target) { dir = -1; target = 0; card(); } pumping = 1e-6; $("bPump").setAttribute("aria-pressed", "true"); $("ram").disabled = false; wake(); };
  $("ram").oninput = e => { if (!together()) return; ramUp = +e.target.value; $("ramV").textContent = Math.round(ramUp) + " mm (" + (ramUp / 25.4).toFixed(1) + " in)"; place(); dirty = true; wake(); };
  document.querySelectorAll("[data-v]").forEach(b => { b.onclick = () => { const v = b.dataset.v.split(","); frame(boundsOf(IDS).clone(), +v[0], +v[1], 1.1); wake(); }; });
  window.addEventListener("keydown", e => { if (/INPUT|BUTTON|SUMMARY/.test(e.target.tagName) && e.target.type !== "button" || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === "ArrowRight") { stopPlay(); go(target + 1); } else if (e.key === "ArrowLeft") { stopPlay(); go(target - 1); } else if (e.key === "Escape") select(null); });

  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let down = null;
  function pick(e) { const r = canvas.getBoundingClientRect(); m2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(m2, cam); const L = ray.intersectObjects(IDS.filter(i => part[i].grp.visible && part[i].mat.opacity === 1).map(i => part[i].mesh), false); const h = L.find(x => !(cutOn && part[x.object.userData.id].cut && plane.distanceToPoint(x.point) < 0)); return h ? h.object.userData.id : null; }
  canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; fly = null; }); canvas.addEventListener("pointerup", e => { if (down && Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) < 6) select(pick(e)); down = null; });
  let hv = 0; canvas.addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || down) return; const n = performance.now(); if (n - hv < 60) return; hv = n; const id = pick(e); if (id !== hover) { hover = id; canvas.style.cursor = id ? "pointer" : "grab"; canvas.title = id ? PARTS[id][0] : ""; looks(); wake(); } });
  ctl.addEventListener("change", () => { dirty = true; wake(); }); ctl.addEventListener("start", () => { fly = null; });

  /* ---- loop: runs only while something moves ---- */
  let run = false, last = 0;
  function wake() { if (!run) { run = true; last = performance.now(); requestAnimationFrame(tick); } }
  function advance(dt) {
    let busy = false;
    if (mode === "explode") { const k = prog.slice(); const was = k; setExplode(); STEPS.forEach((s, i) => { const d = prog[i] - was[i], m = dt * 2.2; prog[i] = calm ? prog[i] : was[i] + clamp(d, -m, m); if (Math.abs(d) > m) busy = true; }); if (ramUp) { ramUp = 0; $("ram").value = 0; $("ramV").textContent = "0 mm (0.0 in)"; } dirty = true; }
    else {
      if (target > 0 && ramUp > 0) { ramUp = Math.max(0, ramUp - dt * 90); $("ram").value = ramUp; $("ramV").textContent = Math.round(ramUp) + " mm (" + (ramUp / 25.4).toFixed(1) + " in)"; busy = dirty = true; }
      else { const sum = Math.abs(total() - target), v = dt / 1.9 * Math.max(1, sum * 0.9); // one part after the other, faster over long jumps
        let left = calm ? 99 : v; while (left > 1e-6) { let i = -1; if (total() < target - 1e-6) i = prog.findIndex(x => x < 1); else if (total() > target + 1e-6) { for (let j = N - 1; j >= 0; j--) if (prog[j] > 0) { i = j; break; } } if (i < 0) break; const up = total() < target; const d = Math.min(left, up ? 1 - prog[i] : prog[i]); prog[i] = up ? prog[i] + d : prog[i] - d; if (prog[i] < 1e-7) prog[i] = 0; if (prog[i] > 1 - 1e-7) prog[i] = 1; left -= d; dirty = busy = true; }
        if (!busy && play) { hold += dt; busy = true; if (hold > 1.5) { hold = 0; const n = target + play; if (n < 0 || n > N) { play = 0; card(); } else go(n); } } else hold = 0; }
      if (pumping && together()) { const w = dt * 2.6, a = pumping, b = a + w; pumping = b; const th = 34.8 * Math.PI / 180 * (0.5 - 0.5 * Math.cos(b)); ballState = Math.sin(b) > 0 ? 1 : -1; if (ballState < 0) ramUp = Math.min(100, ramUp + 0.8 * (Math.sin(th > theta ? th : theta) - Math.sin(th)) / Math.sin(34.8 * Math.PI / 180) ); theta = th; $("ram").value = ramUp; $("ramV").textContent = ramUp.toFixed(1) + " mm (" + (ramUp / 25.4).toFixed(2) + " in)"; busy = dirty = true; }
    }
    const t = together(); $("ram").disabled = !t; if (t !== wasT) { wasT = t; looks(); }
    if (fly) { fly.k = Math.min(1, fly.k + dt / 0.9); const f = ease(fly.k); cam.position.lerpVectors(fly.p0, fly.p1, f); ctl.target.lerpVectors(fly.t0, fly.t1, f); const F = fly; ctl.update(); if (F.k >= 1) fly = null; else fly = F; busy = dirty = true; }
    return busy;
  }
  let hold = 0, wasT = true;
  function paint() { place(); renderer.render(scene, cam); drawLabels(); dirty = false; }
  function tick(n) { const dt = Math.min(0.05, (n - last) / 1000); last = n; const b = advance(dt); if (dirty) paint(); if (b || dirty) requestAnimationFrame(tick); else run = false; }
  function size() { const s = $("stage"), w = s.clientWidth, h = s.clientHeight; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); svg.setAttribute("viewBox", "0 0 " + w + " " + h); dirty = true; wake(); }
  window.addEventListener("resize", size); size(); place(); looks(); frame(boundsOf(JACK).expandByScalar(4).clone(), 32, 18, 1.12, true); card(); $("load").remove(); wake();
  window.jack3d = { go, part, prog, STEPS, scene, cam, renderer, IDS, advance, paint, select, frame, boundsOf, G };
}
requestAnimationFrame(() => setTimeout(start, 30));
