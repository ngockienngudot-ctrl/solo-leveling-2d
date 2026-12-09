import { effects, categories } from "../src/fx/index.js";
import {
  createFrame,
  clearFrame,
  createFx,
  createAct,
  actBounds,
  actSpan,
  actTiming,
  composite,
  backdrop,
  drawActor,
  painterFor,
  stockActor,
  actorAlphaOf,
  PAL,
  BACKDROPS,
} from "../src/core/index.js";

const CAT_VI = {
  moves: "Chiêu thức",
  fire: "Lửa",
  explosions: "Nổ",
  water: "Nước",
  ice: "Băng",
  lightning: "Sét",
  scifi: "Khoa học viễn tưởng",
  melee: "Cận chiến",
  impacts: "Va chạm",
  projectiles: "Đạn & Tên",
  spawn: "Xuất hiện & Tan biến",
  arcane: "Ma pháp",
  holy: "Thánh quang",
  shadow: "Bóng tối",
  status: "Trạng thái",
  nature: "Tự nhiên",
  weather: "Thời tiết",
  ui: "Giao diện",
  pickups: "Vật phẩm",
  transitions: "Chuyển cảnh",
  critters: "Sinh vật",
};

const BG_VI = {
  dark: "Tối",
  ground: "Mặt đất",
  sky: "Bầu trời",
  light: "Sáng",
  black: "Đen",
  none: "Trong suốt",
};

const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

const FX = Object.entries(effects).map(([id, mod], index) => {
  const meta = {
    fps: 30,
    bg: "dark",
    loop: false,
    duration: 1,
    tags: [],
    options: {},
    ...mod.meta,
  };
  return {
    index,
    id,
    cat: id.split("/")[0],
    name: meta.name ?? id,
    mod: { ...mod, meta },
    meta,
  };
});

const FX_BY_ID = new Map(FX.map((fx) => [fx.id, fx]));
const CAT_MAP = new Map(categories.map((c) => [c.id, c]));

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const isScreen = (fx) =>
  fx.meta.size[0] >= 320 && Math.abs(fx.meta.size[0] / fx.meta.size[1] - 16 / 9) < 0.05;

function el(tag, props = {}, kids = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const kid of [].concat(kids)) {
    if (kid !== null && kid !== undefined) node.append(kid);
  }
  return node;
}

function catLabel(catId) {
  const cat = CAT_MAP.get(catId);
  const vi = CAT_VI[catId];
  if (!cat) return vi ?? catId;
  return vi ? `${vi} (${cat.name})` : cat.name;
}

class Player {
  constructor(canvas, fx, aspect, pad, opts = {}) {
    Object.assign(this, {
      canvas,
      fx,
      ctx: canvas.getContext("2d"),
      opts: { ...opts },
      flip: false,
      actor: true,
      speed: 1,
      playing: true,
      bg: fx.meta.bg,
    });
    this.layout(aspect, pad);
  }

  get acted() {
    return !!this.fx.mod.act && this.actor;
  }

  layout(aspect, pad) {
    Object.assign(this, { aspect, pad });
    const acted = this.acted;
    const b = acted ? { ...actBounds(this.fx.mod) } : null;
    if (b) b.y1 = Math.min(b.y1, 22);
    const [w, h] = acted ? [b.x1 - b.x0, b.y1 - b.y0] : this.fx.meta.size;
    const [ox, oy] = acted ? [-b.x0, -b.y0] : this.fx.meta.origin;
    const scalePad = acted ? Math.min(pad, 1.1) : pad;
    this.W = Math.max(1, Math.ceil(Math.max(w * scalePad, h * scalePad * aspect)));
    this.H = Math.max(1, Math.ceil(this.W / aspect));
    this.x = Math.floor((this.W - w) / 2) + ox;
    this.y = acted ? Math.max(oy + 2, this.H - b.y1 - 2) : Math.floor((this.H - h) / 2) + oy;
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.updateRenderingMode();
    this.frame = createFrame(this.W, this.H);
    this.img = this.ctx.createImageData(this.W, this.H);
    this.setBg(this.bg);
    this.restart();
  }

  updateRenderingMode() {
    const shown = this.canvas.getBoundingClientRect().width * (window.devicePixelRatio || 1);
    this.canvas.style.imageRendering = shown && shown < this.W ? "auto" : "pixelated";
  }

  setBg(kind) {
    this.bg = kind;
    this.bgBuf = kind === "none" ? null : backdrop(kind, this.W, this.H, this.y);
    this.dirty = true;
  }

