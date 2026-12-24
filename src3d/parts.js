/* Geometry of the 3D bottle jack. Units: mm. y is up, the ram axis is x = z = 0,
   the pump is at x = 91. The dimensions agree with the defaults of the section
   simulator: D_r 40, d_p 8, s_p 20, a 35, b 350, cylinder OD 56, body ID 76,
   oil column 110, ram stroke 100. */
import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Brush, Evaluator, ADDITION, SUBTRACTION } from "three-bvh-csg";

const TAU = Math.PI * 2;
const ev = new Evaluator(); ev.useGroups = false; ev.attributes = ["position", "normal"];

const clean = g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); n.clearGroups(); return n; };
const crease = (g, a) => toCreasedNormals(clean(g), a || 0.6);
const merge = l => mergeGeometries(l.map(clean));
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
const alongZ = g => { g.rotateX(Math.PI / 2); return g; };       // +y becomes +z
const alongX = g => { g.rotateZ(-Math.PI / 2); return g; };      // +y becomes +x
const tri = f => { f -= Math.floor(f); return f < 0.5 ? 2 * f : 2 - 2 * f; };

/* Closed profile [r, y] revolved about y. threads: vertical edges that carry a
   real helical ridge. All one closed shell, so a cut shows solid material. */
function rev(pts, o) {
  o = o || {}; const seg = o.seg || 64, th = o.threads || [];
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
  if (area < 0) pts = pts.slice().reverse();
  const P = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]; P.push([p[0], p[1], null]);
    const t = th.find(t => Math.abs(p[0] - t.r) < 1e-6 && Math.abs(q[0] - t.r) < 1e-6 && Math.min(p[1], q[1]) <= t.y0 + 1e-6 && Math.max(p[1], q[1]) >= t.y1 - 1e-6);
    if (t) { const n = Math.ceil((t.y1 - t.y0) / t.pitch * 6), up = q[1] > p[1];
      for (let k = 0; k <= n; k++) { const y = up ? t.y0 + (t.y1 - t.y0) * k / n : t.y1 - (t.y1 - t.y0) * k / n; P.push([t.r, y, t]); } }
  });
  P.push(P[0]);
  const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), seg);
  const a = g.attributes.position, m = P.length;
  for (let i = 0; i <= seg; i++) for (let j = 0; j < m; j++) {
    const p = P[j], k = i * m + j, ang = (i % seg) / seg * TAU; let r = p[0], y = p[1];
    if (p[2]) { const t = p[2], e = Math.min(1, (y - t.y0) / t.pitch, (t.y1 - y) / t.pitch); r -= t.depth * tri(y / t.pitch - ang / TAU) * Math.max(0, e); }
    if (o.teeth && p[1] === o.teeth.y && p[0] > o.teeth.r) y -= o.teeth.d * tri(ang / TAU * o.teeth.n);
    a.setXYZ(k, r * Math.sin(ang), y, r * Math.cos(ang));
  }
  return crease(g, o.crease);
}
const cyl = (r, y0, y1, seg) => rev([[0, y0], [r, y0], [r, y1], [0, y1]], { seg: seg || 40 });
const tube = (ri, ro, y0, y1, c, seg) => { c = c || 0; return rev([[ri, y0], [ro - c, y0], [ro, y0 + c], [ro, y1 - c], [ro - c, y1], [ri, y1]].filter((p, i, A) => !i || p[0] !== A[i - 1][0] || p[1] !== A[i - 1][1]), { seg }); };
const ring = (r, t) => { const g = new THREE.TorusGeometry(r, t, 16, 56); g.rotateX(Math.PI / 2); return clean(g); };
const ball = r => clean(new THREE.SphereGeometry(r, 36, 24));
function hex(af, hole, y0, y1, c) {
  const s = new THREE.Shape(), R = af / Math.sqrt(3); c = c === undefined ? 0.8 : c;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; s[i ? "lineTo" : "moveTo"]((R - c) * Math.cos(a), (R - c) * Math.sin(a)); } s.closePath();
  if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole + c, 0, TAU, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * c, bevelEnabled: c > 0, bevelSize: c, bevelThickness: c, bevelSegments: 1, curveSegments: 28 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0 + c, 0); return crease(g);
}
function plate(shape, z0, z1, c) {
  c = c === undefined ? 0.5 : c;
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * c, bevelEnabled: true, bevelSize: c, bevelOffset: -c, bevelThickness: c, bevelSegments: 2, curveSegments: 28 });
  g.translate(0, 0, z0 + c); return crease(g, 0.3);
}
const holeAt = (x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, TAU, true); return h; };
function spring(r0, wire, y0, y1, turns, r1) { // r1: radius at the top, for a conical spring
  const n = turns * 28, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU, r = r0 + ((r1 || r0) - r0) * t, e = Math.min(1, Math.max(0, (t * turns - 0.9) / (turns - 1.8))); pts.push(new THREE.Vector3(r * Math.cos(a), y0 + wire + (y1 - y0 - 2 * wire) * e, r * Math.sin(a))); }
  return clean(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 8, false));
}
function clip(r) { // retaining ring with three inner lugs, open at one side, in the x-y plane
  const s = new THREE.Shape(), a0 = 0.75, a1 = TAU - 0.75;
  s.absarc(0, 0, r + 3.4, a0, a1, false);
  for (let i = 40; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 40, lug = [0.02, 0.5, 0.98].some(k => Math.abs(i / 40 - k) < 0.09); const q = lug ? r + 0.03 : r + 1.2; s.lineTo(q * Math.cos(a), q * Math.sin(a)); }
  return s;
}
/* cylinder between two points, for drillings and for the oil in them */
function rod(a, b, r, seg) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = cyl(r, 0, d.length(), seg || 24);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return at(g, ...a);
}
const B = g => { const b = new Brush(clean(g)); b.updateMatrixWorld(); return b; };
function csg(first, ops) { let r = B(first); for (const [op, g] of ops) r = ev.evaluate(r, B(g), op); return clean(r.geometry); }

