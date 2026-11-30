#!/usr/bin/env node
// Collects films that have recently entered the US public domain and writes data/films.json.
//
// Wikidata supplies the list: films released in the last three public-domain years that carry an
// Internet Archive ID. The Internet Archive supplies a playable MP4 and its running time.
// Run: node scripts/collect-films.mjs [--years 1928-1930]

import { writeFile } from "node:fs/promises";

const UA = "public-domain-collage/1.0 (https://github.com/woodyjeffay/public-domain-collage)";
const OUT = new URL("../data/films.json", import.meta.url);

// US: a work published in year Y enters the public domain on 1 January of Y + 96.
function targetYears() {
  const arg = process.argv.indexOf("--years");
  if (arg > 0) {
    const [a, b] = process.argv[arg + 1].split("-").map(Number);
    return [a, b || a];
  }
  const newest = new Date().getUTCFullYear() - 96;
  return [newest - 2, newest];
}

const get = async (url, init = {}) => {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { ...init, headers: { "User-Agent": UA, ...init.headers } });
    if (res.ok) return res;
    if (attempt >= 2 || ![429, 500, 502, 503, 504].includes(res.status)) throw new Error(`${res.status} ${url}`);
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
};

async function wikidataFilms([from, to]) {
  // A fixed set of film types: following the whole subclass tree times out.
  const query = `
    SELECT ?film ?title ?ia (MIN(YEAR(?date)) AS ?year) (SAMPLE(?dirLabel) AS ?director) WHERE {
      VALUES ?type { wd:Q11424 wd:Q24862 wd:Q202866 wd:Q93204 wd:Q226730 wd:Q506240 }
      ?film wdt:P724 ?ia ; wdt:P31 ?type ; wdt:P577 ?date ; rdfs:label ?title .
      FILTER(LANG(?title) = "en")
      OPTIONAL { ?film wdt:P57 ?dir . ?dir rdfs:label ?dirLabel . FILTER(LANG(?dirLabel) = "en") }
    }
    GROUP BY ?film ?title ?ia
    HAVING (MIN(YEAR(?date)) >= ${from} && MIN(YEAR(?date)) <= ${to})`;
  const res = await get(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
    headers: { Accept: "application/sparql-results+json" },
  });
  const rows = (await res.json()).results.bindings;
  return rows.map((r) => ({
    wikidata: r.film.value,
    // Wikidata labels carry Wikipedia's disambiguation, as in "Just Like Heaven (1930 film)".
    title: r.title.value.replace(/\s*\((\d{4} )?(short |animated )?film\)$/i, ""),
    year: Number(r.year.value),
    author: r.director?.value || "",
    ia: r.ia.value.trim(),
  }));
}

// Smaller derivatives load faster on a wall of clips; prefer them.
const FORMAT_RANK = ["512Kb MPEG4", "h.264 IA", "h.264", "MPEG4"];

async function archiveVideo(id) {
  const res = await get(`https://archive.org/metadata/${encodeURIComponent(id)}`);
  const d = await res.json();
  if (!d.files || d.is_dark || d.metadata?.["access-restricted-item"] === "true") return null;
  const mp4s = d.files
    .filter((f) => /\.mp4$/i.test(f.name) && FORMAT_RANK.includes(f.format) && Number(f.length) > 0)
    .map((f) => ({ ...f, length: Number(f.length), rank: FORMAT_RANK.indexOf(f.format) }))
    // Ignore trailers and fragments.
    .filter((f) => f.length >= 120)
    .sort((a, b) => a.rank - b.rank || Number(a.size) - Number(b.size));
  const f = mp4s[0];
  if (!f) return null;
  const src = `https://archive.org/download/${encodeURIComponent(id)}/${f.name.split("/").map(encodeURIComponent).join("/")}`;
  // The download URL redirects to a storage node; a 2xx or 3xx means the file is served.
  const head = await fetch(src, { method: "HEAD", redirect: "manual", headers: { "User-Agent": UA } });
  if (head.status >= 400) return null;
  return { src, length: Math.round(f.length), size: Number(f.size), link: `https://archive.org/details/${id}` };
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const item = items[i++];
      try { out.push(await fn(item)); } catch (e) { console.warn(`skip ${item.ia}: ${e.message}`); }
    }
  }));
  return out;
}

const years = targetYears();
console.log(`Films released ${years[0]}–${years[1]}`);
const candidates = await wikidataFilms(years);
console.log(`${candidates.length} Wikidata entries with an Internet Archive ID`);

const checked = await pool(candidates, 6, async (c) => {
  const video = await archiveVideo(c.ia);
  return video && { ...c, ...video };
});

// One copy per film: the shortest load wins among playable copies.
const byFilm = new Map();
for (const f of checked.filter(Boolean)) {
  const prev = byFilm.get(f.wikidata);
  if (!prev || f.size < prev.size) byFilm.set(f.wikidata, f);
}
const films = [...byFilm.values()]
  .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title))
  .map(({ title, author, year, length, src, link, wikidata }) => ({ title, author, year, length, src, link, wikidata }));

if (films.length < 5) {
  console.error(`Only ${films.length} playable films found; leaving data/films.json unchanged.`);
  process.exit(1);
}
await writeFile(OUT, JSON.stringify({ years, collected: new Date().toISOString().slice(0, 10), films }, null, 2) + "\n");
console.log(`Wrote ${films.length} films to data/films.json`);