  restart() {
    this.inst = (this.acted ? createAct : createFx)(this.fx.mod, {
      x: this.x,
      y: this.y,
      flip: this.flip,
      ...this.opts,
    });
    this.acc = 0;
    this.wait = 0;
    this.dirty = true;
  }

  totalDuration() {
    const m = this.fx.meta;
    if (this.acted && !m.loop) {
      const span = actSpan(this.fx.mod);
      return Math.max(0.05, span.to - span.from);
    }
    return Math.max(0.05, m.duration);
  }

  elapsedTime() {
    const m = this.fx.meta;
    const total = this.totalDuration();
    if (this.acted) {
      const span = actSpan(this.fx.mod);
      if (m.loop) {
        const raw = this.inst.t % m.duration;
        return raw < 0 ? raw + m.duration : raw;
      }
      return clamp(this.inst.t - span.from, 0, total);
    }
    if (m.loop) return this.inst.t % total;
    return clamp(this.inst.t, 0, total);
  }

  isFinishedOneShot() {
    const m = this.fx.meta;
    if (m.loop) return false;
    return this.acted ? this.inst.done() : this.inst.t >= m.duration;
  }

  tick(dt) {
    const m = this.fx.meta;
    const step = 1 / m.fps;
    if (this.playing) {
      this.acc = Math.min(this.acc + dt * this.speed, 0.25);
    }
    let moved = false;
    while (this.acc >= step) {
      this.acc -= step;
      if (this.isFinishedOneShot()) {
        this.wait += step;
        if (this.wait > 0.45) {
          this.restart();
        }
      } else {
        this.inst.update(step);
      }
      moved = true;
    }
    if (moved || this.dirty) this.render();
  }

  stepFrame() {
    this.playing = false;
    const step = 1 / this.fx.meta.fps;
    if (this.isFinishedOneShot()) {
      this.restart();
    } else {
      this.inst.update(step);
    }
    this.render();
  }

  seekNormalized(u) {
    const total = this.totalDuration();
    const target = clamp(u, 0, 1) * total;
    this.restart();
    if (target > 0) {
      const baseStep = 1 / this.fx.meta.fps;
      const steps = Math.ceil(target / baseStep);
      const maxSteps = 600;
      const n = Math.min(steps, maxSteps);
      const dt = target / n;
      for (let i = 0; i < n; i++) {
        this.inst.update(dt);
      }
    }
    this.render();
  }

  render() {
    const f = clearFrame(this.frame);
    if (this.acted) {
      this.inst.draw(f);
      composite(f, this.img.data, this.bgBuf);
      const [sx, sy] = this.inst.shake;
      if (sx || sy) this.ctx.clearRect(0, 0, this.W, this.H);
      this.ctx.putImageData(this.img, sx, sy);
      this.dirty = false;
      return;
    }
    this.inst.draw(f, "back");
    const m = this.fx.meta;
    const tt = m.loop ? this.inst.t % m.duration : Math.min(this.inst.t, m.duration);
    if (m.actor && this.actor) {
      drawActor(
        painterFor(f).place(this.x, this.y, this.flip),
        this.inst.options.actor ?? stockActor(),
        actorAlphaOf(this.fx.mod, tt, this.inst.options),
      );
    }
    this.inst.draw(f, "front");
    composite(f, this.img.data, this.bgBuf);
    this.ctx.putImageData(this.img, 0, 0);
    this.dirty = false;
  }
}

// ---- Application state
const state = {
  mode: "studio",
  cat: "all",
  type: "all",
  q: "",
  selected: null,
  showNameplate: true,
  scrubbing: false,
  filtered: [...FX],
  studioPlayer: null,
  gridBuilt: false,
  gridTiles: [],
  gridSections: [],
  listItems: new Map(),
  listGroups: [],
};

