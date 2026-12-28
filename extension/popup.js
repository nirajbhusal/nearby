const SITE = "https://nirajbhusal.github.io/nearby";
const HEART = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2C5 8 6.8 6.4 9 6.4c1.3 0 2.4.6 3 1.6.6-1 1.7-1.6 3-1.6 2.2 0 4 1.6 4 4.4C19 15.6 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg>`;
const HEART_ON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2C5 8 6.8 6.4 9 6.4c1.3 0 2.4.6 3 1.6.6-1 1.7-1.6 3-1.6 2.2 0 4 1.6 4 4.4C19 15.6 12 20 12 20z" fill="currentColor"/></svg>`;

const DAYS = { Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun" };
const SYNONYMS = {
  cafe: "coffee",
  cafes: "coffee",
  café: "coffee",
  momos: "momo",
  music: "live music",
  gig: "live music",
  gigs: "live music",
  party: "dance floors",
  club: "dance floors",
  clubs: "dance floors",
  dance: "dance floors",
  drinks: "bars",
  beer: "bars",
  pub: "bars",
  sunset: "sunset spots",
  view: "sunset spots",
  views: "sunset spots",
  movie: "movies",
  film: "movies",
  cinema: "movies",
  hostel: "hostels",
  apartment: "apartments",
  swim: "splash",
  pool: "splash",
  museum: "museums",
};
const FILLER = new Set(["in", "at", "the", "a", "an", "for", "to", "near", "me", "nearby", "best", "good", "places", "place", "spot", "spots", "of", "some"]);

const storage = {
  async get() {
    if (globalThis.chrome?.storage?.local) {
      return chrome.storage.local.get({ saved: [], prefs: { city: "kathmandu", bucket: "eat", theme: "light" } });
    }
    try {
      return {
        saved: JSON.parse(localStorage.getItem("nearby.saved") || "[]"),
        prefs: JSON.parse(localStorage.getItem("nearby.prefs") || '{"city":"kathmandu","bucket":"eat","theme":"light"}'),
      };
    } catch {
      return { saved: [], prefs: { city: "kathmandu", bucket: "eat" } };
    }
  },
  async set( partial ) {
    if (partial.prefs?.theme === "light" || partial.prefs?.theme === "dark") {
      localStorage.setItem("nearby-theme-choice", partial.prefs.theme);
    }
    if (globalThis.chrome?.storage?.local) {
      await chrome.storage.local.set(partial);
      return;
    }
    if (partial.saved) localStorage.setItem("nearby.saved", JSON.stringify(partial.saved));
    if (partial.prefs) {
      localStorage.setItem("nearby.prefs", JSON.stringify(partial.prefs));
      if (partial.prefs.theme === "light" || partial.prefs.theme === "dark") {
        localStorage.setItem("nearby-theme-choice", partial.prefs.theme);
      }
    }
  },
};

const state = {
  catalog: null,
  bucket: "eat",
  city: "kathmandu",
  filter: "all",
  query: "",
  saved: [],
  pickId: null,
  theme: "light",
};

const SHOUTS = {
  eat: "Let's eat",
  hangout: "Who's around?",
  live: "Find your people",
  play: "Do something fun",
  saved: "Your plans",
};

const SUN = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const MOON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3.2A8.5 8.5 0 1 0 20.8 16 7 7 0 0 1 16 3.2z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;

function fold(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function readableHours(value) {
  if (!value) return "";
  if (value === "24/7") return "Open day and night";
  if (value === "sunrise-sunset") return "Sunrise to sunset";
  return value
    .replace(/\b(Mo-Su|Su-Sa)\b/g, "Daily")
    .replace(/\s*;\s*/g, ", ")
    .replace(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, "$1 to $2")
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, (day) => DAYS[day])
    .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)-(?=[MTWFS])/g, "$1 to ")
    .replace(/,(?=\S)/g, ", ")
    .replace(/\bPH\b/g, "holidays")
    .replace(/\boff\b/g, "closed");
}

function bucketInfo(id) {
  return state.catalog.buckets.find((bucket) => bucket.id === id) ?? state.catalog.buckets[0];
}

function cityInfo(id) {
  return state.catalog.cities.find((city) => city.id === id) ?? state.catalog.cities[0];
}

function kindLabels(spot) {
  const { filters } = bucketInfo(spot.bucket);
  return spot.kinds
    .flatMap((kind) => filters.filter((filter) => filter.id === kind))
    .filter((filter) => filter.id !== "food")
    .map((filter) => filter.label);
}

function matchesFilter(spot, filter) {
  if (filter === "all") return true;
  if (spot.bucket === "eat" && filter === "food") return !spot.kinds.some((kind) => kind !== "food");
  return spot.kinds.includes(filter);
}

