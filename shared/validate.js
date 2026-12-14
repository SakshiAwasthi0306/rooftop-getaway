// Shared physics + course validator.
// Used by the browser (to build safe rooftops) AND by the AI route (to check what Claude designed).
// This is the "Processing" step that is kept separate from the AI: the AI proposes, code verifies.

export const PHYS = {
  G: 2600,        // gravity, px/s^2
  JUMP_V: 900,    // jump launch speed, px/s
  RUN_H: 56,      // runner hitbox height when running
  SLIDE_H: 28,    // runner hitbox height when sliding
};

export const OBSTACLE_TYPES = {
  crate:   { kind: 'jump',  w: 40, h: 40 },
  barrier: { kind: 'jump',  w: 28, h: 72 },
  // hanging neon sign: blocks from `top` px above the roof down to `clear` px above the roof
  sign:    { kind: 'slide', w: 84, top: 190, clear: 40 },
};

export const LIMITS = {
  minB: 2, maxB: 5,          // buildings per stretch
  minW: 320, maxW: 1400,     // building width
  maxRise: 50, maxDrop: 70,  // height change to the next roof
  minUpGap: 60,              // if the next roof is higher, leave a real gap
  maxObs: 4, maxLoot: 4,
};

// Time in the air before landing on a roof `rise` px higher than take-off.
export function landTime(rise = 0) {
  const v = PHYS.JUMP_V, g = PHYS.G;
  const d = v * v - 2 * g * Math.max(0, rise);
  if (d < 0) return 0;
  return (v + Math.sqrt(d)) / g;
}

// Widest gap a player can clear at this speed (30% safety margin for human timing).
export function maxGap(speed, rise = 0) {
  return Math.max(0, Math.floor(speed * landTime(Math.max(0, rise)) * 0.7 - 10));
}

// Reaction-time rules, scaled by speed.
export const edgeStart = (speed) => Math.max(200, Math.round(speed * 0.6)); // after landing
export const edgeEnd = (speed) => Math.max(160, Math.round(speed * 0.5));   // before the roof edge
export const minSpacing = (speed) => Math.max(220, Math.round(speed * 0.62)); // between obstacles

function num(v, d) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

function clampField(v, lo, hi, d, errors, label) {
  const n = Number(v);
  if (!Number.isFinite(n)) { errors.push(`${label} missing`); return d; }
  if (n < lo) { errors.push(`${label} ${Math.round(n)} below ${lo}`); return lo; }
  if (n > hi) { errors.push(`${label} ${Math.round(n)} above ${hi}`); return hi; }
  return Math.round(n);
}

/**
 * Check a stretch of rooftops and repair anything unfair or impossible.
 * Returns { chunk, errors } — errors lists every rule that was broken (empty = valid as designed).
 */
export function repairChunk(raw, speed) {
  const errors = [];
  const list = Array.isArray(raw?.buildings) ? raw.buildings : [];
  if (list.length < LIMITS.minB) errors.push(`needs at least ${LIMITS.minB} buildings (got ${list.length})`);
  if (list.length > LIMITS.maxB) errors.push(`max ${LIMITS.maxB} buildings (got ${list.length})`);

  const es = edgeStart(speed), ee = edgeEnd(speed), sp = minSpacing(speed);
  const buildings = [];
  let smokeUsed = false;

  list.slice(0, LIMITS.maxB).forEach((b0, i) => {
    const tag = `building ${i + 1}`;
    const b = {};
    b.w = clampField(b0?.w, LIMITS.minW, LIMITS.maxW, 800, errors, `${tag} w`);
    b.rise = clampField(b0?.rise ?? 0, -LIMITS.maxDrop, LIMITS.maxRise, 0, errors, `${tag} rise`);

    let g = num(b0?.gap, 100);
    if (g < 0) { errors.push(`${tag} gap negative`); g = 0; }
    if (b.rise > 0 && g < LIMITS.minUpGap) { errors.push(`${tag} gap ${Math.round(g)} too small before a higher roof (min ${LIMITS.minUpGap})`); g = LIMITS.minUpGap; }
    const mg = maxGap(speed, b.rise);
    if (g > mg) { errors.push(`${tag} gap ${Math.round(g)} is unjumpable at this speed (max ${mg})`); g = mg; }
    b.gap = Math.round(g);

    // obstacles
    const obs = (Array.isArray(b0?.obs) ? b0.obs : [])
      .map((o) => (Array.isArray(o) ? { type: o[0], at: num(o[1], NaN) } : { type: o?.type, at: num(o?.at, NaN) }))
      .filter((o) => {
        if (!OBSTACLE_TYPES[o.type]) { errors.push(`${tag} unknown obstacle "${o.type}"`); return false; }
        if (!Number.isFinite(o.at)) { errors.push(`${tag} obstacle without position`); return false; }
        return true;
      })
      .sort((a, b) => a.at - b.at);
    b.obs = [];
    let lastAt = -Infinity;
    for (const o of obs) {
      const at = Math.round(o.at);
      if (at < es || at > b.w - ee) { errors.push(`${tag} ${o.type} at ${at} outside safe zone ${es}..${b.w - ee}`); continue; }
      if (at - lastAt < sp) { errors.push(`${tag} ${o.type} at ${at} only ${at - lastAt}px after previous (min ${sp})`); continue; }
      if (b.obs.length >= LIMITS.maxObs) { errors.push(`${tag} too many obstacles`); break; }
      b.obs.push([o.type, at]);
      lastAt = at;
    }

    // loot
    b.loot = (Array.isArray(b0?.loot) ? b0.loot : [])
      .map((l) => (Array.isArray(l) ? [num(l[0], NaN), l[1] ? 1 : 0] : [num(l?.at, NaN), l?.high ? 1 : 0]))
      .filter(([at]) => Number.isFinite(at) && at >= 60 && at <= b.w - 60)
      .slice(0, LIMITS.maxLoot)
      .map(([at, h]) => [Math.round(at), h]);

    const sm = num(b0?.smoke, NaN);
    if (Number.isFinite(sm) && !smokeUsed && sm >= 100 && sm <= b.w - 100) { b.smoke = Math.round(sm); smokeUsed = true; }

    buildings.push(b);
  });

  while (buildings.length < LIMITS.minB) buildings.push({ w: 700, gap: 80, rise: 0, obs: [], loot: [[350, 0]] });
  return { chunk: { buildings }, errors };
}