function matchesFilter(fx) {
  if (state.cat !== "all" && fx.cat !== state.cat) return false;
  if (state.type === "act" && !fx.mod.act && !fx.meta.actor) return false;
  if (state.type === "loop" && !fx.meta.loop) return false;
  if (state.type === "oneshot" && fx.meta.loop) return false;
  const q = state.q.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    fx.id,
    fx.name,
    fx.meta.desc ?? "",
    catLabel(fx.cat),
    ...(fx.meta.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

// ---- Build Category Pills (synced between Studio & Grid)
function buildCategoryPills(container) {
  const counts = new Map();
  for (const fx of FX) counts.set(fx.cat, (counts.get(fx.cat) ?? 0) + 1);

  const mk = (id, label, count) => {
    const btn = el(
      "button",
      { className: "cat-chip", type: "button" },
      [label, el("span", { textContent: String(count) })],
    );
    btn.dataset.cat = id;
    btn.setAttribute("aria-pressed", String(state.cat === id));
    btn.addEventListener("click", () => {
      state.cat = id;
      syncFilters();
    });
    container.append(btn);
  };

  mk("all", "Tất cả", FX.length);
  for (const c of categories) {
    const n = counts.get(c.id) ?? 0;
    if (n > 0) mk(c.id, CAT_VI[c.id] ?? c.name, n);
  }
}

// ---- Build Sidebar List
function buildSidebarList() {
  const listEl = $("#fx-list");
  const frag = document.createDocumentFragment();
  for (const c of categories) {
    const groupFx = FX.filter((f) => f.cat === c.id);
    if (!groupFx.length) continue;

    const head = el("div", { className: "fx-group-head" }, [
      el("span", { textContent: catLabel(c.id) }),
      el("span", { textContent: String(groupFx.length) }),
    ]);
    const itemEls = [];

    frag.append(head);
    for (const fx of groupFx) {
      const badges = [];
      if (fx.mod.act) badges.push(el("span", { className: "badge act", textContent: "ACT" }));
      badges.push(
        el("span", {
          className: fx.meta.loop ? "badge loop" : "badge",
          textContent: fx.meta.loop ? "LOOP" : `${+fx.meta.duration.toFixed(2)}s`,
        }),
      );

      const btn = el(
        "button",
        {
          className: "fx-item",
          type: "button",
          role: "option",
        },
        [
          el("div", { className: "fx-item-top" }, [
            el("span", { className: "fx-num", textContent: `#${String(fx.index + 1).padStart(3, "0")}` }),
            el("span", { className: "fx-name", textContent: fx.name }),
          ]),
          el("div", { className: "fx-item-bot" }, [
            el("span", { className: "fx-id", textContent: fx.id }),
            el("span", { className: "fx-badges" }, badges),
          ]),
        ],
      );
      btn.setAttribute("aria-selected", "false");
      btn.addEventListener("click", () => selectFx(fx));
      frag.append(btn);
      state.listItems.set(fx.id, btn);
      itemEls.push({ fx, btn });
    }
    state.listGroups.push({ cat: c.id, head, items: itemEls });
  }
  listEl.append(frag);
}

// ---- Build Grid View (lazy on first switch)
function ensureGridBuilt() {
  if (state.gridBuilt) return;
  state.gridBuilt = true;
  const host = $("#grid-sections");
  const frag = document.createDocumentFragment();

  for (const c of categories) {
    const list = FX.filter((f) => f.cat === c.id);
    if (!list.length) continue;
    const grid = el("div", { className: "cards-grid" });
    const sec = el("section", { className: "grid-section" }, [
      el("div", { className: "grid-section-head" }, [
        el("h2", { textContent: `${catLabel(c.id)} (${list.length})` }),
        el("p", { textContent: c.blurb }),
      ]),
      grid,
    ]);

    const cards = [];
    for (const fx of list) {
      const cv = el("canvas", { ariaLabel: fx.name });
      const b = fx.mod.act ? actBounds(fx.mod) : null;
      const [fw, fh] = b ? [b.x1 - b.x0, b.y1 - b.y0] : fx.meta.size;
      const big =
        isScreen(fx)
          ? "grid-card big screen"
          : fw > 200 || fh > 170 || (b && (fw > 130 || fx.mod.act.target || fx.mod.act.targets))
            ? "grid-card big"
            : "grid-card";

      const badges = [];
      if (fx.mod.act) badges.push(el("span", { className: "badge act", textContent: "ACT" }));
      badges.push(
        el("span", {
          className: fx.meta.loop ? "badge loop" : "badge",
          textContent: fx.meta.loop ? "LOOP" : `${+fx.meta.duration.toFixed(2)}s`,
        }),
      );

      const card = el("figure", { className: big, tabIndex: 0 }, [
        el("div", { className: "card-stage" }, cv),
        el("figcaption", { className: "card-caption" }, [
          el("div", { className: "card-title-row" }, [
            el("span", { className: "card-name", textContent: fx.name }),
            el("span", { className: "card-dur", textContent: `#${String(fx.index + 1).padStart(3, "0")}` }),
          ]),
          el("div", { className: "card-sub-row" }, [
            el("span", { className: "card-id", textContent: fx.id }),
            el("span", { className: "fx-badges" }, badges),
          ]),
        ]),
      ]);

      const tile = { fx, card, cv, player: null, visible: false };
      card.addEventListener("click", () => {
        selectFx(fx);
        setMode("studio");
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectFx(fx);
          setMode("studio");
        }
      });

      grid.append(card);
      state.gridTiles.push(tile);
      cards.push(tile);
    }

    state.gridSections.push({ cat: c.id, sec, cards });
    frag.append(sec);
  }
  host.append(frag);

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const tile = state.gridTiles.find((x) => x.card === entry.target);
        if (!tile) continue;
        tile.visible = entry.isIntersecting;
        if (tile.visible && !tile.player) {
          tile.player = isScreen(tile.fx)
            ? new Player(tile.cv, tile.fx, 16 / 9, 1)
            : new Player(tile.cv, tile.fx, 6 / 5, 1.25);
        }
      }
    },
    { rootMargin: "220px" },
  );
  state.gridTiles.forEach((t) => io.observe(t.card));
  applyGridFilter();
}

