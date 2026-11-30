#!/usr/bin/env node
// Collects lines of poetry from recently public-domain years and writes data/poems.json.
//
// Wikisource files its texts by year in "Category:<year> works". A page counts as a poem when
// most of its text sits inside a <poem> block. From each poem a few short runs of lines are
// kept: the opening, and up to two more stanza openings.
// Run: node scripts/collect-poems.mjs [--years 1928-1930]

import { readFile, writeFile } from "node:fs/promises";

const UA = "public-domain-collage/1.0 (https://github.com/woodyjeffay/public-domain-collage)";
const API = "https://en.wikisource.org/w/api.php";
const OUT = new URL("../data/poems.json", import.meta.url);
// Wikisource page titles never to show, for poems that pass the rules but should not be on the wall.
const EXCLUDE = new Set(JSON.parse(await readFile(new URL("../data/poems-exclude.json", import.meta.url), "utf8")));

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

async function api(params) {
  const body = new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params });
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API, { method: "POST", body, headers: { "User-Agent": UA } });
    if (res.ok) return res.json();
    if (attempt >= 3) throw new Error(`${res.status} from Wikisource`);
    await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
  }
}

async function worksOf(year) {
  const titles = [];
  let cont = {};
  do {
    const d = await api({ list: "categorymembers", cmtitle: `Category:${year} works`, cmnamespace: "0", cmlimit: "500", ...cont });
    titles.push(...d.query.categorymembers.map((m) => m.title));
    cont = d.continue ? { cmcontinue: d.continue.cmcontinue } : null;
  } while (cont);
  return titles;
}

async function sources(titles) {
  const out = [];
  for (let i = 0; i < titles.length; i += 50) {
    const d = await api({ titles: titles.slice(i, i + 50).join("|"), prop: "revisions", rvprop: "content", rvslots: "main" });
    for (const pg of d.query.pages) {
      const text = pg.revisions?.[0]?.slots?.main?.content;
      if (text) out.push({ title: pg.title, text });
    }
  }
  return out;
}

const ENTITIES = { mdash: "—", ndash: "–", nbsp: " ", amp: "&", quot: "\"", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…" };

// Wikitext to plain lines: templates, links, emphasis, tags, and entities go.
function plain(s) {
  let prev;
  do { prev = s; s = s.replace(/\{\{[^{}]*\}\}/g, ""); } while (s !== prev);
  return s
    .replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&(\w+);/g, (m, e) => ENTITIES[e] ?? m)
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)));
}

function headerField(text, name) {
  const m = text.match(new RegExp(`\\|\\s*${name}\\s*=\\s*([^|\\n}]*)`, "i"));
  return m ? plain(m[1]).trim() : "";
}

// Short runs of lines that read well on a card: two to four lines, 40 to 240 characters.
function excerpts(poem) {
  const stanzas = poem.split(/\n\s*\n/).map((st) => st.split("\n").map((l) => l.trim()).filter(Boolean)).filter((st) => st.length);
  // A poem set as one long block is read in fours.
  const groups = stanzas.flatMap((st) => (st.length > 8 ? Array.from({ length: Math.ceil(st.length / 4) }, (_, i) => st.slice(i * 4, i * 4 + 4)) : [st]));
  const runs = [];
  for (const g of groups) {
    for (let n = Math.min(4, g.length); n >= 2; n--) {
      const lines = g.slice(0, n);
      const len = lines.join(" ").length;
      if (len >= 40 && len <= 240 && lines.every((l) => l.length <= 90)) {
        // A run that stops mid-sentence trails off.
        const text = lines.join("\n").replace(/[,;:—–-]$/, "");
        runs.push(/[.!?…"”’)]$/.test(text) ? text : `${text}…`);
        break;
      }
    }
  }
  if (runs.length <= 3) return runs;
  // The opening, and two more spread through the poem.
  return [runs[0], runs[Math.floor(runs.length / 2)], runs[runs.length - 1]];
}

// Poems first printed after the target years (Howard's letters, collected in 2007, say) did not
// enter the public domain with them; leave those out.
function publishedLate(text, to) {
  const notes = (text.match(/\|\s*notes\s*=([^\n]*)/i) || [])[1] || "";
  if (/\bletter\b|\bsent (in|to)\b/i.test(notes)) return true;
  const after = notes.match(/first published.{0,160}?\b(1[89]\d\d|20\d\d)\b/i);
  return Boolean(after && Number(after[1]) > to);
}

function poemOf({ title, text }, year, to) {
  if (publishedLate(text, to)) return null;
  const blocks = [...text.matchAll(/<poem[^>]*>([\s\S]*?)<\/poem>/gi)].map((m) => plain(m[1]));
  if (!blocks.length) return null;
  const verse = blocks.join("\n\n");
  const body = plain(text.replace(/\{\{header[\s\S]*?\n\}\}/i, "")).replace(/\s+/g, " ");
  // Mostly verse, or it is a document that merely quotes some.
  if (verse.replace(/\s+/g, " ").length < body.length * 0.6) return null;
  const author = headerField(text, "author") || headerField(text, "lyricist") || "";
  if (!author || /^anon/i.test(author)) return null;
  const named = headerField(text, "title");
  const shown = !named || /^untitled$/i.test(named) ? title.replace(/\.{3}$/, "…") : named;
  return {
    title: shown.replace(/\s*\([^)]*\)$/, ""),
    author,
    year: Number(headerField(text, "year")) || year,
    link: `https://en.wikisource.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
    lines: excerpts(verse),
  };
}

const [from, to] = targetYears();
console.log(`Poems from ${from}–${to}`);
const poems = [];
for (let y = from; y <= to; y++) {
  const titles = await worksOf(y);
  const found = (await sources(titles)).filter((p) => !EXCLUDE.has(p.title)).map((p) => poemOf(p, y, to)).filter((p) => p?.lines.length);
  console.log(`${y}: ${titles.length} works, ${found.length} poems`);
  poems.push(...found);
}

// One entry per passage, as the wall shows them.
const texts = poems.flatMap((p) => p.lines.map((text) => ({ text, title: p.title, author: p.author, year: p.year, link: p.link })));
if (texts.length < 5) {
  console.error(`Only ${texts.length} passages found; leaving data/poems.json unchanged.`);
  process.exit(1);
}
await writeFile(OUT, JSON.stringify({ years: [from, to], collected: new Date().toISOString().slice(0, 10), texts }, null, 2) + "\n");
console.log(`Wrote ${texts.length} passages from ${poems.length} poems to data/poems.json`);