const IN = [28.6, 16.5];                    // reservoir drop of the inlet passage (radius 33)
const DRILL = [
  [[91, 27, 0], [0, 14, 0], 2.5, "delivery"], [[0, 12, 0], [0, 20.5, 0], 2.5, "delivery"],
  [[91, 8, 0], [91, 20.5, 0], 2.5, "inlet"], [[91, 8, 0], [IN[0], 8, IN[1]], 2.5, "inlet"], [[IN[0], 5.5, IN[1]], [IN[0], 46, IN[1]], 2.5, "inlet"],
  [[0, 23.5, 12], [0, 41, 12], 2.5, "lift"], [[0, 26, 12], [0, 26, 20.5], 2.5, "lift"], [[0, 26, 33], [0, 46, 33], 2.5, "return"],
  [[0, 23.5, -12], [0, 41, -12], 2.5, "lift"], [[0, 26, -12], [0, 26, -20.5], 2, "lift"], [[0, 26, -30], [0, 46, -30], 2.5, "return"],
];
const BORES = [[[0, 20, 0], [0, 41, 0], 4.9], [[91, 20, 0], [91, 34, 0], 5], [[91, 33, 0], [91, 46, 0], 8.1],
  [[0, 26, 20], [0, 26, 66], 5.1], [[0, 26, -20], [0, 26, -66], 5.1]];