function applyGridFilter() {
  if (!state.gridBuilt) return;
  let shown = 0;
  for (const s of state.gridSections) {
    let any = false;
    for (const tile of s.cards) {
      const hit = matchesFilter(tile.fx);
      tile.card.hidden = !hit;
      tile.card.classList.toggle("selected", state.selected?.id === tile.fx.id);
      if (hit) {
        any = true;
        shown++;
      }
    }
    s.sec.hidden = !any;
  }
  $("#grid-empty").hidden = shown > 0;
}

// ---- Sync Filters
function syncFilters() {
  state.filtered = FX.filter(matchesFilter);

  const countText = `Hiển thị ${state.filtered.length} / ${FX.length}`;
  $("#filter-count").textContent = countText;
  $("#grid-filter-count").textContent = `${state.filtered.length} / ${FX.length}`;

  if ($("#search").value !== state.q) $("#search").value = state.q;
  if ($("#grid-search").value !== state.q) $("#grid-search").value = state.q;
  $("#clear-search").hidden = !state.q;
  $("#grid-clear-search").hidden = !state.q;

  $$(".cat-chip").forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.cat === state.cat)),
  );
  $$(".pill-btn").forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.type === state.type)),
  );

  let anyShown = false;
  for (const g of state.listGroups) {
    let groupHit = false;
    for (const item of g.items) {
      const hit = matchesFilter(item.fx);
      item.btn.hidden = !hit;
      if (hit) {
        groupHit = true;
        anyShown = true;
      }
    }
    g.head.hidden = !groupHit;
  }
  $("#list-empty").hidden = anyShown;

  applyGridFilter();
  updatePositionBadge();
}

function updatePositionBadge() {
  const idx = state.filtered.findIndex((f) => f.id === state.selected?.id);
  if (idx >= 0) {
    $("#pos-badge").textContent = `${idx + 1} / ${state.filtered.length}`;
  } else {
    $("#pos-badge").textContent = `— / ${state.filtered.length}`;
  }
}

