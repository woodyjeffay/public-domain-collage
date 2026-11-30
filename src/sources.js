// Live feeds of recently public-domain works. Each source fails quietly: the collage uses whatever answers.

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const getJSON = async (url, init) => {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};

// Art Institute of Chicago: works it marks public domain, dated 1928–1930.
export async function fetchAIC() {
  // A GET with the query in `params`: a JSON POST would need a CORS preflight, which the API refuses.
  const query = { bool: { must: [
    { term: { is_public_domain: true } },
    { range: { date_end: { gte: 1928, lte: 1930 } } },
    { range: { date_start: { gte: 1926 } } },
    { exists: { field: "image_id" } },
  ] } };
  const p = new URLSearchParams({
    params: JSON.stringify({ query }),
    limit: "100",
    fields: "id,title,artist_title,date_display,image_id,thumbnail",
  });
  const d = await getJSON(`https://api.artic.edu/api/v1/artworks/search?${p}`);
  const iiif = d.config?.iiif_url || "https://www.artic.edu/iiif/2";
  return d.data
    .filter((a) => a.image_id)
    .map((a) => ({
      kind: "image",
      src: `${iiif}/${a.image_id}/full/843,/0/default.jpg`,
      aspect: a.thumbnail?.width && a.thumbnail?.height ? a.thumbnail.width / a.thumbnail.height : 1,
      title: a.title,
      author: a.artist_title || "Unknown",
      year: a.date_display,
      via: "Art Institute of Chicago",
      link: `https://www.artic.edu/artworks/${a.id}`,
    }));
}

// Wikimedia Commons: paintings and photographs filed under 1928–1930.
const COMMONS_CATS = ["1930 paintings", "1929 paintings", "1928 paintings", "1930 photographs", "1929 photographs"];

export async function fetchCommons() {
  const cats = shuffle([...COMMONS_CATS]).slice(0, 3);
  const results = await Promise.allSettled(cats.map(async (cat) => {
    const p = new URLSearchParams({
      action: "query", format: "json", origin: "*",
      generator: "categorymembers", gcmtitle: `Category:${cat}`, gcmtype: "file", gcmlimit: "60",
      prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "800",
      iiextmetadatafilter: "Artist|ObjectName|DateTimeOriginal",
    });
    const d = await getJSON(`https://commons.wikimedia.org/w/api.php?${p}`, {
      headers: { "Api-User-Agent": "public-domain-collage/1.0" },
    });
    return Object.values(d.query?.pages || {}).flatMap((pg) => {
      const ii = pg.imageinfo?.[0];
      if (!ii?.thumburl || !/\.(jpe?g|png)$/i.test(pg.title)) return [];
      const meta = ii.extmetadata || {};
      const strip = (s) => (s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      return [{
        kind: "image",
        src: ii.thumburl,
        aspect: ii.width / ii.height,
        title: strip(meta.ObjectName?.value) || pg.title.replace(/^File:|\.\w+$/g, ""),
        author: strip(meta.Artist?.value).slice(0, 80) || "Unknown",
        year: cat.slice(0, 4),
        via: "Wikimedia Commons",
        link: ii.descriptionurl,
      }];
    });
  }));
  return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}

// Internet Archive, Great 78 Project: sound recordings from 1923–1925,
// which entered the US public domain in 2024, 2025, and 2026.
export async function fetchRecordings() {
  const q = "collection:georgeblood AND year:[1923 TO 1925] AND mediatype:audio";
  const page = 1 + Math.floor(Math.random() * 60);
  const p = new URLSearchParams({ q, rows: "50", page: String(page), output: "json" });
  ["identifier", "title", "creator", "year"].forEach((f) => p.append("fl[]", f));
  const d = await getJSON(`https://archive.org/advancedsearch.php?${p}`);
  return shuffle(d.response.docs.map((x) => ({
    id: x.identifier,
    title: tidy(x.title),
    artist: tidy([].concat(x.creator || "Unknown")[0]),
    year: x.year,
    link: `https://archive.org/details/${x.identifier}`,
  })));
}

export async function resolveAudio(track) {
  if (track.src) return track.src;
  const d = await getJSON(`https://archive.org/metadata/${track.id}`);
  const pick = (d.files || []).find((f) => /mp3$/i.test(f.name) && /MP3/.test(f.format || ""));
  if (!pick) throw new Error("no mp3");
  track.src = `https://archive.org/download/${track.id}/${encodeURIComponent(pick.name)}`;
  return track.src;
}

// Many 78 labels are catalogued in capitals: set those words in title case.
function tidy(s) {
  return String(s || "Untitled")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\p{Lu}[\p{Lu}'’]+/gu, (w) => w[0] + w.slice(1).toLowerCase());
}

export { shuffle };