function foot(off) {
  const s = new THREE.Shape(), o = off, L = -58 - o, R = 112 + o, W = 54 + o, w = 26 + o, c = 14;
  s.moveTo(L + c, -W); s.lineTo(34, -W); s.quadraticCurveTo(54, -W, 62, -w - 8); s.quadraticCurveTo(66, -w, 78, -w); s.lineTo(R - c, -w); s.quadraticCurveTo(R, -w, R, -w + c);
  s.lineTo(R, w - c); s.quadraticCurveTo(R, w, R - c, w); s.lineTo(78, w); s.quadraticCurveTo(66, w, 62, w + 8); s.quadraticCurveTo(54, W, 34, W); s.lineTo(L + c, W); s.quadraticCurveTo(L, W, L, W - c); s.lineTo(L, -W + c); s.quadraticCurveTo(L, -W, L + c, -W);
  return s;
}
function slab(off, y0, y1, c) {
  const g = new THREE.ExtrudeGeometry(foot(off), { depth: y1 - y0 - 2 * c, bevelEnabled: true, bevelSize: c, bevelOffset: -c, bevelThickness: c, bevelSegments: 4, curveSegments: 14 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0 + c, 0); return crease(g, 0.5);
}
function base() {
  const lug = new THREE.Shape(); lug.moveTo(48.5, 30); lug.lineTo(63.5, 30); lug.lineTo(63.5, 52); lug.absarc(56, 52, 7.5, 0, Math.PI, false); lug.lineTo(48.5, 30);
  const sub = g => [SUBTRACTION, g], add = g => [ADDITION, g];
  return csg(slab(0, 3, 36, 3.5), [
    add(slab(7, 0, 9, 2.5)), add(rev([[0, 20], [50, 20], [50, 42], [48, 44], [0, 44]], { seg: 96 })),
    add(at(rev([[0, 20], [17, 20], [17, 38.5], [15.5, 40], [0, 40]], { seg: 48 }), 91, 0, 0)), add(plate(lug, -8, 8, 0.8)),
    sub(tube(20, 28.15, 36, 46, 0, 80)), sub(cyl(20.3, 40, 46, 80)), sub(tube(37.4, 42.6, 40, 46, 0, 80)),
    sub(alongZ(at(cyl(4, -12, 12), 0, 0, 0)).translate(56, 52, 0)),
    ...DRILL.map(d => sub(rod(d[0], d[1], d[2]))), ...BORES.map(d => sub(rod(d[0], d[1], d[2], 40))),
  ]);
}
const zz = (g, y, x) => at(alongZ(g), x || 0, y, 0);              // revolved about z at height y
const flip = g => { g.rotateY(Math.PI); return g; };              // for the -z side

export function buildGeometry() {
  const G = {};
  G.base = base();
  // lifting unit
  G.ballDel = at(ball(4), 0, 23.12, 0);
  G.springDel = spring(3.2, 0.45, 26.1, 33, 5);
  G.retDel = csg(rev([[2, 33], [4.8, 33], [4.8, 40], [2, 40]], { threads: [{ r: 4.8, y0: 33.2, y1: 39.8, pitch: 1, depth: 0.5 }], seg: 40 }), [[SUBTRACTION, clean(new THREE.BoxGeometry(12, 3, 1.6).translate(0, 39.8, 0))]]);
  G.washCyl = tube(20.3, 28, 36, 38, 0.3, 80);
  G.cylinder = rev([[20, 38], [27.5, 38], [28, 38.5], [28, 161], [27, 162], [20.5, 162], [20, 161.5]], { seg: 80, threads: [{ r: 28, y0: 146, y1: 160.8, pitch: 2, depth: 1 }] });
  G.gasLow = tube(37.6, 42.4, 40, 41.5, 0.2, 80);
  const d = Math.SQRT1_2;
  G.reservoir = csg(tube(38, 42, 41.5, 154, 0.5, 96), [[SUBTRACTION, rod([-d * 32, 138, d * 32], [-d * 48, 138, d * 48], 5, 32)]]);
  G.gasTop = tube(38, 42, 154, 155.5, 0.2, 80);
  G.nut = merge([
    rev([[17.2, 162], [28.1, 162], [28.1, 146], [34.5, 146], [35.5, 147], [35.5, 155.5], [43, 155.5], [44, 156.5], [44, 170], [42, 172], [17.2, 172], [17.2, 170], [20.6, 170], [20.6, 166.4], [17.2, 166.4]], { seg: 96 }),
    hex(64, 17.2, 172, 182, 1)]);
  G.oringRod = at(ring(18.8, 1.75), 0, 168.2, 0);
  G.ram = rev([[0, 44], [18.8, 44], [19.8, 45], [19.8, 46.5], [15.5, 46.5], [15.5, 55.5], [19.8, 55.5], [19.8, 61], [18.8, 62], [17, 62], [17, 202.5], [15.5, 204], [12, 204], [11.3, 203], [11.3, 90], [0, 86]], { seg: 80 });
  G.ucup = rev([[15.6, 46.6], [16.9, 46.6], [17.5, 49.6], [18.2, 49.6], [19, 46.6], [20, 46.9], [19.9, 52], [15.6, 52]], { seg: 64 });
  G.backup = tube(15.6, 19.9, 52.2, 55.3, 0.2, 64);
  G.screw = merge([rev([[0, 94], [10, 94], [11, 95], [11, 197], [8.5, 198], [8.5, 204], [0, 204]], { threads: [{ r: 11, y0: 95, y1: 197, pitch: 3, depth: 1.5 }], seg: 48 }),
    rev([[0, 204], [15.5, 204], [17.5, 206], [17.5, 213], [16.5, 214.5], [6, 214.5], [5, 212.5], [0, 212.5]], { seg: 144, crease: 0.35, teeth: { y: 214.5, r: 6.5, d: 1.6, n: 24 } })]);
  // filler plug, axis pointing out of the tube at 135 degrees
  const pl = rev([[0, -3], [5.6, -3], [5.6, -1.6], [4.9, -0.4], [4.9, 4.4], [8.5, 4.4], [8.5, 6.4], [6.5, 8], [0, 8]], { seg: 40 });
  alongZ(pl); pl.rotateY(-Math.PI / 4); G.filler = at(pl, -d * 38, 138, d * 38);
  // pump
  G.ballIn = at(ball(3.8), 91, 22.86, 0);
  G.springIn = at(spring(2.6, 0.45, 26, 32.95, 5, 4.4), 91, 0, 0);
  G.washPump = at(tube(8.2, 13.2, 40, 41.5, 0.2, 48), 91, 0, 0);
  G.pumpCyl = at(merge([
    rev([[4.05, 33], [7.4, 33], [8, 33.6], [8, 41.5], [4.05, 41.5]], { threads: [{ r: 8, y0: 33.8, y1: 40, pitch: 1.5, depth: 0.8 }], seg: 48 }),
    hex(26, 4.05, 41.5, 51, 0.7),
    rev([[4.05, 51], [10, 51], [10, 91], [9, 92], [6.5, 92], [6.5, 82], [4.05, 82]], { seg: 48 })]), 91, 0, 0);
  G.oringPump = at(ring(5.25, 1.25), 91, 83.4, 0);
  G.backPump = at(tube(4.05, 6.4, 85, 87.5, 0.15, 40), 91, 0, 0);
  G.gland = at(rev([[4.05, 88], [6.4, 88], [6.4, 92], [9.5, 92], [9.5, 93.3], [8.8, 94], [4.05, 94]], { seg: 40 }), 91, 0, 0);
  const eye = new THREE.Shape(); eye.absarc(0, 0, 7.5, 0, TAU, false); eye.holes.push(holeAt(0, 0, 4));
  G.plunger = at(merge([rev([[0, 35], [3.3, 35], [3.95, 35.7], [3.95, 97.5], [0, 97.5]], { seg: 32 }), at(plate(eye, -4, 4, 0.5), 0, 104, 0)]), 91, 0, 0);
  // handle linkage
  const lk = new THREE.Shape(); lk.absarc(0, 52, 7, 0, Math.PI, false); lk.absarc(0, 0, 7, Math.PI, TAU, false); lk.lineTo(7, 52); lk.holes.push(holeAt(0, 0, 4), holeAt(0, 52, 4));
  G.linkF = at(plate(lk, 8.6, 11.6), 56, 52, 0); G.linkB = at(plate(lk, -11.6, -8.6), 56, 52, 0);
  const ck = new THREE.Shape(); ck.absarc(0, 0, 9, Math.PI / 2, Math.PI * 1.5, false); ck.lineTo(45, -9); ck.lineTo(48.5, -11); ck.lineTo(52, -11); ck.lineTo(52, 11); ck.lineTo(44, 11); ck.lineTo(0, 9); ck.holes.push(holeAt(0, 0, 4), holeAt(35, 0, 4));
  G.socket = at(merge([plate(ck, 4.6, 8.2), plate(ck, -8.2, -4.6), alongX(rev([[9.1, 46], [11, 46], [12.4, 47.4], [12.4, 104], [13.6, 105], [13.6, 109], [12.6, 110], [9.1, 110]], { seg: 48 }))]), 56, 104, 0);
  const pin = (z0, z1) => alongZ(rev([[0, z0], [4.6, z0], [5.6, z0 + 0.9], [5.6, z0 + 2.4], [3.9, z0 + 2.4], [3.9, z1 - 3.2], [3.2, z1 - 3.2], [3.2, z1 - 1.8], [3.9, z1 - 1.8], [3.9, z1 - 0.6], [3.3, z1], [0, z1]], { seg: 32 }));
  G.pinBase = at(pin(-14.2, 15), 56, 52, 0); G.pinPivot = at(pin(-14.2, 15), 56, 104, 0); G.pinPump = at(pin(-10.8, 11.6), 91, 104, 0);
  const cg = z => plate(clip(3.2), z, z + 1.2, 0.15);
  G.clipBase = at(cg(11.9), 56, 52, 0); G.clipPivot = at(cg(11.9), 56, 104, 0); G.clipPump = at(cg(8.5), 91, 104, 0);
  G.handleA = at(alongX(rev([[6.6, 108.4], [8.4, 108.4], [8.9, 108.9], [8.9, 278], [6.6, 278]], { seg: 40 })), 0, 104, 0);
  G.handleB = at(alongX(rev([[4.8, 250], [6.4, 250], [6.4, 278], [8.9, 278], [8.9, 438], [6.6, 438], [6.6, 280], [4.8, 278]], { seg: 40 })), 0, 104, 0);
  const gp = [[9, 352], [11.5, 352], [12, 353]]; for (let x = 356; x < 436; x += 6) gp.push([12, x], [11.1, x + 1], [11.1, x + 2], [12, x + 3]); gp.push([12, 441], [10, 443], [0, 443], [0, 438.2], [9, 438.2]);
  G.grip = at(alongX(rev(gp, { seg: 40 })), 0, 104, 0);
  // release valve, +z side
  G.ballRel = at(ball(3.5), 0, 26, 22.45);
  G.oringRel = zz(at(ring(3.9, 1.15), 0, 39, 0), 26);
  G.release = csg(zz(rev([[0, 26], [2.6, 26], [3, 26.6], [3, 37.4], [2.9, 37.8], [2.9, 40.2], [5, 40.4], [5, 55], [4, 56], [4, 60], [9, 60], [10, 61], [10, 81], [9, 82], [0, 82]], { threads: [{ r: 5, y0: 41, y1: 55, pitch: 1.5, depth: 0.7 }], seg: 48 }), 26), [
    [SUBTRACTION, clean(new THREE.BoxGeometry(24, 5, 10).translate(0, 26, 79))]]);
  // overload relief valve, -z side
  G.ballOv = at(ball(3), 0, 26, -22.24);
  G.springOv = flip(zz(spring(3.3, 0.55, 23.6, 39, 7), 26));
  G.screwOv = flip(csg(zz(rev([[0, 39], [4.3, 39], [5, 39.7], [5, 47], [0, 47]], { threads: [{ r: 5, y0: 39.8, y1: 46.8, pitch: 1, depth: 0.5 }], seg: 40 }), 26), [[SUBTRACTION, clean(new THREE.BoxGeometry(12, 1.6, 4).translate(0, 26, 47))]]));
  G.plugOv = flip(csg(zz(rev([[0, 48], [5, 48], [5, 55], [8, 55], [8.6, 55.6], [8.6, 58], [7.6, 59], [0, 59]], { threads: [{ r: 5, y0: 48.4, y1: 54.6, pitch: 1.5, depth: 0.7 }], seg: 40 }), 26), [[SUBTRACTION, at(alongZ(hex(6, 0, 55, 62, 0)), 0, 26, 0)]]));
  return G;
}
export function buildOil() {
  const g = k => merge(DRILL.filter(d => k.includes(d[3])).map(d => rod(d[0], d[1], d[2] - 0.15)));
  return {
    low: merge([g(["inlet", "return"]), rod([0, 26, 24], [0, 26, 37], 4.8), rod([0, 26, -23], [0, 26, -38], 4.8)]),
    tank: tube(28.2, 37.9, 44.1, 134, 0, 64),
    high: merge([g(["delivery", "lift"]), rod([0, 20, 0], [0, 40, 0], 4.7), rod([91, 20, 0], [91, 34.6, 0], 4.8), cyl(19.9, 40.1, 43.9)]),
  };
}