// ---- Select Effect & Studio Controls
function selectFx(fx, fromHash = false) {
  if (!fx) return;
  state.selected = fx;

  for (const [id, btn] of state.listItems.entries()) {
    const active = id === fx.id;
    btn.setAttribute("aria-selected", String(active));
    if (active && !btn.hidden) {
      btn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  for (const tile of state.gridTiles) {
    tile.card.classList.toggle("selected", tile.fx.id === fx.id);
  }

  if (!fromHash) {
    history.replaceState(null, "", `#${fx.id}`);
  }

  const canvas = $("#stage-canvas");
  const screen = isScreen(fx);
  const prevSpeed = state.studioPlayer?.speed ?? 1;
  state.studioPlayer = new Player(
    canvas,
    fx,
    16 / 9,
    screen ? 1 : 1.55,
  );
  state.studioPlayer.speed = prevSpeed;

  // Nameplate
  $("#np-cat").textContent = catLabel(fx.cat);
  $("#np-name").textContent = fx.name;
  $("#np-id").textContent = fx.id;
  $("#np-kind").textContent = fx.mod.act
    ? fx.meta.loop
      ? "ACT • LẶP"
      : "ACT • MỘT LẦN"
    : fx.meta.loop
      ? "LẶP"
      : "MỘT LẦN";
  $("#stage-nameplate").hidden = !state.showNameplate;

  // Stage backdrop class
  updateStageBgClass(state.studioPlayer.bg);

  // Controls
  buildBackdropButtons(fx.meta.bg);
  buildSpeedButtons(prevSpeed);

  const palSelect = $("#pal-select");
  palSelect.value = "";
  renderPaletteSwatches("");

  const seed = fx.meta.options?.seed ?? 1;
  $("#seed-badge").textContent = `Seed: ${seed}`;

  const playBtn = $("#btn-play");
  playBtn.setAttribute("aria-pressed", "true");
  playBtn.textContent = "Tạm dừng";
  $("#stage-status").hidden = true;

  $("#btn-flip").setAttribute("aria-pressed", "false");

  const actorBtn = $("#btn-actor");
  actorBtn.hidden = !(fx.meta.actor || fx.mod.act);
  actorBtn.setAttribute("aria-pressed", "true");

  $("#btn-nameplate").setAttribute("aria-pressed", String(state.showNameplate));

  // Hit markers
  renderHitMarkers(fx);

  // Info Card & Usage Code
  renderInfo(fx);

  // Hide previous sprite sheet until requested again
  $("#sheet-box").hidden = true;
  $("#sheet-preview").removeAttribute("src");

  updatePositionBadge();
  updateTimelineUI();
}

function updateStageBgClass(bgKind) {
  $("#stage-wrap").classList.toggle("bg-none", bgKind === "none");
}

function buildBackdropButtons(activeBg) {
  const group = $("#bg-group");
  group.replaceChildren(
    ...BACKDROPS.concat("none").map((kind) => {
      const b = el("button", {
        className: "ctrl-btn",
        type: "button",
        textContent: BG_VI[kind] ?? kind,
      });
      b.setAttribute("aria-pressed", String(kind === activeBg));
      b.addEventListener("click", () => {
        if (!state.studioPlayer) return;
        state.studioPlayer.setBg(kind);
        updateStageBgClass(kind);
        group.querySelectorAll(".ctrl-btn").forEach((x) =>
          x.setAttribute("aria-pressed", String(x === b)),
        );
      });
      return b;
    }),
  );
}

function buildSpeedButtons(activeSpeed) {
  const group = $("#speed-group");
  group.replaceChildren(
    ...SPEEDS.map((spd) => {
      const b = el("button", {
        className: "ctrl-btn",
        type: "button",
        textContent: `${spd}×`,
      });
      b.setAttribute("aria-pressed", String(spd === activeSpeed));
      b.addEventListener("click", () => {
        if (!state.studioPlayer) return;
        state.studioPlayer.speed = spd;
        group.querySelectorAll(".ctrl-btn").forEach((x) =>
          x.setAttribute("aria-pressed", String(x === b)),
        );
      });
      return b;
    }),
  );
}

function initPaletteSelect() {
  const select = $("#pal-select");
  select.replaceChildren(
    el("option", { value: "", textContent: "Mặc định của chiêu" }),
    ...Object.keys(PAL).map((name) => el("option", { value: name, textContent: name })),
  );
}

function renderPaletteSwatches(palName) {
  const box = $("#pal-swatches");
  if (!palName || !PAL[palName]) {
    box.replaceChildren();
    return;
  }
  box.replaceChildren(
    ...PAL[palName].map((hexColor) =>
      el("span", { className: "swatch", style: `background:${hexColor}` }),
    ),
  );
}

function renderHitMarkers(fx) {
  const box = $("#hit-markers");
  box.replaceChildren();
  if (!fx.mod.act || !state.studioPlayer) return;
  const timing = actTiming(fx.mod);
  if (!timing || !timing.hits.length) return;
  const total = state.studioPlayer.totalDuration();
  const span = actSpan(fx.mod);
  const start = fx.meta.loop ? 0 : span.from;

  for (const h of timing.hits) {
    const pct = clamp(((h.t - start) / total) * 100, 0, 100);
    const dot = el("span", {
      className: "hit-dot",
      style: `left:${pct.toFixed(2)}%`,
    });
    box.append(dot);
  }
}

function formatActSummary(fx) {
  const timing = actTiming(fx.mod);
  if (!timing) return null;
  const parts = [];
  if (timing.windup > 0) parts.push(`Lấy đà ${timing.windup.toFixed(2)}s`);
  if (timing.hits.length) {
    const freezes = timing.hits.filter((h) => h.freeze > 0);
    if (freezes.length === 1) {
      parts.push(`Khựng đòn ${Math.round(freezes[0].freeze * 1000)}ms @ ${freezes[0].t.toFixed(2)}s`);
    } else if (freezes.length > 1) {
      parts.push(`${freezes.length} nhịp khựng đòn`);
    } else {
      parts.push(`${timing.hits.length} điểm chạm`);
    }
  }
  if (timing.recovery > 0.02) parts.push(`Thu chiêu ${timing.recovery.toFixed(2)}s`);
  return parts.join(" • ") || "Nhân vật chuyển động theo chiêu";
}

function renderInfo(fx) {
  const m = fx.meta;
  $("#info-name").textContent = fx.name;
  $("#info-desc").textContent = m.desc || "Hiệu ứng pixel art sinh bằng code.";

  const totalFrames = Math.max(1, Math.round(m.duration * m.fps) + (m.loop ? 0 : 1));
  const cells = [
    ["Nhóm", catLabel(fx.cat)],
    ["Mã hiệu ứng", fx.id],
    ["Loại phát", m.loop ? "Lặp vô hạn" : "Một lần (One-shot)"],
    ["Thời lượng", `${+m.duration.toFixed(2)}s (${totalFrames} khung @ ${m.fps} fps)`],
    ["Kích thước gốc", `${m.size[0]} × ${m.size[1]} px`],
  ];
  const actSummary = formatActSummary(fx);
  if (actSummary) cells.push(["Nhịp nhân vật", actSummary]);
  if (m.tags?.length) cells.push(["Tags", m.tags.join(", ")]);

  $("#info-meta").replaceChildren(
    ...cells.map(([label, val]) =>
      el("div", { className: "meta-cell" }, [
        el("dt", { textContent: label }),
        el("dd", { textContent: val }),
      ]),
    ),
  );

  renderUsageCode(fx);
}

function renderUsageCode(fx) {
  const p = state.studioPlayer;
  const varName = fx.id.split("/")[1].replace(/-(\w)/g, (_, c) => c.toUpperCase());
  const acted = !!fx.mod.act;
  const make = acted ? "createAct" : "createFx";
  const opts = {
    x: 160,
    y: 120,
    ...(p?.opts.palette ? { palette: "[...]" } : {}),
    ...(p?.flip ? { flip: true } : {}),
  };
  const optsStr = JSON.stringify(opts)
    .replace(/"\[\.\.\.\]"/, "[...]")
    .replace(/"(\w+)":/g, "$1: ")
    .replace(/,/g, ", ");

  $("#info-code").textContent = [
    `import { createFrame, clearFrame, ${make}, composite } from "pixelfx";`,
    `import * as ${varName} from "pixelfx/fx/${fx.id}";`,
    ``,
    `const frame = createFrame(320, 180);`,
    `const fx = ${make}(${varName}, ${optsStr});`,
    ``,
    `function tick(dt) {`,
    `  fx.update(dt);`,
    `  clearFrame(frame);`,
    `  fx.draw(frame);`,
    `  composite(frame, imageData.data, null);`,
    `}`,
  ].join("\n");
}

function updateTimelineUI() {
  const p = state.studioPlayer;
  if (!p) return;
  const total = p.totalDuration();
  const elapsed = p.elapsedTime();
  const fps = p.fx.meta.fps;
  const totalFrames = Math.max(1, Math.round(total * fps));
  const currentFrame = clamp(Math.round(elapsed * fps), 0, totalFrames);

  if (!state.scrubbing) {
    $("#scrubber").value = String(Math.round((elapsed / total) * 1000));
  }
  $("#time-readout").textContent = `${elapsed.toFixed(2)}s / ${total.toFixed(2)}s`;
  $("#frame-readout").textContent = `Khung ${currentFrame} / ${totalFrames}`;

  const statusEl = $("#stage-status");
  if (!p.playing) {
    statusEl.textContent = "TẠM DỪNG";
    statusEl.hidden = false;
  } else if (p.acted && p.inst.frozen) {
    statusEl.textContent = "KHỰNG ĐÒN";
    statusEl.hidden = false;
  } else {
    statusEl.hidden = true;
  }
}

// ---- Sprite Sheet Export
function exportSpriteSheet() {
  const p = state.studioPlayer;
  if (!p) return;
  const fx = p.fx;
  const m = fx.meta;
  const [w, h] = m.size;
  const n = Math.max(1, Math.round(m.duration * m.fps) + (m.loop ? 0 : 1));
  const cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt((n * h) / w))));
  const rows = Math.ceil(n / cols);

  const cv = el("canvas", { width: cols * w, height: rows * h });
  const ctx = cv.getContext("2d");
  const frame = createFrame(w, h);
  const img = ctx.createImageData(w, h);
  const inst = createFx(fx.mod, {
    x: m.origin[0],
    y: m.origin[1],
    ...p.opts,
    flip: p.flip,
  });

  for (let i = 0; i < n; i++) {
    if (i > 0) inst.update(1 / m.fps);
    inst.draw(clearFrame(frame));
    composite(frame, img.data, null);
    ctx.putImageData(img, (i % cols) * w, Math.floor(i / cols) * h);
  }

  const dataUrl = cv.toDataURL("image/png");
  const preview = $("#sheet-preview");
  const scale = Math.max(1, Math.min(4, Math.floor(960 / (cols * w))));
  preview.src = dataUrl;
  preview.width = cols * w * scale;
  preview.height = rows * h * scale;
  preview.alt = `${fx.name} sprite sheet`;

  const dl = $("#sheet-download");
  dl.href = dataUrl;
  dl.download = `${fx.id.replace("/", "-")}-sheet.png`;

  $("#sheet-meta").textContent =
    `${n} khung hình • ${w} × ${h} px mỗi khung • ${cols} cột × ${rows} hàng • ${m.fps} fps`;

  const box = $("#sheet-box");
  box.hidden = false;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ---- Navigation & Mode Switching
