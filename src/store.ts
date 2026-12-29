import Dexie from "dexie";
import { create } from "zustand";
import { starter, valid } from "./data";
import { Howl } from "howler";
export const initial = {
  deck: starter,
  practice: starter,
  wins: 0,
  games: 0,
  towers: 0,
  progress: 0,
  trophies: 0,
  music: true,
  sound: true,
  animations: true,
};
export type Save = typeof initial;
const db = new Dexie("Dehesa");
db.version(1).stores({ profile: "id" });
export async function read() {
  const s = { ...initial, ...(await db.table("profile").get(1))?.value };
  if (!valid(s.deck)) s.deck = starter;
  if (!valid(s.practice)) s.practice = starter;
  return s as Save;
}
export function write(value: Save) {
  return db.table("profile").put({ id: 1, value });
}
export const useSave = create<Save>(() => initial);
export function update(p: Partial<Save>) {
  useSave.setState(p);
  void write(useSave.getState()).catch(() =>
    alert("No se pudo guardar el progreso local."),
  );
}
const music = new Howl({ src: ["/music.mp3"], volume: 0.18, loop: true });
const fx = new Howl({
  src: ["/fx.mp3"],
  volume: 0.38,
  sprite: {
    click: [0, 430],
    cast: [1000, 700],
    hit: [2000, 390],
    dead: [3000, 890],
    win: [4000, 950],
  },
});
export function sound(s: string) {
  const p = useSave.getState();
  if (p.music && !music.playing()) music.play();
  if (!p.music) music.pause();
  if (p.sound) fx.play(s);
}
