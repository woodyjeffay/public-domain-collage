// Music from the Great 78 Project. Back returns through the tracks already played; skip draws a new one.
import { fetchRecordings, resolveAudio } from "./sources.js";

export class Player {
  constructor(root) {
    this.root = root;
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.queue = [];
    this.history = [];
    this.index = -1;
    // Counts loads, so a load overtaken by a newer one (a quick skip) is ignored rather than failed.
    this.loadId = 0;
    this.$ = (s) => root.querySelector(s);
    this.$(".pl-play").addEventListener("click", () => this.toggle());
    this.$(".pl-next").addEventListener("click", () => this.next());
    this.$(".pl-prev").addEventListener("click", () => this.prev());
    this.$(".pl-min").addEventListener("click", () => this.minimise(true));
    this.$(".pl-expand").addEventListener("click", () => this.minimise(false));
    try { if (localStorage.getItem("player-min") === "1") this.minimise(true, false); } catch {}
    this.audio.addEventListener("ended", () => this.next());
    // A real error on the record now playing; ignore the error a cancelled load can leave behind.
    this.audio.addEventListener("error", () => {
      if (this.audio.error && this.audio.src) this.failed(this.loadId);
    });
    this.audio.addEventListener("play", () => this.sync());
    this.audio.addEventListener("pause", () => this.sync());
    this.audio.addEventListener("timeupdate", () => {
      const { currentTime: t, duration: d } = this.audio;
      this.$(".pl-bar i").style.transform = `scaleX(${d ? t / d : 0})`;
    });
  }

  async fill() {
    if (this.queue.length > 3) return;
    try {
      this.queue.push(...(await fetchRecordings()));
    } catch (e) {
      console.warn("recordings", e);
    }
  }

  async start() {
    await this.fill();
    if (this.index < 0) await this.next();
  }

  async load(track, autoplay = true) {
    const id = ++this.loadId;
    clearTimeout(this._retry);
    this.track = track;
    this.render();
    this.root.classList.add("loading");
    try {
      const src = await resolveAudio(track);
      if (id !== this.loadId) return;
      this.audio.src = src;
      if (autoplay) await this.audio.play();
    } catch (e) {
      if (id !== this.loadId) return;
      // A play request cut short by a newer load is not a broken record.
      if (e.name === "AbortError") return;
      if (e.name === "NotAllowedError") return this.sync();
      return this.failed(id);
    } finally {
      if (id === this.loadId) this.root.classList.remove("loading");
    }
  }

  async next() {
    if (this.index < this.history.length - 1) {
      this.index++;
      return this.load(this.history[this.index]);
    }
    await this.fill();
    const t = this.queue.shift();
    if (!t) return;
    this.history.push(t);
    this.index = this.history.length - 1;
    return this.load(t);
  }

  prev() {
    // Like a record player's back button: restart the side unless it has only just begun.
    if (this.audio.currentTime > 4 || this.index <= 0) {
      this.audio.currentTime = 0;
      return this.audio.play().catch(() => {});
    }
    this.index--;
    return this.load(this.history[this.index]);
  }

  toggle() {
    if (!this.track) return this.start();
    if (this.audio.paused) this.audio.play().catch(() => {});
    else this.audio.pause();
  }

  failed(id) {
    // Only the record now loading or playing can fail; anything older has been replaced already.
    if (id !== this.loadId) return;
    // Drop the broken record and move on.
    if (this.track) {
      const i = this.history.indexOf(this.track);
      if (i >= 0) { this.history.splice(i, 1); this.index = this.history.length - 1; }
    }
    clearTimeout(this._retry);
    this._retry = setTimeout(() => this.next(), 400);
  }

  // Only hides the player; playback is untouched.
  minimise(on, focus = true) {
    this.root.classList.toggle("min", on);
    this.$(".pl-min").setAttribute("aria-expanded", String(!on));
    if (focus) (on ? this.$(".pl-expand") : this.$(".pl-min")).focus({ preventScroll: true });
    try { localStorage.setItem("player-min", on ? "1" : "0"); } catch {}
  }

  sync() {
    const playing = !this.audio.paused;
    this.root.classList.toggle("playing", playing);
    this.$(".pl-play").setAttribute("aria-label", playing ? "Pause" : "Play");
  }

  render() {
    const t = this.track;
    const a = this.$(".pl-title");
    a.textContent = t.title;
    a.href = t.link;
    this.$(".pl-artist").textContent = t.artist;
    this.$(".pl-year").textContent = t.year;
    this.$(".pl-prev").disabled = false;
  }
}