function matchesQuery(spot, query) {
  const words = fold(query)
    .split(/[^a-z0-9.']+/)
    .filter((word) => word.length > 1 && !FILLER.has(word));
  if (words.length === 0) return true;
  const name = fold(spot.name);
  const place = fold(`${spot.area ?? ""} ${spot.city}`);
  const about = fold(`${kindLabels(spot).join(" ")} ${spot.knownFor ?? ""} ${spot.perks.join(" ")} ${spot.line ?? ""} ${bucketInfo(spot.bucket).label}`);
  return words.every((word) => {
    const alias = SYNONYMS[word];
    return name.includes(word) || place.includes(word) || about.includes(word) || (alias && about.includes(alias));
  });
}

function savedIds() {
  return new Set(state.saved.map((row) => row.id));
}

function pool() {
  const saved = savedIds();
  return state.catalog.spots.filter((spot) => {
    if (spot.city !== state.city) return false;
    if (state.bucket === "saved") return saved.has(spot.id);
    return spot.bucket === state.bucket;
  });
}

function visibleSpots() {
  return pool()
    .filter((spot) => (state.bucket === "saved" ? true : matchesFilter(spot, state.filter)))
    .filter((spot) => matchesQuery(spot, state.query))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function mapsHref(spot) {
  if (spot.mapsUrl) return spot.mapsUrl;
  const city = cityInfo(spot.city).label;
  if (spot.approx) {
    const query = [spot.name, spot.area, city].filter(Boolean).join(" ");
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`;
}

function nearbyHref(spot) {
  return `${SITE}/${spot.bucket}/?city=${spot.city}&id=${encodeURIComponent(spot.id)}`;
}

function persistPrefs() {
  return storage.set({
    prefs: {
      city: state.city,
      bucket: state.bucket === "saved" ? "eat" : state.bucket,
      theme: state.theme,
    },
  });
}

function applyTheme(theme) {
  state.theme = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.style.colorScheme = state.theme;
  const button = document.getElementById("theme-btn");
  const light = state.theme === "light";
  button.innerHTML = light ? SUN : MOON;
  button.setAttribute("aria-label", light ? "Switch to dark" : "Switch to light");
}

async function toggleSave(id) {
  const on = savedIds().has(id);
  state.saved = on ? state.saved.filter((row) => row.id !== id) : [...state.saved, { id, savedAt: Date.now() }];
  await storage.set({ saved: state.saved });
  render();
}

function pickRandom() {
  const spots = visibleSpots();
  if (spots.length === 0) {
    state.pickId = null;
    render();
    return;
  }
  const next = spots[Math.floor(Math.random() * spots.length)];
  state.pickId = next.id;
  render();
  const list = document.getElementById("list");
  const card = document.querySelector(`[data-id="${CSS.escape(next.id)}"]`);
  if (card && list) {
    const top = card.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    list.scrollTop = Math.max(0, top - 8);
  }
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === false || value == null) continue;
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children) node.append(child);
  return node;
}

function renderTabs() {
  const tabs = document.getElementById("tabs");
  tabs.replaceChildren();
  const items = [...state.catalog.buckets.map((bucket) => ({ id: bucket.id, label: bucket.label })), { id: "saved", label: "Saved" }];
  for (const item of items) {
    const button = el("button", {
      className: "tab",
      type: "button",
      role: "tab",
      "aria-selected": state.bucket === item.id ? "true" : "false",
      text: item.label,
    });
    button.addEventListener("click", () => {
      state.bucket = item.id;
      state.filter = "all";
      state.pickId = null;
      persistPrefs();
      render();
    });
    tabs.append(button);
  }
}

function renderCities() {
  const wrap = document.getElementById("cities");
  wrap.replaceChildren();
  for (const city of state.catalog.cities) {
    const button = el("button", {
      type: "button",
      "aria-pressed": state.city === city.id ? "true" : "false",
      text: city.label,
    });
    button.addEventListener("click", () => {
      state.city = city.id;
      state.pickId = null;
      persistPrefs();
      render();
    });
    wrap.append(button);
  }
}

function renderChips() {
  const wrap = document.getElementById("chips");
  wrap.replaceChildren();
  if (state.bucket === "saved") {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  const info = bucketInfo(state.bucket);
  const everything = pool();
  const filters = [{ id: "all", label: "All" }, ...info.filters];
  for (const item of filters) {
    const count = item.id === "all" ? everything.length : everything.filter((spot) => matchesFilter(spot, item.id)).length;
    if (count === 0 && state.filter !== item.id) continue;
    const button = el("button", {
      className: "chip",
      type: "button",
      "aria-pressed": state.filter === item.id ? "true" : "false",
    });
    button.append(item.label, el("span", { className: "chip-count", text: String(count) }));
    button.addEventListener("click", () => {
      state.filter = item.id;
      state.pickId = null;
      render();
    });
    wrap.append(button);
  }
}

function renderPick(spots) {
  const box = document.getElementById("pick");
  const spot = spots.find((row) => row.id === state.pickId) ?? state.catalog.spots.find((row) => row.id === state.pickId);
  if (!spot || !state.pickId) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  box.hidden = false;
  box.replaceChildren(
    el("p", { className: "kicker", text: "Tonight's pick" }),
    el("p", { className: "name", text: spot.name }),
    el("p", {
      className: "meta",
      text: [kindLabels(spot)[0] || bucketInfo(spot.bucket).label, spot.area, cityInfo(spot.city).label].filter(Boolean).join(" · "),
    }),
  );
}

function renderCard(spot) {
  const saved = savedIds().has(spot.id);
  const category = kindLabels(spot)[0] || bucketInfo(spot.bucket).label;
  const heart = el("button", {
    className: saved ? "save-btn is-on" : "save-btn",
    type: "button",
    "aria-pressed": saved ? "true" : "false",
    "aria-label": saved ? `Remove ${spot.name} from saved` : `Save ${spot.name}`,
  });
  heart.innerHTML = saved ? HEART_ON : HEART;
  heart.addEventListener("click", () => toggleSave(spot.id));

  const copy = el("span", { className: "spot-copy" }, [
    el("span", { className: "spot-name", text: spot.name }),
    el("span", { className: "spot-meta", text: [category, spot.area].filter(Boolean).join(" · ") }),
  ]);
  if (spot.hours) copy.append(el("span", { className: "spot-hours", text: readableHours(spot.hours) }));
  if (spot.line) copy.append(el("span", { className: "spot-line", text: spot.line }));

  const flyer = el("span");
  flyer.innerHTML = globalThis.NearbyFlyers.flyerHtml(spot);

  const maps = el("a", { href: mapsHref(spot), target: "_blank", rel: "noopener noreferrer", text: "Open in Google Maps" });
  const nearby = el("a", {
    className: "primary",
    href: nearbyHref(spot),
    target: "_blank",
    rel: "noopener noreferrer",
    text: "Open on Nearby",
  });

  return el("li", { "data-id": spot.id }, [
    el("article", { className: `spot-face${state.pickId === spot.id ? " is-pick" : ""}` }, [
      el("div", { className: "spot-row" }, [
        el("div", { className: "spot-open" }, [flyer.firstElementChild, copy]),
        heart,
      ]),
      el("div", { className: "actions" }, [maps, nearby]),
    ]),
  ]);
}

function renderList(spots) {
  const list = document.getElementById("list");
  list.replaceChildren();
  if (spots.length === 0) {
    const empty = el("div", { className: "empty" });
    if (state.bucket === "saved") {
      empty.append(el("strong", { text: "No saved spots yet" }), el("p", { text: "Tap the heart on a place and it will wait here." }));
    } else {
      empty.append(el("strong", { text: "Nothing here" }), el("p", { text: bucketInfo(state.bucket).empty }));
    }
    list.append(empty);
    return;
  }
  const ul = el("ul", { className: "spot-list" });
  for (const spot of spots) ul.append(renderCard(spot));
  list.append(ul);
}

function renderCount(spots) {
  const count = document.getElementById("count");
  const city = cityInfo(state.city).label;
  if (state.bucket === "saved") {
    count.textContent = `${spots.length} saved ${spots.length === 1 ? "spot" : "spots"} in ${city}`;
    return;
  }
  const info = bucketInfo(state.bucket);
  const noun = spots.length === 1 ? info.noun[0] : info.noun[1];
  count.textContent = `${spots.length} ${noun} in ${city}`;
}

function render() {
  document.getElementById("app").dataset.bucket = state.bucket;
  document.getElementById("shout").textContent = SHOUTS[state.bucket] || "Let's eat";
  const spots = visibleSpots();
  renderTabs();
  renderCities();
  renderChips();
  renderCount(spots);
  renderPick(spots);
  renderList(spots);
}

async function boot() {
  const catalogUrl = globalThis.chrome?.runtime?.getURL ? chrome.runtime.getURL("data/places.json") : "data/places.json";
  const response = await fetch(catalogUrl);
  if (!response.ok) throw new Error("Could not load places");
  state.catalog = await response.json();
  const stored = await storage.get();
  state.saved = Array.isArray(stored.saved) ? stored.saved.filter((row) => row && typeof row.id === "string") : [];
  const prefs = stored.prefs && typeof stored.prefs === "object" ? stored.prefs : {};
  if (state.catalog.cities.some((city) => city.id === prefs.city)) state.city = prefs.city;
  if (state.catalog.buckets.some((bucket) => bucket.id === prefs.bucket)) state.bucket = prefs.bucket;
  applyTheme(prefs.theme === "dark" ? "dark" : document.documentElement.dataset.theme === "dark" ? "dark" : "light");

  document.getElementById("theme-btn").addEventListener("click", () => {
    applyTheme(state.theme === "light" ? "dark" : "light");
    persistPrefs();
  });
  document.getElementById("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    state.pickId = null;
    render();
  });
  document.getElementById("random-btn").addEventListener("click", pickRandom);
  render();
}

boot().catch((error) => {
  const list = document.getElementById("list");
  list.replaceChildren(el("div", { className: "empty" }, [el("strong", { text: "Nearby could not load" }), el("p", { text: String(error.message || error) })]));
});