function setMode(mode) {
  state.mode = mode;
  const isStudio = mode === "studio";
  $("#studio-view").hidden = !isStudio;
  $("#grid-view").hidden = isStudio;
  $("#mode-studio").setAttribute("aria-selected", String(isStudio));
  $("#mode-grid").setAttribute("aria-selected", String(!isStudio));
  if (!isStudio) {
    ensureGridBuilt();
  } else if (state.studioPlayer) {
    state.studioPlayer.updateRenderingMode();
  }
}

function stepSelection(delta) {
  const list = state.filtered.length ? state.filtered : FX;
  if (!list.length) return;
  const idx = list.findIndex((f) => f.id === state.selected?.id);
  const nextIdx = idx < 0 ? 0 : (idx + delta + list.length) % list.length;
  selectFx(list[nextIdx]);
}

function pickRandom() {
  const list = state.filtered.length ? state.filtered : FX;
  if (!list.length) return;
  if (list.length === 1) {
    selectFx(list[0]);
    return;
  }
  let candidate = list[Math.floor(Math.random() * list.length)];
  if (candidate.id === state.selected?.id) {
    candidate = list[(list.indexOf(candidate) + 1) % list.length];
  }
  selectFx(candidate);
}

function togglePlay() {
  const p = state.studioPlayer;
  if (!p) return;
  p.playing = !p.playing;
  const btn = $("#btn-play");
  btn.setAttribute("aria-pressed", String(p.playing));
  btn.textContent = p.playing ? "Tạm dừng" : "Phát tiếp";
  updateTimelineUI();
}

