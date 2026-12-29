import { cards, rules as r, valid } from "./data";
export type Point = { x: number; y: number };
export type Command = Point & { side: number; id: number };
export type Unit = Command & {
  uid: number;
  hp: number;
  max: number;
  cd: number;
  life: number;
  wait: number;
  slow: number;
  hit: number;
  swing: number;
  moving: boolean;
  charged: boolean;
  radius: number;
};
type Shot = Point & { from: Unit; to: Unit; dmg: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const compatible = (id: number, target: number) =>
  cards[id].target === "Todos" ||
  (cards[id].target === "Edificios"
    ? target >= 12
    : cards[id].target === "Suelo" && target !== 1);
const dt = 1 / r.hz;
export class Game {
  tick = 0;
  phase: "battle" | "extra" | "end" = "battle";
  winner = -1;
  energy = [r.start, r.start];
  score = [0, 0];
  decks: number[][];
  units: Unit[] = [];
  serial = 0;
  shots: Shot[] = [];
  pool: Shot[] = [];
  clouds: (Command & { next: number; left: number })[] = [];
  events: (Command & { type: string })[] = [];
  constructor(a: number[], b: number[]) {
    if (!valid(a) || !valid(b)) throw Error("Mazo incorrecto");
    this.decks = [[...a], [...b]];
    for (const side of [0, 1])
      for (const x of [100, 200, 300]) {
        const y = x === 200 ? 53 : 127;
        this.spawn({ side, id: x === 200 ? 22 : 21, x, y: side ? y : 600 - y });
      }
  }
  get time() {
    return r.seconds - this.tick / r.hz;
  }
  spawn(c: Command, scale = 1, life = Infinity) {
    const d = cards[c.id],
      hp = d.hp * scale;
    const u = {
      ...c,
      uid: ++this.serial,
      hp,
      max: hp,
      life: c.id >= 12 && c.id < 17 ? r.buildingLife : life,
      cd: 0,
      wait: d.delay,
      slow: 0,
      hit: 0,
      swing: 0,
      moving: false,
      charged: true,
      radius: c.id >= 21 ? 26 : c.id >= 12 ? 20 : 11,
    };
    this.units.push(u);
    return u;
  }
  legal(c: Command) {
    const { side: s, id, x, y } = c;
    if (
      this.phase === "end" ||
      !this.decks[s]?.slice(0, r.hand).includes(id) ||
      this.energy[s] < cards[id].cost ||
      !(x >= 15 && x <= 385 && y >= 20 && y <= 580)
    )
      return false;
    if (id >= 17 && id < 20) return true;
    return (
      (s ? r.river - y : y - r.river) >=
        r.bank + (id >= 12 && id < 17 ? 15 : 0) &&
      !this.units.some(
        (u) =>
          u.id >= 12 && dist(u, c) < u.radius + (id >= 12 && id < 17 ? 21 : 8),
      )
    );
  }
  play(c: Command) {
    if (!this.legal(c)) return false;
    const { id, side: s } = c,
      d = cards[id],
      deck = this.decks[s];
    this.energy[s] -= d.cost;
    deck.splice(deck.indexOf(id), 1);
    deck.push(id);
    this.events.push({ ...c, type: "cast" });
    if (id === 19)
      this.clouds.push({ ...c, left: r.cloudPulses, next: this.tick });
    else if (id === 17 || id === 18)
      this.area(c, d.range, d.dmg, id === 18 ? r.stormSlow : 0);
    else
      for (let j = 0; j < d.count; j++) {
        const u = this.spawn(
          {
            ...c,
            x: Math.max(12, Math.min(388, c.x + 24 * (j - (d.count - 1) / 2))),
            id: id === 20 ? 0 : id,
          },
          id === 20 ? r.stampedeHealth : 1,
          id === 20 ? r.stampedeSeconds : Infinity,
        );
        if (id === 20) u.wait = d.delay;
      }
    return true;
  }
  damage(u: Unit, n: number, slow = 0) {
    if (u.hp <= 0) return;
    u.hp -= n;
    u.hit = 0.14;
    u.slow = Math.max(u.slow, slow);
    if (u.hp <= 0 && u.id >= 21 && this.phase !== "end") {
      this.score[1 - u.side]++;
      if (u.id === 22 || this.phase === "extra") this.finish(1 - u.side);
    }
  }
  finish(side: number) {
    this.phase = "end";
    this.winner = side;
  }
  area(c: Command, range: number, n: number, slow = 0) {
    for (const u of this.units)
      if (
        u.side !== c.side &&
        compatible(c.id, u.id) &&
        dist(u, c) <= range + u.radius
      )
        this.damage(
          u,
          n * (u.id >= 21 && c.id >= 17 && c.id <= 19 ? r.towerSpell : 1),
          slow,
        );
  }
  attack(a: Unit, b: Unit, n: number) {
    if (cards[a.id].area)
      this.area({ ...a, x: b.x, y: b.y }, cards[a.id].area, n);
    else this.damage(b, n, a.id === 6 ? r.slipperSlow : 0);
    this.events.push({ ...b, type: "hit" });
  }
  move(a: Unit, b: Unit) {
    let { x, y } = b;
    if (a.id !== 1 && (a.y - r.river) * (b.y - r.river) < 0) {
      const bridge = r.bridges[a.x < 200 ? 0 : 1];
      x = bridge;
      y =
        Math.abs(a.x - x) > 10
          ? a.y < r.river
            ? r.river - r.bank - 2
            : r.river + r.bank + 2
          : a.y < r.river
            ? r.river + r.bank + 3
            : r.river - r.bank - 3;
    }
    const angle = Math.atan2(y - a.y, x - a.x),
      step =
        dt *
        (a.life < Infinity ? cards[20].speed : cards[a.id].speed) *
        (a.slow > 0 ? r.slow : 1);
    a.x += Math.cos(angle) * step;
    a.y += Math.sin(angle) * step;
    a.moving = true;
  }
  act(a: Unit) {
    const d = cards[a.id === 0 && Number.isFinite(a.life) ? 20 : a.id];
    a.moving = false;
    a.wait -= dt;
    a.life -= dt;
    a.hit -= dt;
    a.swing = Math.max(0, a.swing - dt);
    a.slow -= dt;
    a.cd -= dt * (a.slow > 0 ? r.slow : 1);
    if (a.life <= 0) a.hp = 0;
    if (a.hp <= 0 || a.wait > 0) return;
    if (a.id === 13 || a.id === 15) {
      if (a.cd <= 0) {
        this.spawn(
          {
            id: a.id === 13 ? 5 : 0,
            x: a.x,
            y: a.y + (a.side ? 33 : -33),
            side: a.side,
          },
          a.id === 13 ? 1 : r.pigletHealth,
        );
        a.cd = d.interval;
        a.swing = 0.25;
      }
      return;
    }
    if (a.id === 14 || a.id === 16) {
      if (a.cd <= 0) {
        a.cd = d.interval;
        a.swing = 0.25;
        if (a.id === 14) this.area(a, d.range, d.dmg, r.millSlow);
        else
          for (const u of this.units)
            if (
              u.side === a.side &&
              u.id < 12 &&
              u.hp > 0 &&
              dist(a, u) < d.range
            )
              u.hp = Math.min(u.max, u.hp - d.dmg);
      }
      return;
    }
    let target: Unit | undefined,
      best = Infinity;
    for (const u of this.units) {
      if (u.side === a.side || u.hp <= 0 || !compatible(a.id, u.id)) continue;
      const gap = dist(a, u) - u.radius - a.radius;
      if (gap < best && (gap <= Math.max(r.sight, d.range) || u.id >= 21)) {
        best = gap;
        target = u;
      }
    }
    if (!target) return;
    if (best > d.range) {
      if (d.speed) this.move(a, target);
      return;
    }
    if (a.cd > 0) return;
    a.cd = d.interval;
    a.swing = 0.22;
    const n =
      (a.id === 0 && a.life < Infinity ? cards[20].dmg : d.dmg) *
      ((a.charged && d.charge) || 1);
    a.charged = false;
    if (d.range > 30)
      this.shots.push(
        Object.assign(this.pool.pop() || {}, {
          x: a.x,
          y: a.y,
          from: a,
          to: target,
          dmg: n,
        }),
      );
    else {
      this.attack(a, target, n);
      if (a.id === 11) a.hp = 0;
    }
  }
  step(commands: Command[] = []) {
    if (this.phase === "end") return;
    for (const c of commands) this.play(c);
    this.tick++;
    const mult =
      this.phase === "extra"
        ? r.overtime
        : this.time <= r.doubleAt
          ? r.double
          : 1;
    for (let i = 0; i < 2; i++)
      this.energy[i] = Math.min(r.cap, this.energy[i] + dt * r.regen * mult);
    for (const c of this.clouds)
      if (c.next <= this.tick) {
        this.area(c, cards[c.id].range, cards[c.id].dmg);
        c.left--;
        c.next += r.hz;
      }
    this.clouds = this.clouds.filter((c) => c.left);
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const p = this.shots[i],
        len = dist(p, p.to),
        t = (r.shotSpeed * dt) / len;
      if (t >= 1 || p.to.hp <= 0) {
        if (p.to.hp > 0) this.attack(p.from, p.to, p.dmg);
        this.pool.push(...this.shots.splice(i, 1));
      } else {
        p.x += (p.to.x - p.x) * t;
        p.y += (p.to.y - p.y) * t;
      }
    }
    for (const a of this.units) {
      this.act(a);
      if (a.id >= 12) continue;
      for (const b of this.units) {
        if (a === b || a.id === 1 || b.id === 1) continue;
        const l = dist(a, b),
          push = (a.radius + b.radius - l) * 0.32;
        if (push > 0) {
          a.x += l ? ((a.x - b.x) * push) / l : a.uid < b.uid ? -1 : 1;
          a.y += l ? ((a.y - b.y) * push) / l : 0;
        }
      }
      a.x = Math.min(389, Math.max(11, a.x));
      a.y = Math.max(12, Math.min(588, a.y));
      if (
        a.id !== 1 &&
        Math.abs(a.y - r.river) < 30 &&
        r.bridges.every((x) => Math.abs(a.x - x) > 20)
      )
        a.y = a.y < r.river ? r.river - 30 : r.river + 30;
    }
    this.units = this.units.filter((u) => {
      if (u.hp <= 0) this.events.push({ ...u, type: "dead" });
      return u.hp > 0;
    });
    if (this.time <= 0 && this.phase === "battle") {
      if (this.score[0] === this.score[1]) this.phase = "extra";
      else this.finish(this.score[0] > this.score[1] ? 0 : 1);
    }
    if (this.events.length > 80) this.events.splice(0, this.events.length - 80);
  }
}
