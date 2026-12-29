import { cards, rules } from "./data";
import { Game, compatible, dist, type Command } from "./engine";
export function decide(
  g: Game,
  difficulty: number,
  profile: number,
  side = 1,
): Command[] {
  if (g.tick % rules.decisions[difficulty]) return [];
  const foes = g.units.filter((u) => u.side !== side),
    energy = g.energy[side],
    flip = (y: number) => (side ? y : 600 - y);
  const threats = foes
    .filter((u) => u.id < 12 && flip(u.y) < 345)
    .sort((a, b) => flip(a.y) - flip(b.y));
  const danger = threats[0],
    push = energy > g.energy[1 - side] + 1 || profile === 0;
  if (!danger && energy < (push ? 5 : profile === 1 ? 9 : 7)) return [];
  const lane = (Math.floor(g.tick / rules.laneTicks) + profile) % 2 ? 100 : 300;
  const ally = g.units.find((u) => u.side === side && [0, 9, 4].includes(u.id));
  const options = g.decks[side]
    .slice(0, rules.hand)
    .map((id, j) => {
      const d = cards[id],
        spell = id >= 17 && id < 20,
        building = id >= 12 && id < 17;
      const focus =
        danger || foes.filter((u) => u.id >= 21).sort((a, b) => a.hp - b.hp)[0];
      if (!focus) return;
      const x = spell
        ? focus.x
        : danger
          ? danger.x < 200
            ? 100
            : 300
          : ally?.x || lane;
      const y = spell
        ? focus.y
        : flip(
            building
              ? 201
              : danger
                ? Math.max(48, Math.min(255, flip(danger.y) - 55))
                : ally
                  ? 210
                  : 259,
          );
      const c = { id, side, x, y };
      if (!g.legal(c) && !spell && !building) {
        // Keep a legal reserve position when a tower blocks the interception point.
        c.x = x < 200 ? 151 : 249;
        c.y = flip(building ? 178 : 244);
      }
      if (!g.legal(c)) return;
      let score = danger
        ? compatible(id, danger.id)
          ? 6
          : -3
        : building
          ? profile === 1
            ? 3
            : 0
          : d.target === "Edificios"
            ? 4
            : 2;
      if (spell)
        score +=
          foes.filter((u) => dist(u, focus) < d.range).length * 2 -
          4 +
          (focus.hp < d.dmg * rules.towerSpell ? 12 : 0);
      if (g.phase === "extra" && !danger) {
        if (building) score -= 5;
        if (spell || d.target === "Edificios") score += 4;
      }
      if (ally && d.range > 50 && !building && !spell) score += 5;
      if (!danger && !push && energy - d.cost < 3) score -= 4;
      return {
        c,
        score: score * (difficulty + 0.4) + Math.sin(g.tick + j * 17) * 3,
      };
    })
    .filter((o) => !!o)
    .sort((a, b) => b.score - a.score);
  return options.length ? [options[0].c] : [];
}
