// RAG data set 2: short tips we wrote ourselves, tagged by situation (component map: "Tips (15)").
// Each tip matches a real game rule, so the AI's advice is always true for this game.
// approved: set by a human reviewer (component map step 10). Only approved tips can be retrieved.
//
// Situations come from the player's stats (see situationsFrom below):
//   hits-crate, hits-barrier, slides-late, falls-gap, jumps-early, jumps-late,
//   caught, low-lives, clean-run, misses-loot, start (nothing played yet)

export const TIPS = [
  { id: 't01', tags: ['hits-crate'], approved: true, text: 'Tap jump when the crate is about one body-length away.' },
  { id: 't02', tags: ['hits-crate', 'jumps-late'], approved: true, text: 'Crates are low. A short, early tap clears them every time.' },
  { id: 't03', tags: ['hits-barrier'], approved: true, text: 'Barriers are tall. Jump a little earlier than you would for a crate.' },
  { id: 't04', tags: ['slides-late'], approved: true, text: 'Slide as soon as a neon sign enters the screen. Sliding early is safe.' },
  { id: 't05', tags: ['slides-late'], approved: true, text: 'Swipe down or tap the left side to slide. Keep your thumb ready there.' },
  { id: 't06', tags: ['falls-gap'], approved: true, text: 'Jump right at the edge of the roof to clear wide gaps.' },
  { id: 't07', tags: ['falls-gap', 'jumps-early'], approved: true, text: 'Do not jump too far from the edge. You will drop short of the next roof.' },
  { id: 't08', tags: ['falls-gap'], approved: true, text: 'A higher roof ahead needs a full jump. Tap once, firmly, at the edge.' },
  { id: 't09', tags: ['jumps-early'], approved: true, text: 'You jump too early. Wait a beat longer before you tap.' },
  { id: 't10', tags: ['jumps-late'], approved: true, text: 'You jump late. Tap a moment sooner, the game remembers early taps.' },
  { id: 't11', tags: ['caught'], approved: true, text: 'Each hit slows you and lets the Hunter close in. Clean runs keep him back.' },
  { id: 't12', tags: ['low-lives'], approved: true, text: 'Last life: skip risky cash bags and just reach the helicopter.' },
  { id: 't13', tags: ['clean-run'], approved: true, text: 'Clean run. Finish faster for a bigger speed bonus.' },
  { id: 't14', tags: ['misses-loot'], approved: true, text: 'High cash bags need a jump. Each bag is worth 50 points.' },
  { id: 't15', tags: ['start', 'clean-run'], approved: true, text: 'Every life you still have at the helicopter is worth 100 points.' },
];

export const tipById = (id) => TIPS.find((t) => t.id === id && t.approved) || null;

// Turn the stats of the last section into situation tags.
export function situationsFrom(stats, timing) {
  const s = [];
  const h = stats.recentHits || stats.hits;
  if (h.crate) s.push('hits-crate');
  if (h.barrier) s.push('hits-barrier');
  if (h.sign) s.push('slides-late');
  if (h.gap) s.push('falls-gap');
  if (timing === 'early') s.push('jumps-early');
  if (timing === 'late') s.push('jumps-late');
  if (stats.catches > 0) s.push('caught');
  if (stats.livesLeft <= 1) s.push('low-lives');
  if (stats.lootMissed > 0) s.push('misses-loot');
  if (!s.length) s.push(stats.jumps || stats.slides ? 'clean-run' : 'start');
  return s;
}

// Retrieval: tag match. Tips matching more of the player's situations rank first.
export function retrieveTips(situations, k = 3, exclude = []) {
  return TIPS
    .filter((t) => t.approved && !exclude.includes(t.id))
    .map((t, i) => ({ t, score: t.tags.filter((g) => situations.includes(g)).length * 2 + (situations.indexOf(t.tags[0]) === 0 ? 1 : 0) - i / 100 }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.t);
}
