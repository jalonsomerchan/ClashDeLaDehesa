import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { Game, compatible } from "./engine";
import { rules, starter, valid, rivals } from "./data";
import { decide } from "./ai";
import { read, write, initial } from "./store";
const game = () => new Game(starter, starter);
test("mazos únicos y válidos", () => {
  expect(valid([...starter.slice(1), 2])).toBe(false);
  expect(rivals.every((r) => valid(r.deck))).toBe(true);
  expect(new Set(rivals.map((r) => r.deck.join())).size).toBe(40);
});
test("coste, lado y ciclo", () => {
  const g = game(),
    c = { side: 0, id: 0, x: 100, y: 355 };
  expect(g.play({ ...c, y: 245 })).toBe(false);
  expect(g.play(c)).toBe(true);
  expect(g.energy[0]).toBe(0);
  expect(g.decks[0].at(-1)).toBe(0);
  expect(g.play(c)).toBe(false);
});
test("energía doble y límite", () => {
  const g = game();
  g.tick = 120 * rules.hz;
  g.step();
  expect(g.energy[0]).toBeCloseTo(5 + (2 * rules.regen) / rules.hz, 6);
  for (let i = 0; i < 500; i++) g.step();
  expect(g.energy).toEqual([10, 10]);
});
test("objetivos y combate por puente", () => {
  expect(compatible(4, 1)).toBe(false);
  expect(compatible(2, 1)).toBe(true);
  const g = game();
  g.play({ side: 0, id: 0, x: 162, y: 371 });
  for (let i = 0; i < 320; i++) {
    g.step();
    const pig = g.units.find((u) => u.id === 0);
    if (pig && Math.abs(pig.y - 300) < 28)
      expect(Math.abs(pig.x - 100)).toBeLessThan(21);
  }
  expect(g.units.find((u) => u.side === 1 && u.x === 100)!.hp).toBeLessThan(
    1480,
  );
});
test("fortaleza, reloj y muerte súbita", () => {
  const g = game();
  g.damage(g.units[1], 3000);
  expect(g.winner).toBe(1);
  const b = game();
  b.damage(b.units[3], 2000);
  b.tick = 5399;
  b.step();
  expect(b.winner).toBe(0);
  const c = game();
  c.tick = 5399;
  c.step();
  expect(c.phase).toBe("extra");
  c.damage(c.units[0], 2000);
  expect(c.winner).toBe(1);
});
test("la IA respeta el presupuesto y termina partidas", () => {
  for (let i = 0; i < 40; i++) {
    const g = new Game(starter, rivals[i].deck);
    for (let j = 0; j < 36000 && g.phase !== "end"; j++) {
      const cmds = [
        ...decide(g, 1, 2, 0),
        ...decide(g, rivals[i].difficulty, i % 3),
      ];
      g.step(cmds);
      if (g.energy.some((e) => e < 0)) throw Error("Saldo negativo");
    }
    if (g.phase !== "end")
      throw Error(
        JSON.stringify([
          i,
          g.score,
          g.units.map((u) => [
            u.id,
            Math.round(u.x),
            Math.round(u.y),
            Math.round(u.hp),
          ]),
        ]),
      );
  }
}, 30000);
test("persistencia Dexie", async () => {
  await write({ ...initial, wins: 4 });
  expect((await read()).wins).toBe(4);
});
test("los comandos se pueden reproducir sin depender del render", () => {
  const a = game(),
    b = game();
  for (let tick = 0; tick < 600; tick++) {
    const commands = decide(a, 2, 0);
    a.step(commands);
    a.events.length = 0;
    b.step(structuredClone(commands));
  }
  expect(a.units).toEqual(b.units);
  expect(a.energy).toEqual(b.energy);
});
test("área, curación y ralentización", () => {
  const g = game();
  const point = { side: 0, x: 200, y: 390 };
  const guard = g.spawn({ ...point, id: 5 });
  g.damage(guard, 100);
  g.spawn({ ...point, id: 16 });
  const wolf = g.spawn({ ...point, x: 251, side: 1, id: 8 });
  g.area({ ...point, id: 18 }, 80, 20, 4);
  expect(wolf.slow).toBe(4);
  expect(wolf.hp).toBe(wolf.max - 20);
  for (let i = 0; i < 24; i++) g.step();
  expect(guard.hp).toBe(guard.max - 58);
});
