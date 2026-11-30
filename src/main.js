import { Collage } from "./collage.js";
import { Player } from "./player.js";
import { fetchAIC, fetchCommons, shuffle } from "./sources.js";
import { TEXTS } from "../data/texts.js";
import { FILMS } from "../data/films.js";

const $ = (s) => document.querySelector(s);
const images = [];
const films = [];
const player = new Player($("#player"));

// Films are collected weekly into data/films.json; the hand-picked list stands in if that fails.
fetch("data/films.json")
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  .then((d) => d.films)
  .catch(() => FILMS)
  .then((list) => {
    films.push(...shuffle(list.map((f) => ({ ...f, kind: "film", via: "Internet Archive" }))));
    count();
  });

function count() {
  $("#count").textContent = String(images.length + films.length + TEXTS.length);
}

const collage = new Collage($("#wall"), {
  images,
  films,
  texts: shuffle([...TEXTS]),
  onChange: () => renderList(),
});

function renderList() {
  const ul = $("#on-wall");
  if (!ul) return;
  const items = collage.current();
  ul.replaceChildren(...items.map((it) => {
    const li = document.createElement("li");
    const kind = { image: "Print", film: "Film", text: "Text" }[it.kind];
    li.innerHTML = `<span class="k"></span><a target="_blank" rel="noopener"></a><span class="m"></span>`;
    li.children[0].textContent = kind;
    const a = li.children[1];
    a.textContent = it.title;
    if (it.link) a.href = it.link; else a.removeAttribute("target");
    li.children[2].textContent = [it.author, it.year].filter(Boolean).join(", ");
    return li;
  }));
}

// Images arrive from two museums; start the wall as soon as either answers.
const load = (p, name) => p.then((items) => {
  images.push(...shuffle(items));
  count();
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

const about = $("#about");
$("#about-btn").addEventListener("click", () => {
  const open = about.toggleAttribute("open");
  $("#about-btn").setAttribute("aria-expanded", String(open));
  if (open) renderList();
});
$("#about-close").addEventListener("click", () => {
  about.removeAttribute("open");
  $("#about-btn").setAttribute("aria-expanded", "false");
});

const hold = $("#hold-btn");
hold.addEventListener("click", () => {
  const held = hold.getAttribute("aria-pressed") === "true";
  hold.setAttribute("aria-pressed", String(!held));
  hold.textContent = held ? "Hold" : "Resume";
  held ? collage.start() : collage.stop();
  for (const v of document.querySelectorAll(".tile video")) held ? v.play().catch(() => {}) : v.pause();
});

addEventListener("keydown", (e) => {
  if (e.target.closest("button, a, input")) return;
  if (e.code === "Space") { e.preventDefault(); player.toggle(); }
  if (e.key === "ArrowRight") player.next();
  if (e.key === "ArrowLeft") player.prev();
});
