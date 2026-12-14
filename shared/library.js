// RAG data set 1: rooftop sections we designed by hand (component map: "Rooftop sections (10)").
// The AI never invents a layout. It picks one of these by ID, and code checks the pick.
//
// Building format: { w, gap, rise, obs: [[type, at]], loot: [[at, high]] }
//   w     = roof width (px)            gap  = empty air after this roof (px)
//   rise  = how much higher the NEXT roof is (negative = drop down)
//   obs   = obstacles: crate | barrier (jump) | sign (slide), `at` px from the roof's left edge
//   loot  = cash bags; high = 1 means you must jump to grab it
//
// approved: set by a human reviewer (component map step 10). Only approved sections can be retrieved.

export const LIBRARY = [
  { id: 'intro-1', tags: ['intro'], difficulty: 1, approved: true, note: 'Warm-up: one crate, short gaps.',
    buildings: [
      { w: 1000, gap: 0, rise: 0, obs: [], loot: [[400, 0], [600, 0], [800, 0]] },
      { w: 900, gap: 110, rise: 0, obs: [['crate', 420]], loot: [[250, 0]] },
      { w: 800, gap: 100, rise: -30, obs: [], loot: [[420, 1]] },
    ] },

  { id: 'jump-1', tags: ['jump'], difficulty: 1, approved: true, note: 'Crates and one barrier, gentle gaps.',
    buildings: [
      { w: 900, gap: 90, rise: 0, obs: [['crate', 350], ['crate', 650]], loot: [[500, 1]] },
      { w: 800, gap: 100, rise: 20, obs: [['barrier', 400]], loot: [[250, 0]] },
      { w: 700, gap: 90, rise: -20, obs: [['crate', 360]], loot: [] },
    ] },
  { id: 'slide-1', tags: ['slide'], difficulty: 1, approved: true, note: 'Single neon signs to duck under.',
    buildings: [
      { w: 900, gap: 90, rise: 0, obs: [['sign', 380]], loot: [[650, 0]] },
      { w: 900, gap: 100, rise: -20, obs: [['sign', 300], ['crate', 620]], loot: [] },
      { w: 700, gap: 80, rise: 0, obs: [['sign', 380]], loot: [[200, 0]] },
    ] },
  { id: 'gap-1', tags: ['gap'], difficulty: 1, approved: true, note: 'Short roofs, many easy gaps.',
    buildings: [
      { w: 600, gap: 120, rise: 0, obs: [], loot: [[300, 0]] },
      { w: 550, gap: 130, rise: -40, obs: [], loot: [[280, 1]] },
      { w: 600, gap: 110, rise: 30, obs: [], loot: [] },
      { w: 700, gap: 120, rise: 0, obs: [['crate', 380]], loot: [] },
    ] },

  { id: 'jump-2', tags: ['jump', 'mixed'], difficulty: 2, approved: true, note: 'Crate-barrier pairs on rising roofs.',
    buildings: [
      { w: 1000, gap: 120, rise: 0, obs: [['crate', 320], ['barrier', 640]], loot: [[480, 1]] },
      { w: 900, gap: 130, rise: 30, obs: [['barrier', 340], ['crate', 660]], loot: [] },
      { w: 800, gap: 120, rise: -40, obs: [['crate', 290], ['crate', 580]], loot: [[440, 1]] },
    ] },
  { id: 'slide-2', tags: ['slide', 'mixed'], difficulty: 2, approved: true, note: 'Back-to-back signs, then a jump.',
    buildings: [
      { w: 1000, gap: 110, rise: 0, obs: [['sign', 320], ['sign', 640]], loot: [[480, 0]] },
      { w: 900, gap: 120, rise: -30, obs: [['crate', 330], ['sign', 650]], loot: [] },
      { w: 900, gap: 110, rise: 20, obs: [['sign', 330], ['barrier', 640]], loot: [[500, 0]] },
    ] },
  { id: 'gap-2', tags: ['gap'], difficulty: 2, approved: true, note: 'Wider gaps with big height changes.',
    buildings: [
      { w: 550, gap: 150, rise: -50, obs: [], loot: [[300, 1]] },
      { w: 600, gap: 140, rise: 40, obs: [['crate', 330]], loot: [] },
      { w: 500, gap: 160, rise: -60, obs: [], loot: [[260, 0]] },
      { w: 650, gap: 150, rise: 30, obs: [], loot: [[350, 1]] },
    ] },

  { id: 'jump-3', tags: ['jump'], difficulty: 3, approved: true, note: 'Triple jumps at full speed.',
    buildings: [
      { w: 1100, gap: 150, rise: 0, obs: [['barrier', 300], ['crate', 600], ['barrier', 880]], loot: [[750, 1]] },
      { w: 900, gap: 160, rise: 40, obs: [['crate', 320], ['barrier', 620]], loot: [] },
      { w: 900, gap: 150, rise: -50, obs: [['barrier', 320], ['crate', 620]], loot: [[470, 1]] },
    ] },
  { id: 'slide-3', tags: ['slide'], difficulty: 3, approved: true, note: 'Neon alley: three signs in a row.',
    buildings: [
      { w: 1100, gap: 140, rise: 0, obs: [['sign', 300], ['sign', 600], ['sign', 880]], loot: [[450, 0]] },
      { w: 900, gap: 150, rise: -40, obs: [['sign', 320], ['crate', 620]], loot: [] },
      { w: 1000, gap: 150, rise: 30, obs: [['crate', 300], ['sign', 600]], loot: [[760, 0]] },
    ] },
  { id: 'mixed-3', tags: ['mixed', 'gap'], difficulty: 3, approved: true, note: 'Drop, climb, then a three-obstacle roof.',
    buildings: [
      { w: 900, gap: 180, rise: -40, obs: [['sign', 300], ['crate', 600]], loot: [] },
      { w: 600, gap: 170, rise: 40, obs: [['crate', 320]], loot: [[200, 1]] },
      { w: 1100, gap: 180, rise: 0, obs: [['barrier', 300], ['sign', 580], ['crate', 860]], loot: [[440, 0]] },
    ] },
];

export const SKILLS = ['jump', 'slide', 'gap', 'mixed'];
export const sectionById = (id) => LIBRARY.find((c) => c.id === id && c.approved) || null;

/**
 * Retrieval: tag match on the player's weakest skill and the current level.
 * Only sections at or below the level's difficulty can be picked, so the AI cannot make a level unfair.
 * focus: 'jump' | 'slide' | 'gap' | 'mixed' | 'intro'
 */
export function retrieveChunks({ focus = 'mixed', difficulty = 1, k = 3, exclude = [] } = {}) {
  return LIBRARY
    .filter((c) => c.approved)
    .filter((c) => (focus === 'intro' ? c.tags.includes('intro') : !c.tags.includes('intro')))
    .filter((c) => !exclude.includes(c.id))
    .filter((c) => c.difficulty <= difficulty) // never harder than the current level
    .map((c) => ({
      c,
      score: (c.tags.includes(focus) ? 3 : 0) + (c.tags.includes('mixed') ? 0.5 : 0) + 2 - (difficulty - c.difficulty) * 1.5,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.c);
}
