// Skeleton rig for the runner and the Hunter.
// A pose is a set of joint angles. Every frame the figure blends toward a target pose,
// so moves flow into each other instead of snapping. Angles are in radians:
// 0 points straight down, positive swings forward (to the right, the running direction).
//
//   lean  torso tilt (forward +)        hipY   hip height above the feet
//   legs  [[thigh, knee], [thigh, knee]]   knee is the shin angle relative to the thigh (bends back = negative)
//   arms  [[upper, elbow], [upper, elbow]] elbow is the forearm relative to the upper arm (bends forward = positive)
//   head  head tilt relative to the torso   rot   whole-body spin around the hips (flips, rolls)

const THIGH = 16, SHIN = 16, TORSO = 23, UPPER = 12, FORE = 12, HEAD_R = 7.5;
const TAU = Math.PI * 2;

export const pose = (lean, hipY, legs, arms, head = 0) => ({ lean, hipY, legs, arms, head, rot: 0 });
export const clonePose = (p) => ({ ...p, legs: p.legs.map((l) => [...l]), arms: p.arms.map((a) => [...a]) });

// A real run cycle: contact, passing, reach, push-off. `p` advances with distance run.
export function runPose(p, k = 1, lean = 0.28) {
  const leg = (ph) => {
    const thigh = 0.12 + 0.72 * k * Math.sin(ph);
    const recov = Math.max(0, Math.cos(ph));
    const knee = -(0.12 + 1.55 * k * Math.pow(recov, 1.4));
    return [thigh, knee];
  };
  const arm = (ph) => [-0.85 * k * Math.sin(ph) + 0.15, 1.35 + 0.25 * Math.sin(ph)];
  return pose(lean, 30.5 + 2.4 * Math.cos(2 * p), [leg(p), leg(p + Math.PI)], [arm(p), arm(p + Math.PI)], -0.12);
}

export const POSES = {
  rise:   pose(0.22, 31, [[1.05, -1.9], [0.25, -1.1]], [[2.5, 0.35], [2.1, 0.6]], -0.2),
  fall:   pose(0.18, 31, [[0.75, -0.45], [0.15, -1.0]], [[1.9, 0.5], [1.1, 0.4]], 0),
  land:   pose(0.5, 22, [[0.85, -1.7], [0.05, -1.0]], [[0.7, 1.0], [-0.2, 0.9]], 0.15),
  slide:  pose(-0.95, 11, [[1.45, -0.05], [0.95, -1.9]], [[-0.7, 0.2], [1.25, 0.6]], 0.55),
  vault:  pose(0.0, 27, [[1.5, -0.25], [1.35, -0.55]], [[0.05, 0.0], [2.3, 0.5]], -0.1),
  kongA:  pose(1.25, 28, [[-0.5, -1.7], [-0.2, -1.9]], [[1.35, 0.15], [1.2, 0.25]], -0.5),
  kongB:  pose(0.35, 30, [[1.1, -0.6], [0.6, -1.2]], [[2.2, 0.4], [1.7, 0.5]], -0.1),
  tuck:   pose(0.45, 20, [[1.75, -2.4], [1.6, -2.3]], [[1.0, 1.6], [0.8, 1.7]], 0.3),
  climb:  pose(0.25, 24, [[1.3, -1.9], [-0.25, -0.5]], [[2.85, 0.25], [2.6, 0.45]], -0.3),
  brake:  pose(-0.38, 28, [[0.75, -0.15], [-0.3, -0.75]], [[1.4, 0.8], [0.6, 0.9]], 0.1),
  stumble:pose(0.75, 26, [[0.5, -1.2], [-0.4, -0.5]], [[2.6, 0.9], [-0.6, 0.3]], 0.4),
  hang:     pose(0.12, 31, [[0.75, -1.0], [0.35, -1.35]], [[2.95, 0.05], [2.75, 0.12]], -0.15),
  backkick: pose(0.6, 29, [[-1.45, -0.1], [0.35, -0.55]], [[1.25, 0.7], [-0.5, 0.5]], -0.35),
  // finale
  draw:    pose(0.12, 29, [[0.45, -0.35], [-0.35, -0.15]], [[0.25, 1.9], [0.7, 1.3]], 0.1),
  aim:     pose(-0.06, 30, [[0.45, -0.3], [-0.38, -0.12]], [[1.57, 0.0], [1.38, 0.28]], -0.04),
  recoil:  pose(-0.2, 30, [[0.45, -0.3], [-0.38, -0.12]], [[2.05, 0.2], [1.7, 0.5]], -0.25),
  blow:    pose(0.0, 31, [[0.2, -0.1], [-0.2, -0.1]], [[0.45, 2.55], [-0.25, 0.35]], -0.05),
  blasted: pose(-0.75, 27, [[1.15, -0.45], [0.75, -0.8]], [[1.35, 0.25], [1.0, 0.4]], 0.45),
  down:    pose(0.0, 7, [[0.12, -0.25], [-0.08, -0.35]], [[2.8, 0.2], [2.55, 0.45]], 0.3),
  celebrate: pose(-0.05, 31, [[0.15, -0.1], [-0.15, -0.1]], [[2.45, 0.15], [-2.45, -0.15]], -0.3),
};

const lerp = (a, b, t) => a + (b - a) * t;
export function blendPose(cur, target, t) {
  cur.lean = lerp(cur.lean, target.lean, t);
  cur.hipY = lerp(cur.hipY, target.hipY, t);
  cur.head = lerp(cur.head, target.head, t);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    cur.legs[i][j] = lerp(cur.legs[i][j], target.legs[i][j], t);
    cur.arms[i][j] = lerp(cur.arms[i][j], target.arms[i][j], t);
  }
  cur.rot = target.rot; // spins are driven directly, never blended (no unwinding)
  return cur;
}
export function mixPose(a, b, t) { return blendPose(clonePose(a), b, t); }

