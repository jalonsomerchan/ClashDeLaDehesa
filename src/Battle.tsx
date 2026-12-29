import { useEffect, useRef, useState } from "react";
import { Pause, Play, Castle } from "lucide-react";
import { motion } from "motion/react";
import {
  cards,
  rules,
  rivals,
  starter,
  arenas,
  level as unlockLevel,
} from "./data";
import { Game, type Command } from "./engine";
import { board } from "./render";
import { decide } from "./ai";
import { useSave, update, sound } from "./store";
import { Art } from "./Art";
export type Match = {
  mode: string;
  arena: number;
  level: number;
  difficulty: number;
};
export function Battle({ match, exit }: { match: Match; exit: () => void }) {
  const { mode, arena, level, difficulty } = match,
    p = useSave(),
    tutorial = mode === "Tutorial",
    practice = mode === "Entrenamiento",
    campaign = mode === "Campaña";
  const rival = rivals[level];
  const [prior] = useState(p.progress);
  const [g] = useState(
    () =>
      new Game(tutorial ? starter : practice ? p.practice : p.deck, rival.deck),
  );
  const host = useRef<HTMLDivElement>(null),
    ghost = useRef<Command | undefined>(undefined),
    queue = useRef<Command[]>([]);
  const [pause, setPause] = useState(false),
    [error, setError] = useState(""),
    [selected, select] = useState(-1),
    [, refresh] = useState(0);
  const [stage, setStage] = useState(0),
    step = useRef(0),
    saved = useRef(false),
    paused = useRef(false);
  useEffect(() => {
    paused.current = pause;
  }, [pause]);
  useEffect(() => {
    let stop = false,
      dispose: (() => void) | undefined,
      raf = 0,
      prev = 0,
      acc = 0;
    function frame(now: number) {
      if (!paused.current && (!tutorial || step.current > 0))
        acc += Math.min(0.2, (now - (prev || now)) / 1000);
      prev = now;
      while (acc >= 1 / rules.hz && g.phase !== "end") {
        const commands = queue.current.splice(0);
        if (!tutorial || step.current >= 3)
          commands.push(...decide(g, difficulty, rival.profile));
        g.step(commands);
        acc -= 1 / rules.hz;
        if (g.tick % 4 === 0) refresh(g.tick);
      }
      if (g.phase === "end") {
        if (!saved.current) {
          saved.current = true;
          if (g.winner === 0) sound("win");
          if (!practice && !tutorial) {
            const s = useSave.getState(),
              win = Number(g.winner === 0);
            update({
              games: s.games + 1,
              wins: s.wins + win,
              towers: s.towers + g.score[0],
              trophies: s.trophies + win * rules.reward,
              progress:
                campaign && win ? Math.max(s.progress, level + 1) : s.progress,
            });
          }
        }
        refresh(-1);
        return;
      }
      raf = requestAnimationFrame(frame);
    }
    board(host.current!, g, arena, () => ghost.current)
      .then((fn) => {
        if (stop) fn();
        else {
          dispose = fn;
          raf = requestAnimationFrame(frame);
        }
      })
      .catch(() =>
        setError("No se pudo iniciar WebGL. Activa la aceleración gráfica."),
      );
    const hide = () => {
      if (document.hidden) setPause(true);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      stop = true;
      dispose?.();
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [g, arena, difficulty, rival, level, campaign, practice, tutorial]);
  function point(e: React.PointerEvent, id = selected) {
    const rect = host.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * 400) / rect.width,
      y: ((e.clientY - rect.top) * 600) / rect.height,
      id,
      side: 0,
    };
  }
  const seconds = Math.ceil(Math.abs(g.time)),
    guide = [0, 2, 17][stage];
  return (
    <div
      className="battle"
      onPointerMove={(e) => {
        if (selected >= 0) ghost.current = point(e);
      }}
      onPointerCancel={() => {
        ghost.current = undefined;
        select(-1);
      }}
      onPointerUp={(e) => {
        if (selected < 0 || pause) return;
        const c = point(e);
        if (c.y > 600) {
          ghost.current = undefined;
          return;
        }
        if (!g.legal(c)) {
          ghost.current = undefined;
          return;
        }
        if (!queue.current.length) {
          queue.current.push(c);
          step.current++;
          setStage(step.current);
          select(-1);
          ghost.current = undefined;
        }
      }}
    >
      <div className="hud">
        <span className="blue">
          <Castle />
          {g.score[0]}
        </span>
        <b>
          {g.phase === "extra" ? "+ " : ""}
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </b>
        <span className="red">
          {g.score[1]}
          <Castle />
        </span>
        <button
          aria-label="Pausa"
          onClick={() => {
            select(-1);
            ghost.current = undefined;
            setPause(true);
          }}
        >
          <Pause />
        </button>
      </div>
      <div className="field" ref={host} />
      <div className="tray">
        <div className="hint">
          {tutorial && guide !== undefined
            ? [
                "Arrastra el cerdo junto al puente de tu lado",
                "Usa el pastor cuando tengas 3 bellotas",
                "Lanza nabos sobre una torre roja",
              ][stage]
            : selected >= 0
              ? cards[selected].name +
                " · " +
                cards[selected].cost +
                " bellotas"
              : g.phase === "extra"
                ? "Muerte súbita · ×" + rules.overtime
                : g.time <= rules.doubleAt
                  ? "Bellotas · ×" + rules.double
                  : arenas[arena] + " · " + rival.name}
        </div>
        <div className="hand">
          {g.decks[0].slice(0, 5).map((id, i) => (
            <button
              key={id}
              aria-label={cards[id].name}
              className={
                "card " +
                (selected === id ? "chosen " : "") +
                (i === 4 ? "next" : "")
              }
              disabled={
                i === 4 ||
                cards[id].cost > g.energy[0] ||
                (tutorial && guide !== undefined && guide !== id)
              }
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                select(id);
                ghost.current = point(e, id);
              }}
            >
              {i === 4 && <small>Después</small>}
              <Art id={id} />
              <em>{cards[id].cost}</em>
            </button>
          ))}
        </div>
        <div className="energy">
          <Art id={23} />
          {Math.floor(g.energy[0])}
          <div>
            <i style={{ width: (g.energy[0] / rules.cap) * 100 + "%" }} />
          </div>
        </div>
      </div>
      {(pause || g.phase === "end" || error) && (
        <div className="overlay">
          <motion.div
            className="panel compact"
            initial={{ scale: 0.7 }}
            animate={{ scale: 1 }}
          >
            <h2>
              {error ||
                (pause ? "Pausa" : g.winner === 0 ? "¡Victoria!" : "Derrota")}
            </h2>
            <h3>
              {g.score[0]} — {g.score[1]}
            </h3>
            {pause && !error ? (
              <button className="cta" onClick={() => setPause(false)}>
                <Play /> Continuar
              </button>
            ) : (
              g.winner === 0 &&
              !practice &&
              !tutorial && (
                <p>
                  +{rules.reward} trofeos{" "}
                  {campaign && " · " + p.progress + "/40 batallas superadas"}
                </p>
              )
            )}
            {!pause &&
              campaign &&
              p.progress > prior &&
              cards
                .slice(0, 21)
                .map((c, i) =>
                  unlockLevel(i) === p.progress ? (
                    <p key={i}>Nueva carta · {c.name}</p>
                  ) : null,
                )}
            {!pause &&
              campaign &&
              p.progress > prior &&
              p.progress % 5 === 0 &&
              p.progress < 40 && <p>Nueva arena · {arenas[p.progress / 5]}</p>}
            <button onClick={exit}>
              {pause ? "Abandonar" : "Volver al menú"}
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