function toggleFlip() {
  const p = state.studioPlayer;
  if (!p) return;
  p.flip = !p.flip;
  $("#btn-flip").setAttribute("aria-pressed", String(p.flip));
  p.restart();
  renderUsageCode(p.fx);
}

function toggleNameplate() {
  state.showNameplate = !state.showNameplate;
  $("#stage-nameplate").hidden = !state.showNameplate;
  $("#btn-nameplate").setAttribute("aria-pressed", String(state.showNameplate));
}

// ---- Wire Events
function wireEvents() {
  $("#mode-studio").addEventListener("click", () => setMode("studio"));
  $("#mode-grid").addEventListener("click", () => setMode("grid"));

  $("#btn-prev").addEventListener("click", () => stepSelection(-1));
  $("#btn-next").addEventListener("click", () => stepSelection(1));
  $("#btn-random").addEventListener("click", pickRandom);

  const onSearch = (val) => {
    state.q = val;
    syncFilters();
  };
  $("#search").addEventListener("input", (e) => onSearch(e.target.value));
  $("#grid-search").addEventListener("input", (e) => onSearch(e.target.value));
  $("#clear-search").addEventListener("click", () => onSearch(""));
  $("#grid-clear-search").addEventListener("click", () => onSearch(""));

  $$("#type-filters .pill-btn, #grid-type-filters .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.type = btn.dataset.type;
      syncFilters();
    });
  });

  $("#stage-canvas").addEventListener("click", () => {
    const p = state.studioPlayer;
    if (!p) return;
    if (p.fx.meta.loop) togglePlay();
    else {
      p.playing = true;
      $("#btn-play").setAttribute("aria-pressed", "true");
      $("#btn-play").textContent = "Tạm dừng";
      p.restart();
    }
  });

  $("#btn-play").addEventListener("click", togglePlay);
  $("#btn-replay").addEventListener("click", () => {
    const p = state.studioPlayer;
    if (!p) return;
    p.playing = true;
    $("#btn-play").setAttribute("aria-pressed", "true");
    $("#btn-play").textContent = "Tạm dừng";
    p.restart();
    updateTimelineUI();
  });
  $("#btn-step").addEventListener("click", () => {
    const p = state.studioPlayer;
    if (!p) return;
    p.stepFrame();
    $("#btn-play").setAttribute("aria-pressed", "false");
    $("#btn-play").textContent = "Phát tiếp";
    updateTimelineUI();
  });

  $("#scrubber").addEventListener("input", (e) => {
    const p = state.studioPlayer;
    if (!p) return;
    state.scrubbing = true;
    p.playing = false;
    $("#btn-play").setAttribute("aria-pressed", "false");
    $("#btn-play").textContent = "Phát tiếp";
    p.seekNormalized(Number(e.target.value) / 1000);
    updateTimelineUI();
  });
  $("#scrubber").addEventListener("change", () => {
    state.scrubbing = false;
  });

  $("#pal-select").addEventListener("change", (e) => {
    const p = state.studioPlayer;
    if (!p) return;
    const val = e.target.value;
    if (val && PAL[val]) p.opts.palette = PAL[val];
    else delete p.opts.palette;
    renderPaletteSwatches(val);
    p.restart();
    renderUsageCode(p.fx);
  });

  $("#btn-seed").addEventListener("click", () => {
    const p = state.studioPlayer;
    if (!p) return;
    const seed = 1 + Math.floor(Math.random() * 9999);
    p.opts.seed = seed;
    $("#seed-badge").textContent = `Seed: ${seed}`;
    p.restart();
  });

  $("#btn-flip").addEventListener("click", toggleFlip);
  $("#btn-actor").addEventListener("click", (e) => {
    const p = state.studioPlayer;
    if (!p) return;
    p.actor = !p.actor;
    e.currentTarget.setAttribute("aria-pressed", String(p.actor));
    if (p.fx.mod.act) p.layout(p.aspect, p.pad);
    p.dirty = true;
    renderHitMarkers(p.fx);
    updateTimelineUI();
  });
  $("#btn-nameplate").addEventListener("click", toggleNameplate);
  $("#btn-sheet").addEventListener("click", exportSpriteSheet);

  $("#btn-copy").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const text = $("#info-code").textContent;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Đã sao chép!";
    } catch {
      getSelection().selectAllChildren($("#info-code"));
      btn.textContent = "Đã bôi đen code";
    }
    setTimeout(() => (btn.textContent = "Sao chép code"), 1500);
  });

  window.addEventListener("resize", () => {
    state.studioPlayer?.updateRenderingMode();
  });

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
      if (e.key === "Escape") document.activeElement.blur();
      return;
    }
    if (e.key === "/") {
      e.preventDefault();
      (state.mode === "studio" ? $("#search") : $("#grid-search")).focus();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      stepSelection(1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      stepSelection(-1);
    } else if (e.code === "Space") {
      e.preventDefault();
      togglePlay();
    } else if (e.code === "KeyR") {
      e.preventDefault();
      $("#btn-replay").click();
    } else if (e.code === "KeyF") {
      e.preventDefault();
      toggleFlip();
    } else if (e.code === "KeyN") {
      e.preventDefault();
      toggleNameplate();
    }
  });

  window.addEventListener("hashchange", () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const hit = FX_BY_ID.get(id);
    if (hit && hit.id !== state.selected?.id) {
      selectFx(hit, true);
    }
  });
}

// ---- Animation Clock (ticks only the active view)
let lastTime = performance.now();
function frameLoop(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (state.mode === "studio") {
    if (state.studioPlayer) {
      state.studioPlayer.tick(dt);
      updateTimelineUI();
    }
  } else {
    for (const tile of state.gridTiles) {
      if (tile.visible && tile.player && !tile.card.hidden) {
        tile.player.tick(dt);
      }
    }
  }
  requestAnimationFrame(frameLoop);
}

// ---- Boot
function init() {
  const catCount = new Set(FX.map((f) => f.cat)).size;
  $("#total-count").textContent = `${FX.length} hiệu ứng • ${catCount} nhóm chiêu thức`;

  buildCategoryPills($("#cat-pills"));
  buildCategoryPills($("#grid-cat-pills"));
  buildSidebarList();
  initPaletteSelect();
  wireEvents();
  syncFilters();

  const initialId = decodeURIComponent(location.hash.slice(1));
  const initialFx =
    FX_BY_ID.get(initialId) ??
    FX_BY_ID.get("moves/sword-combo") ??
    FX[0];
  if (initialFx) selectFx(initialFx, true);

  requestAnimationFrame(frameLoop);
}

init();