// Where the near hand is (relative to the feet, facing right) and which way the forearm points.
export function handOf(P) {
  const hip = [0, -P.hipY];
  const sh = [TORSO * Math.sin(P.lean), hip[1] - TORSO * Math.cos(P.lean)];
  const [u, e] = P.arms[0];
  const j = [sh[0] + UPPER * Math.sin(u), sh[1] + UPPER * Math.cos(u)];
  const a = u + e;
  return { x: j[0] + FORE * Math.sin(a), y: j[1] + FORE * Math.cos(a), dx: Math.sin(a), dy: Math.cos(a) };
}

/**
 * Draw a figure standing on (x, y) = feet position.
 * style: { color, back (far-limb colour), bag, hood, cap, torch, scale,
 *          facing (1 right, -1 left), scarf (colour), time, gun ({ spin }), glow }
 */
export function drawFigure(ctx, x, y, P, style) {
  const s = style.scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (style.facing || 1), s);
  if (style.glow) { ctx.shadowColor = style.glow; ctx.shadowBlur = 10; }
  const hip = [0, -P.hipY];
  if (P.rot) { ctx.translate(hip[0], hip[1]); ctx.rotate(P.rot); ctx.translate(-hip[0], -hip[1]); }
  const sh = [hip[0] + TORSO * Math.sin(P.lean), hip[1] - TORSO * Math.cos(P.lean)];
  const neckA = P.lean + P.head;
  const head = [sh[0] + (HEAD_R + 3) * Math.sin(neckA), sh[1] - (HEAD_R + 3) * Math.cos(neckA)];
  const limb = (from, a1, l1, a2, l2) => {
    const j = [from[0] + l1 * Math.sin(a1), from[1] + l1 * Math.cos(a1)];
    const e = [j[0] + l2 * Math.sin(a1 + a2), j[1] + l2 * Math.cos(a1 + a2)];
    return [j, e];
  };
  const seg = (a, b, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
  const chain = (from, j, e, w1, w2, c) => { seg(from, j, w1, c); seg(j, e, w2, c); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // the arm torso-angle is measured in world terms so arms swing naturally while leaning
  const legs = P.legs.map(([t, k]) => limb(hip, t, THIGH, k, SHIN));
  const arms = P.arms.map(([u, e]) => limb(sh, u, UPPER, e, FORE));
  const far = style.back || style.color;

  // far side first (depth), then body, then near side
  chain(hip, legs[1][0], legs[1][1], 6, 5, far);
  chain(sh, arms[1][0], arms[1][1], 5, 4, far);
  if (style.scarf) { // trails behind the neck and ripples with speed
    const t = style.time || 0, n0 = [sh[0] + 2 * Math.sin(P.lean), sh[1] - 2];
    ctx.strokeStyle = style.scarf;
    let px = n0[0], py = n0[1];
    for (let i = 1; i <= 7; i++) {
      const nx = n0[0] - i * 4.6 * Math.cos(P.lean * 0.5), ny = n0[1] + i * 1.1 + Math.sin(t * 15 - i * 0.95) * i * 0.75;
      ctx.lineWidth = 5 - i * 0.5; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
      px = nx; py = ny;
    }
  }
  if (style.bag) {
    const bx = sh[0] - 9 * Math.cos(P.lean) - 2, by = sh[1] + 9 + 2 * Math.sin(P.lean);
    ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.ellipse(bx, by, 8, 9.5, P.lean, 0, TAU); ctx.fill();
    ctx.fillStyle = '#b88a1d'; ctx.fillRect(bx - 1, by - 10, 3, 4);
  }
  seg(hip, sh, 8, style.color);
  ctx.fillStyle = style.color; ctx.beginPath(); ctx.arc(head[0], head[1], HEAD_R, 0, TAU); ctx.fill();
  if (style.hood) { // hood edge + face shadow
    ctx.fillStyle = '#0d0a24aa'; ctx.beginPath(); ctx.arc(head[0] + 2.5 * Math.cos(neckA), head[1] + 2.5 * Math.sin(neckA), 4.2, -1.3 + neckA, 1.3 + neckA); ctx.fill();
  }
  if (style.cap) {
    ctx.save(); ctx.translate(head[0], head[1]); ctx.rotate(neckA);
    ctx.fillStyle = '#20182f'; ctx.fillRect(-8.5, -9.5, 17, 5); ctx.fillRect(0, -7.5, 13, 3); ctx.restore();
  }
  chain(hip, legs[0][0], legs[0][1], 6, 5, style.color);
  if (style.gun) { // compact pistol in the near hand, pointing along the forearm
    const hand = arms[0][1], a = P.arms[0][0] + P.arms[0][1];
    ctx.save(); ctx.translate(hand[0], hand[1]); ctx.rotate(Math.atan2(Math.cos(a), Math.sin(a)) + (style.gun.spin || 0));
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1b1c26'; ctx.fillRect(-2, -3.5, 17, 6); ctx.fillRect(-1, 0, 5, 9);
    ctx.fillStyle = '#8a90a8'; ctx.fillRect(-2, -3.5, 17, 1.6);
    ctx.restore();
  }
  chain(sh, arms[0][0], arms[0][1], 5, 4, style.color);
  if (style.torch) {
    const hand = arms[0][1];
    const g = ctx.createLinearGradient(hand[0], hand[1], hand[0] + 260, hand[1]);
    g.addColorStop(0, 'rgba(255,240,160,0.3)'); g.addColorStop(1, 'rgba(255,240,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); ctx.lineTo(hand[0] + 260, hand[1] - 55); ctx.lineTo(hand[0] + 260, hand[1] + 55); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
