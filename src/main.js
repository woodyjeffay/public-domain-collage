import { Collage } from "./collage.js";
import { Player } from "./player.js";
import { fetchAIC, fetchCommons, shuffle } from "./sources.js";
import { TEXTS } from "../data/texts.js";
import { FILMS } from "../data/films.js";

// Passages from books, poems, and songs are switched off for now; set to true to bring them back.
const SHOW_TEXT = false;

const $ = (s) => document.querySelector(s);
const images = [];
const films = [];
const texts = SHOW_TEXT ? shuffle([...TEXTS]) : [];
const player = new Player($("#player"));

// Films are collected weekly into data/films.json; the hand-picked list stands in if that fails.
fetch("data/films.json")
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  .then((d) => d.films)
  .catch(() => FILMS)
  .then((list) => {
    films.push(...shuffle(list.map((f) => ({ ...f, kind: "film", via: "Internet Archive" }))));
  });

// Lines of poetry are collected weekly from Wikisource and join the hand-picked passages.
if (SHOW_TEXT) {
  fetch("data/poems.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => texts.push(...shuffle(d.texts)))
    .catch(() => {});
}

const collage = new Collage($("#wall"), { images, films, texts });

// Images arrive from two museums; start the wall as soon as either answers.
const load = (p, name) => p.then((items) => {
  images.push(...shuffle(items));
  collage.start();
}).catch((e) => console.warn(name, e));

Promise.allSettled([load(fetchAIC(), "aic"), load(fetchCommons(), "commons")]).then(() => {
  if (!images.length) collage.start(); // films and texts still make a wall
});

// Sound needs a gesture before a browser will play it.
$("#enter-sound").addEventListener("click", () => {
  $("#intro").classList.add("gone");
  player.start();
});
$("#enter-quiet").addEventListener("click", () => {
  $("#intro").classList.add("gone");
  player.fill().then(() => player.next().then(() => player.audio.pause()));
});

addEventListener("keydown", (e) => {
  if (e.target.closest("button, a, input")) return;
  if (e.code === "Space") { e.preventDefault(); player.toggle(); }
  if (e.key === "ArrowRight") player.next();
  if (e.key === "ArrowLeft") player.prev();
});
