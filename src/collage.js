// The wall: a grid of cells on which prints fade in, stay a while, and fade out.
// Images and film clips take free cells; text cards are laid over the top of them.

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const PHOTO_SHARE = 0.4;

// The same work can reach the wall from two sources; its file or its words identify it.
const key = (item) => item.src || item.text;

// Spans a print can take, in cells.
const SPANS = [[1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [2, 3], [3, 3]];

export class Collage {
  constructor(el, { images, films, texts, onChange }) {
    this.el = el;
    this.pools = { images, films, texts };
    this.onChange = onChange || (() => {});
    this.tiles = new Set();
    this.running = false;
    this.videos = 0;
    this.textsUp = 0;
    // Works on the wall or loading for it, by key: none may appear twice at once.
    this.busy = new Set();
    // Works shown lately, oldest first: these are passed over while others are free.
    this.recent = [];
    this.layout();
    addEventListener("resize", () => {
      clearTimeout(this._rz);
      this._rz = setTimeout(() => this.layout(true), 250);
    });
  }

  layout(reset) {
    const { width: W, height: H } = this.el.getBoundingClientRect();
    const target = W < 600 ? 120 : 180;
    this.cols = Math.max(3, Math.round(W / target));
    this.rows = Math.max(3, Math.round(H / target));
    this.cw = W / this.cols;
    this.ch = H / this.rows;
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    if (reset) {
      for (const t of this.tiles) t.el.remove();
      this.tiles.clear();
      this.videos = 0;
      this.textsUp = 0;
      this.onChange();
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      this.step();
      this._t = setTimeout(tick, reduced ? 2600 : rand(500, 1100));
    };
    tick();
  }

  stop() {
    this.running = false;
    clearTimeout(this._t);
  }

  get fill() {
    let used = 0;
    for (const r of this.grid) for (const c of r) if (c) used++;
    return used / (this.rows * this.cols);
  }

  step() {
    const r = Math.random();
    const { images, films, texts } = this.pools;
    if (texts.length && this.textsUp < 2 && r < 0.14) return this.placeText(this.fresh(texts));
    if (this.fill > 0.72) return;
    if (films.length && this.videos < 2 && r < 0.3) return this.placeFilm(this.fresh(films));
    if (images.length) return this.placeImage(this.fresh(this.byMedium(images)));
  }

  // Photographs and paintings in about a 2:3 ratio, whatever the sources supply.
  byMedium(images) {
    const want = Math.random() < PHOTO_SHARE ? "photo" : "painting";
    const pool = images.filter((i) => i.medium === want);
    return pool.length ? pool : images;
  }

  // A work not on the wall now, and if possible not seen lately; null if every one is up.
  fresh(pool) {
    const free = pool.filter((i) => !this.busy.has(key(i)));
    if (!free.length) return null;
    const unseen = free.filter((i) => !this.recent.includes(key(i)));
    const item = pick(unseen.length ? unseen : free);
    this.recent.push(key(item));
    if (this.recent.length > 60) this.recent.shift();
    return item;
  }

  // Free a tile that never made it onto the wall.
  drop(tile) {
    this.release(tile);
    this.busy.delete(key(tile.item));
  }

  // Free rectangles for a span, as [row, col].
  spots(w, h) {
    const out = [];
    for (let r = 0; r + h <= this.rows; r++) {
      for (let c = 0; c + w <= this.cols; c++) {
        let free = true;
        for (let i = r; i < r + h && free; i++) for (let j = c; j < c + w; j++) if (this.grid[i][j]) { free = false; break; }
        if (free) out.push([r, c]);
      }
    }
    return out;
  }

  // Choose a span whose shape is near the work's own, then a free place for it.
  fit(aspect) {
    const cellAspect = this.cw / this.ch;
    const maxW = Math.min(3, this.cols - 1), maxH = Math.min(3, this.rows - 1);
    const ranked = SPANS
      .filter(([w, h]) => w <= maxW && h <= maxH)
      .map(([w, h]) => ({ w, h, err: Math.abs(Math.log((w * cellAspect) / h / aspect)) + rand(0, 0.5) }))
      .sort((a, b) => a.err - b.err);
    for (const s of ranked) {
      const spots = this.spots(s.w, s.h);
      if (spots.length) {
        const [r, c] = pick(spots);
        return { r, c, w: s.w, h: s.h };
      }
    }
    return null;
  }

  claim(box, tile) {
    for (let i = box.r; i < box.r + box.h; i++) for (let j = box.c; j < box.c + box.w; j++) this.grid[i][j] = tile;
  }

  release(tile) {
    for (const row of this.grid) for (let j = 0; j < row.length; j++) if (row[j] === tile) row[j] = null;
  }

  frame(box, kind) {
    const el = document.createElement("figure");
    el.className = `tile tile--${kind}`;
    // Like prints laid by hand: each edge sits a little in from its cells, or now and then
    // a little over them, and the print is turned a fraction of a degree.
    const edge = (size) => (Math.random() < 0.15 ? -rand(0, 0.05) : rand(0.02, 0.13)) * size;
    const [l, r, t, b] = [edge(this.cw), edge(this.cw), edge(this.ch), edge(this.ch)];
    Object.assign(el.style, {
      left: `${box.c * this.cw + l}px`,
      top: `${box.r * this.ch + t}px`,
      width: `${box.w * this.cw - l - r}px`,
      height: `${box.h * this.ch - t - b}px`,
    });
    el.style.setProperty("--tilt", `${rand(-0.7, 0.7).toFixed(2)}deg`);
    return el;
  }

  caption(item) {
    const cap = document.createElement("figcaption");
    cap.innerHTML = `<a href="${item.link}" target="_blank" rel="noopener"></a>`;
    cap.firstChild.textContent = [item.title, item.author, item.year].filter(Boolean).join(" · ");
    return cap;
  }

  show(tile, life) {
    this.tiles.add(tile);
    this.el.appendChild(tile.el);
    requestAnimationFrame(() => requestAnimationFrame(() => tile.el.classList.add("in")));
    this.onChange();
    tile.timer = setTimeout(() => this.retire(tile), life);
  }

  retire(tile) {
    // Held: the wall keeps what it has until it resumes.
    if (!this.running) { tile.timer = setTimeout(() => this.retire(tile), 1000); return; }
    tile.el.classList.remove("in");
    tile.el.classList.add("out");
    tile.onRetire?.();
    // Free the cells as the print fades, so the wall keeps moving.
    this.release(tile);
    setTimeout(() => {
      tile.el.remove();
      tile.onGone?.();
      this.tiles.delete(tile);
      this.busy.delete(key(tile.item));
      this.onChange();
    }, 2200);
  }

  placeImage(item) {
    if (!item) return;
    const box = this.fit(item.aspect || 1);
    if (!box) return;
    const tile = { item, kind: "image" };
    this.claim(box, tile);
    this.busy.add(key(item));
    const img = new Image();
    img.decoding = "async";
    img.alt = `${item.title}, ${item.author}`;
    img.onload = () => {
      if (!this.running) return this.drop(tile);
      tile.el = this.frame(box, "image");
      tile.el.dataset.medium = item.medium || "";
      // A cut print: the crop wanders a little from the centre.
      img.style.objectPosition = `${rand(30, 70)}% ${rand(25, 60)}%`;
      tile.el.append(img, this.caption(item));
      this.show(tile, rand(9000, 17000));
    };
    img.onerror = () => {
      this.drop(tile);
      const pool = this.pools.images;
      const i = pool.indexOf(item);
      if (i >= 0) pool.splice(i, 1);
    };
    img.src = item.src;
  }

  placeFilm(item) {
    if (!item) return;
    const box = this.fit(4 / 3);
    if (!box) return;
    const tile = { item, kind: "film" };
    this.claim(box, tile);
    this.busy.add(key(item));
    this.videos++;
    const v = document.createElement("video");
    Object.assign(v, { muted: true, playsInline: true, preload: "auto", loop: false });
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    const start = rand(15, Math.max(20, item.length - 30));
    v.src = `${item.src}#t=${start.toFixed(1)}`;
    let shown = false;
    const fail = setTimeout(() => { if (!shown) { this.drop(tile); this.videos--; v.removeAttribute("src"); v.load(); } }, 15000);
    v.addEventListener("playing", () => {
      if (shown) return;
      shown = true;
      clearTimeout(fail);
      if (!this.running) { this.drop(tile); this.videos--; return; }
      tile.el = this.frame(box, "film");
      tile.el.append(v, this.caption(item));
      tile.onGone = () => { v.pause(); v.removeAttribute("src"); v.load(); };
      tile.onRetire = () => { this.videos--; };
      this.show(tile, rand(9000, 14000));
    }, { once: true });
    v.addEventListener("loadedmetadata", () => {
      if (Math.abs(v.currentTime - start) > 2) v.currentTime = Math.min(start, v.duration - 20);
      v.play().catch(() => {});
    }, { once: true });
  }

  placeText(item) {
    if (!item) return;
    this.busy.add(key(item));
    const w = Math.min(this.cols, item.text.length > 90 ? 3 : 2), h = Math.min(this.rows, 2);
    const box = { r: Math.floor(rand(0, this.rows - h + 1)), c: Math.floor(rand(0, this.cols - w + 1)), w, h };
    const tile = { item, kind: "text" };
    tile.el = this.frame(box, "text");
    // A card is as tall as its passage, up to two cells.
    tile.el.style.maxHeight = tile.el.style.height;
    tile.el.style.height = "auto";
    const q = document.createElement("blockquote");
    q.textContent = item.text;
    const cite = document.createElement("cite");
    cite.textContent = `${item.title} — ${item.author}, ${item.year}`;
    tile.el.append(q, cite);
    this.textsUp++;
    tile.onRetire = () => { this.textsUp--; };
    this.show(tile, rand(11000, 16000));
    // Shrink the type until the passage fits its card.
    let size = parseFloat(getComputedStyle(q).fontSize);
    while (tile.el.scrollHeight > tile.el.clientHeight + 1 && size > 11) {
      size -= 1;
      q.style.fontSize = `${size}px`;
    }
  }

  // Works on the wall now, oldest first.
  current() {
    return [...this.tiles].filter((t) => t.el?.isConnected && !t.el.classList.contains("out")).map((t) => ({ ...t.item, kind: t.kind }));
  }
}
