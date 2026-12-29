import { useState, lazy, Suspense } from "react";
import {
  Settings,
  BookOpen,
  Swords,
  X,
  Lock,
  Check,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useSave, update, sound } from "./store";
import {
  cards,
  arenas,
  rivals,
  difficulties,
  kind,
  profiles,
  level,
} from "./data";
import type { Match } from "./Battle";
import { Art } from "./Art";
const Battle = lazy(() =>
  import("./Battle").then((m) => ({ default: m.Battle })),
);
const quick = "Batalla rápida",
  train = "Entrenamiento",
  campaign = "Campaña",
  deck = "Mi mazo",
  stats = "Logros";
export default function App() {
  const p = useSave(),
    [page, show] = useState(""),
    [match, start] = useState<Match>(),
    [arena, setArena] = useState(0),
    [difficulty, diff] = useState(1),
    [detail, inspect] = useState(-1),
    [filter, setFilter] = useState("Todas"),
    [swap, setSwap] = useState(-1),
    [editing, edit] = useState(false);
  const practice = page === train,
    active = practice ? p.practice : p.deck,
    d = cards[detail],
    max = practice ? 7 : Math.min(7, Math.floor(p.progress / 5));
  function open(s: string) {
    show(s);
    edit(false);
    inspect(-1);
    setSwap(-1);
    setFilter("Todas");
    setArena(Math.min(7, Math.floor(p.progress / 5)));
  }
  function play(i = arena * 5 + difficulty) {
    start({
      mode: page,
      arena,
      level: i,
      difficulty:
        page === campaign
          ? rivals[i].difficulty
          : page === "Tutorial"
            ? 0
            : difficulty,
    });
    show("");
  }
  function tile(id: number, inDeck = false) {
    const locked = !practice && level(id) > p.progress;
    return (
      <button
        key={id}
        className={"card " + (locked ? "locked" : "")}
        onClick={() => {
          if (inDeck && swap >= 0) {
            update({
              [practice ? "practice" : "deck"]: active.map((n) =>
                n === id ? swap : n,
              ),
            });
            setSwap(-1);
          } else inspect(id);
        }}
      >
        <Art id={id} />
        <em>{cards[id].cost}</em>
        {locked ? <Lock /> : !inDeck && active.includes(id) && <Check />}
        <small>{cards[id].name}</small>
      </button>
    );
  }
  const selector = (
    <div className="selector">
      <button
        disabled={!arena}
        aria-label="Anterior"
        onClick={() => setArena(arena - 1)}
      >
        <ChevronLeft />
      </button>
      <div
        style={{
          backgroundImage:
            "linear-gradient(transparent,#132632bd),url(/map" +
            arena +
            ".webp)",
        }}
      >
        Arena {arena + 1}
        <strong>{arenas[arena]}</strong>
      </div>
      <button
        disabled={arena >= 7}
        aria-label="Siguiente"
        onClick={() => setArena(arena + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
  return (
    <MotionConfig reducedMotion={p.animations ? "user" : "always"}>
      <main
        data-motion={p.animations}
        onClickCapture={(e) => {
          if (!match && (e.target as Element).closest("button")) sound("click");
        }}
      >
        {match ? (
          <Suspense fallback={<h2>Preparando la arena…</h2>}>
            <Battle
              match={match}
              exit={() => {
                start(undefined);
                open(match.mode);
              }}
            />
          </Suspense>
        ) : (
          <>
            <header>
              <button className="player" onClick={() => open(stats)}>
                <Art id={2} />
                <span>
                  Bellotero
                  <small>
                    <Art id={24} />
                    {p.trophies}
                  </small>
                </span>
              </button>
              <button aria-label="Tutorial" onClick={() => open("Tutorial")}>
                <BookOpen />
              </button>
              <button aria-label="Ajustes" onClick={() => open("Ajustes")}>
                <Settings />
              </button>
            </header>
            <section className="hero">
              <h1 aria-label="Clash de la Dehesa">
                <span>CLASH</span>
                <b>DE LA</b>
                <span>DEHESA</span>
              </h1>
              <button className="cta" onClick={() => open(quick)}>
                <Swords />
                Batalla rápida
              </button>
            </section>
            <nav>
              {[campaign, deck, train, stats].map((s, i) => (
                <button key={s} onClick={() => open(s)}>
                  <Art id={[22, 5, 0, 24][i]} />
                  {s}
                </button>
              ))}
            </nav>
            {page && (
              <div
                className="overlay"
                onClick={(e) => {
                  if (e.target === e.currentTarget) open("");
                }}
              >
                <motion.div
                  key={page + editing}
                  className={
                    "panel " + (editing || page === deck ? "wide" : "")
                  }
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="title">
                    <h2>{editing ? "Mazo de práctica" : page}</h2>
                    <button
                      aria-label="Cerrar"
                      onClick={() => (editing ? edit(false) : open(""))}
                    >
                      <X />
                    </button>
                  </div>
                  <article>
                    {page === "Ajustes" &&
                      (["sound", "music", "animations"] as const).map(
                        (k, i) => (
                          <button
                            className="row"
                            key={k}
                            onClick={() => {
                              update({ [k]: !p[k] });
                              sound("click");
                            }}
                          >
                            {["Sonido", "Música", "Animaciones"][i]}
                            <b>{p[k] ? "Sí" : "No"}</b>
                          </button>
                        ),
                      )}
                    {page === "Tutorial" && (
                      <>
                        <Art id={0} />
                        <p>
                          Destruye la fortaleza roja o derriba más torres en
                          tres minutos. En empate, la siguiente torre decide.
                        </p>
                        <p>
                          Arrastra cartas al campo azul. Las bellotas se
                          recargan solas, el doble en el último minuto. Los
                          hechizos de daño llegan a cualquier punto.
                        </p>
                        <button className="cta" onClick={() => play(0)}>
                          Aprender jugando
                        </button>
                      </>
                    )}
                    {page === stats && (
                      <>
                        <Art id={24} />
                        <h3>{p.trophies} trofeos</h3>
                        <p>
                          {p.wins} victorias en {p.games} partidas · {p.towers}{" "}
                          torres
                        </p>
                        {[
                          "Primera victoria",
                          "Diez torres",
                          "Guardián de la Dehesa",
                          "Conquista de Extremadura",
                        ].map((s, i) => (
                          <div className="row" key={s}>
                            {s}
                            {[
                              p.wins > 0,
                              p.towers >= 10,
                              p.progress >= 5,
                              p.progress === 40,
                            ][i] ? (
                              <Check />
                            ) : (
                              <Lock />
                            )}
                          </div>
                        ))}
                      </>
                    )}
                    {page === campaign && (
                      <>
                        {selector}
                        <p>{p.progress} / 40 batallas superadas</p>
                        {rivals.slice(arena * 5, arena * 5 + 5).map((r, j) => {
                          const i = arena * 5 + j;
                          return (
                            <button
                              className="row"
                              key={i}
                              disabled={i > p.progress}
                              onClick={() => play(i)}
                            >
                              <span>
                                {i + 1}. {r.name}
                                <small>
                                  {profiles[r.profile]} ·{" "}
                                  {difficulties[r.difficulty]}
                                </small>
                              </span>
                              {i > p.progress ? (
                                <Lock />
                              ) : i < p.progress ? (
                                <Check />
                              ) : (
                                <Swords />
                              )}
                            </button>
                          );
                        })}
                      </>
                    )}
                    {(page === quick || (practice && !editing)) && (
                      <>
                        {selector}
                        {arena > max ? (
                          <p>
                            Supera la batalla {arena * 5} para desbloquear esta
                            arena.
                          </p>
                        ) : (
                          <>
                            <div className="filters">
                              {difficulties.map((s, i) => (
                                <button
                                  key={i}
                                  className={difficulty === i ? "on" : ""}
                                  onClick={() => diff(i)}
                                >
                                  {s}
                                </button>
                              ))}
                            </div>
                            {practice && (
                              <>
                                <p>
                                  Todas las cartas disponibles · Sin trofeos
                                </p>
                                <button onClick={() => edit(true)}>
                                  Editar mazo de práctica
                                </button>
                              </>
                            )}
                            <button className="cta" onClick={() => play()}>
                              <Swords />
                              ¡A luchar!
                            </button>
                          </>
                        )}
                      </>
                    )}
                    {(page === deck || editing) && (
                      <>
                        <h3>
                          {swap >= 0
                            ? "Elige a quién sustituye " + cards[swap].name
                            : "Coste medio · " +
                              (
                                active.reduce(
                                  (a, id) => a + cards[id].cost,
                                  0,
                                ) / active.length
                              ).toFixed(1) +
                              " bellotas"}
                        </h3>
                        <div className="grid">
                          {active.map((i) => tile(i, true))}
                        </div>
                        {swap >= 0 ? (
                          <button onClick={() => setSwap(-1)}>Cancelar</button>
                        ) : (
                          <>
                            <h3>
                              Colección ·{" "}
                              {practice
                                ? 21
                                : cards
                                    .slice(0, 21)
                                    .filter((_, i) => level(i) <= p.progress)
                                    .length}
                              /21
                            </h3>
                            <div className="filters">
                              {["Todas", "Tropas", "Edificios", "Hechizos"].map(
                                (s) => (
                                  <button
                                    key={s}
                                    className={filter === s ? "on" : ""}
                                    onClick={() => setFilter(s)}
                                  >
                                    {s}
                                  </button>
                                ),
                              )}
                            </div>
                            <div className="grid">
                              {cards
                                .slice(0, 21)
                                .map((_, i) =>
                                  filter === "Todas" || filter === kind(i)
                                    ? tile(i)
                                    : null,
                                )}
                            </div>
                          </>
                        )}
                        {d && (
                          <div className="overlay">
                            <div className="panel compact">
                              <Art id={detail} />
                              <h2>{d.name}</h2>
                              <p>{d.desc}</p>
                              <p>
                                {d.cost} bellotas · {d.target} · ×{d.count}
                              </p>
                              <p>
                                Vida {d.hp} · {d.dmg < 0 ? "Cura" : "Daño"}{" "}
                                {Math.abs(d.dmg)} · Alcance {d.range}
                                <br />
                                Velocidad {d.speed} · Intervalo {d.interval} s ·
                                Despliegue {d.delay} s
                              </p>
                              {!practice && level(detail) > p.progress ? (
                                <p>Supera la batalla {level(detail)}</p>
                              ) : (
                                !active.includes(detail) && (
                                  <button
                                    className="cta"
                                    onClick={() => {
                                      setSwap(detail);
                                      inspect(-1);
                                      document
                                        .querySelector("article")
                                        ?.scrollTo(0, 0);
                                    }}
                                  >
                                    Añadir al mazo
                                  </button>
                                )
                              )}
                              <button onClick={() => inspect(-1)}>
                                Volver
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </article>
                </motion.div>
              </div>
            )}
          </>
        )}
      </main>
    </MotionConfig>
  );
}
