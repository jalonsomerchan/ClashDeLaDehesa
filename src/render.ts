import {
  Application,
  Assets,
  Graphics,
  Rectangle,
  Sprite,
  Texture,
} from "pixi.js";
import { Game, type Command } from "./engine";
import { cards } from "./data";
import { sound, useSave } from "./store";
export async function board(
  host: HTMLElement,
  g: Game,
  arena: number,
  ghost: () => Command | undefined,
) {
  const app = new Application();
  await app.init({
    width: 400,
    height: 600,
    resolution: Math.min(devicePixelRatio, 2),
    antialias: true,
    backgroundAlpha: 0,
    preference: "webgl",
  });
  const [sheet, towers, map] = await Promise.all(
    ["/atlas.webp", "/towers.webp", "/map" + arena + ".webp"].map((p) =>
      Assets.load<Texture>(p),
    ),
  );
  const tex = Array.from({ length: 25 }, (_, i) => {
    const tower = i === 21 || i === 22,
      n = tower ? 4 : 5,
      j = tower ? arena * 2 + i - 21 : i;
    return new Texture({
      source: (tower ? towers : sheet).source,
      frame: new Rectangle((j % n) * 192, Math.floor(j / n) * 192, 192, 192),
    });
  });
  const bg = app.stage.addChild(new Sprite(map));
  bg.width = 400;
  bg.height = 600;
  const ground = app.stage.addChild(new Graphics()),
    front = new Graphics();
  const sprites: Sprite[] = [];
  let used = 0;
  function draw(id: number, x: number, y: number, size: number) {
    let s = sprites[used++];
    if (!s) {
      s = new Sprite(tex[id]);
      s.anchor.set(0.5);
      sprites.push(s);
      app.stage.addChildAt(s, app.stage.children.length - 1);
    }
    s.texture = tex[id];
    s.visible = true;
    s.position.set(x, y);
    s.width = s.height = size;
    s.scale.x = Math.abs(s.scale.x);
    s.rotation = 0;
    s.tint = 0xffffff;
    s.alpha = 1;
    return s;
  }
  app.stage.addChild(front);
  const particles = Array.from({ length: 90 }, () => ({
    x: 0,
    y: 0,
    t: 0,
    id: 0,
    dx: 0,
    dy: 0,
  }));
  let cursor = 0,
    last = -10;
  host.appendChild(app.canvas);
  app.ticker.add(() => {
    const motion = useSave.getState().animations,
      t = motion ? g.tick / 30 : 0;
    used = 0;
    ground.clear();
    front.clear();
    if (motion)
      for (let i = 0; i < 16; i++)
        ground
          .ellipse((i * 71 + t * 17) % 400, 300 + Math.sin(i * 5) * 8, 3, 1)
          .fill({ color: 0xffffff, alpha: 0.4 });
    for (const c of g.clouds)
      ground
        .circle(c.x, c.y, cards[c.id].range)
        .fill({ color: 0xe63418, alpha: 0.35 });
    for (const u of g.units) {
      const { x, y, id } = u,
        col = u.side ? 0xff493d : 0x26c4ff,
        size =
          id === 22
            ? 82
            : id >= 21
              ? 65
              : id >= 12
                ? 51
                : [0, 4, 9].includes(id)
                  ? 46
                  : 36;
      ground
        .ellipse(x, y + 5, size * 0.41, size * 0.2)
        .fill({ color: 0x231813, alpha: 0.38 })
        .stroke({ width: 2, color: col });
      if ([14, 16].includes(id))
        ground
          .circle(x, y, cards[id].range)
          .fill({ color: id === 16 ? 0x39ff96 : 0x72ffff, alpha: 0.14 });
      const bounce = motion ? Math.sin(t * (u.moving ? 18 : 4) + u.uid) : 0;
      const sy = y - size * 0.22 - (id === 1 ? 17 : 0);
      const s = draw(
        id,
        x,
        sy -
          (u.moving ? Math.abs(bounce) * 4 : 0) +
          (motion ? Math.max(0, u.swing) * 26 * (u.side ? 1 : -1) : 0),
        size,
      );
      if (u.wait > 0) s.alpha = 0.54;
      if (id === 1 && motion) s.width += bounce * 4;
      if (id < 12) {
        s.rotation = bounce * (u.moving ? 0.13 : 0.035);
        s.height += bounce * 1.6;
      }
      if (u.side && id < 12) s.scale.x = -Math.abs(s.scale.x);
      else s.scale.x = Math.abs(s.scale.x);
      s.tint =
        u.hit > 0
          ? 0xff7766
          : u.slow > 0
            ? 0x87daff
            : u.side && id >= 21
              ? 0xffb5a8
              : 0xffffff;
      if (id >= 21 && u.hp < u.max * 0.5) {
        front
          .circle(x + 8, sy - 10, 6 + Math.sin(t * 9) * 2)
          .fill(0xff7829)
          .circle(x + 8, sy - 9, 3)
          .fill(0xffe447);
      }
      const w = size * 0.8,
        top = Math.max(2, sy - size * 0.5 - 5);
      front
        .roundRect(x - w / 2 - 1, top - 1, w + 2, 6, 2)
        .fill(0x291e22)
        .rect(x - w / 2, top, (w * u.hp) / u.max, 4)
        .fill(col);
    }
    for (const p of g.shots) {
      if (p.from.id === 3) draw(17, p.x, p.y, 15).rotation = t * 12;
      else
        front
          .circle(p.x, p.y, 5)
          .fill(0xff9827)
          .circle(p.x, p.y, 3)
          .fill(0xffffc4);
    }
    for (const e of g.events.splice(0)) {
      if (e.type !== "hit" || g.tick - last > 4) {
        sound(e.type);
        last = g.tick;
      }
      if (!motion) continue;
      for (let j = 0; j < (e.type === "dead" ? 14 : 6); j++) {
        const p = particles[cursor++ % particles.length];
        Object.assign(p, {
          x: e.x,
          y: e.y,
          t: 1,
          id: j === 0 && e.type !== "hit" ? e.id : -1,
          dx: Math.sin(j * 4) * 2,
          dy: Math.cos(j * 4) * 2,
        });
      }
    }
    for (const p of particles)
      if (p.t > 0) {
        const f = app.ticker.deltaTime;
        p.t -= 0.035 * f;
        p.x += p.dx * f;
        p.y += p.dy * f;
        if (p.t <= 0) continue;
        if (p.id < 0) front.circle(p.x, p.y, 4 * p.t).fill(0xffe674);
        else {
          const s = draw(p.id, p.x, p.y, 65 * p.t);
          s.rotation = 1 - p.t;
          s.alpha = p.t;
        }
      }
    const c = ghost();
    if (c) {
      const ok = g.legal(c),
        color = ok ? 0x61ffbe : 0xff524b;
      if (c.id < 17 || c.id === 20)
        front
          .rect(0, 0, 400, c.id >= 12 && c.id < 17 ? 347 : 332)
          .fill({ color: 0xdb1826, alpha: 0.25 });
      front
        .circle(c.x, c.y, Math.max(20, cards[c.id].range))
        .fill({ color, alpha: 0.2 })
        .stroke({ width: 2, color });
      draw(c.id, c.x, c.y, 46).alpha = 0.8;
    }
    for (let i = used; i < sprites.length; i++) sprites[i].visible = false;
  });
  return () => app.destroy(true, { children: true });
}
