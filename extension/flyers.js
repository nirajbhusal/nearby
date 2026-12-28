/** Cut-paper flyers from the Nearby web app, drawn in the popup list. */
(function (global) {
  const I = 'stroke="var(--gi)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const P = `fill="var(--gp)" ${I}`;
  const W = `fill="var(--gw)" ${I}`;
  const K = 'fill="var(--gi)"';
  const L = `fill="none" ${I}`;

  const GLYPHS = {
    cup: `<path d="M12 26h32v14a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z" ${W}/><path d="M44 30h4a6 6 0 0 1 0 13h-5" ${L}/><path d="M12 33h32" ${L}/><path d="M22 19c-4-4 4-6 0-11M34 19c-4-4 4-6 0-11" ${L}/><path d="M8 57h42" ${L}/>`,
    momo: `<path d="M7 42c0-15 11-25 25-25s25 10 25 25c0 6-6 9-12 9H19c-6 0-12-3-12-9z" ${W}/><path d="M32 17c-2 8-9 13-16 17M32 17c0 9-2 16-6 21M32 17c0 9 2 16 6 21M32 17c2 8 9 13 16 17" ${L}/><circle cx="32" cy="15" r="4.5" ${P}/>`,
    thali: `<circle cx="32" cy="32" r="25" ${W}/><circle cx="32" cy="35" r="8" ${P}/><circle cx="19" cy="25" r="5" ${P}/><circle cx="32" cy="18" r="5" ${W}/><circle cx="45" cy="25" r="5" ${P}/><path d="M18 43c2 3 4 5 7 6M46 43c-2 3-4 5-7 6" ${L}/>`,
    bowl: `<path d="M7 32h50c0 14-10 22-25 22S7 46 7 32z" ${W}/><path d="M13 32c2-8 9-9 12-5 3-6 13-6 14 0 5-3 11 0 12 5" ${P}/><path d="M42 24 55 7M47 26 60 12" ${L}/><path d="M14 41c4 3 8 3 12 0s8-3 12 0 8 3 12 0" ${L}/>`,
    plate: `<circle cx="32" cy="33" r="19" ${W}/><circle cx="32" cy="33" r="11" ${P}/><path d="M5 10v12a4 4 0 0 0 8 0V10M9 10v46M55 56V9c-5 3-6 9-6 17h6" ${L}/>`,
    pizza: `<path d="M9 17c15-9 31-9 46 0L32 58z" ${W}/><path d="M9 17c15-9 31-9 46 0l-3 6c-13-7-27-7-40 0z" ${P}/><circle cx="26" cy="31" r="4" ${P}/><circle cx="38" cy="32" r="4" ${P}/><circle cx="32" cy="44" r="3.5" ${P}/>`,
    beer: `<path d="M14 24h28v27a5 5 0 0 1-5 5H19a5 5 0 0 1-5-5z" ${P}/><path d="M42 30h6a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5h-6" ${L}/><path d="M12 25a7 7 0 0 1 5-12 9 9 0 0 1 16-2 8 8 0 0 1 11 9c0 4-3 6-6 6H16c-2 0-3 0-4-1z" ${W}/><path d="M23 33v14M33 33v14" ${L}/>`,
    cocktail: `<path d="M9 13h46L32 38z" ${W}/><path d="M17 21h30L32 38z" ${P}/><path d="M32 38v17M20 56h24" ${L}/><circle cx="47" cy="11" r="6" ${P}/><path d="M39 21 50 5" ${L}/>`,
    vinyl: `<circle cx="29" cy="34" r="24" ${K}/><circle cx="29" cy="34" r="17" fill="none" stroke="var(--gw)" stroke-width="1.6" opacity=".6"/><circle cx="29" cy="34" r="9" ${P}/><circle cx="29" cy="34" r="2" ${K}/><path d="M56 7v23L42 41" fill="none" stroke="var(--gi)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M56 7v23L42 41" fill="none" stroke="var(--gw)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    disco: `<path d="M32 3v10" ${L}/><circle cx="32" cy="35" r="22" ${W}/><path d="M12 27h40M10 36h44M13 45h38" ${L}/><path d="M32 13c-13 13-13 31 0 44M32 13c13 13 13 31 0 44M32 13v44" ${L}/><path d="M23 27h9v9h-9zM40 36h8v9h-8z" ${K}/><path d="M55 8l1.8 4.200 4.200 1.800-4.200 1.800L55 20l-1.800-4.200L49 14l4.200-1.800z" ${P}/>`,
    tree: `<path d="M29 40h6v17h-6z" ${K}/><path d="M32 6c9 0 14 6 14 12 6 2 9 7 9 12 0 8-7 13-14 13H23C16 43 9 38 9 30c0-5 3-10 9-12C18 12 23 6 32 6z" ${W}/><circle cx="24" cy="26" r="3" ${P}/><circle cx="38" cy="20" r="3" ${P}/><circle cx="41" cy="33" r="3" ${P}/><path d="M12 58h40" ${L}/>`,
    sunset: `<path d="M32 5v6M11 14l4 5M53 14l-4 5M4 34h6M54 34h6" ${L}/><path d="M14 42a18 18 0 0 1 36 0z" ${P}/><path d="M4 42h56" ${L}/><path d="M12 50h40M22 58h20" ${L}/>`,
    stupa: `<path d="M8 54h48v5H8z" ${K}/><path d="M11 54c0-13 9-20 21-20s21 7 21 20z" ${W}/><path d="M23 21h18v14H23z" ${P}/><path d="M27 21l5-15 5 15z" ${W}/><path d="M26 28h4M34 28h4" ${L}/><path d="M32 6 5 34M32 6l27 28" fill="none" stroke="var(--gi)" stroke-width="1.600" stroke-dasharray="4 3"/>`,
    peak: `<path d="M3 55 25 17l11 17 6-8 19 29z" ${W}/><path d="m25 17 7 11-6 4-5-3-5 3z" ${P}/><path d="M25 17V5l11 4-11 4" ${P}/>`,
    glider: `<path d="M5 25C10 10 22 5 32 5s22 5 27 20c-7-5-12-5-17 0-5-5-15-5-20 0-5-5-10-5-17 0z" ${P}/><path d="M22 25C24 11 28 6 32 5c4 1 8 6 10 20-5-5-15-5-20 0z" ${W}/><path d="M7 25l23 22M57 25 34 47M22 26l9 20M42 26l-9 20" fill="none" stroke="var(--gi)" stroke-width="1.800"/><circle cx="32" cy="46" r="4" ${K}/><path d="M32 50v5l-5 5M32 55l6 4" ${L}/>`,
    skate: `<path d="M5 25c2 7 6 9 11 9h32c5 0 9-2 11-9" fill="none" stroke="var(--gi)" stroke-width="9" stroke-linecap="round"/><path d="M5 25c2 7 6 9 11 9h32c5 0 9-2 11-9" fill="none" stroke="var(--gp)" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="45" r="6" ${W}/><circle cx="44" cy="45" r="6" ${W}/><path d="M16 14h12M36 9h14M40 18h8" ${L}/>`,
    kart: `<path d="M8 40h12l5-13h13l3 10 15 3v9H8z" ${P}/><circle cx="19" cy="50" r="8" ${K}/><circle cx="46" cy="50" r="8" ${K}/><circle cx="19" cy="50" r="2.600" fill="var(--gw)"/><circle cx="46" cy="50" r="2.600" fill="var(--gw)"/><circle cx="31" cy="17" r="8" ${W}/><path d="M31 17h8" ${L}/><path d="M2 32h7M2 24h11" ${L}/>`,
    boat: `<path d="M5 40h54c-3 9-8 13-14 13H19C13 53 8 49 5 40z" ${P}/><path d="M30 40V9L11 34h19z" ${W}/><path d="M35 40V17l15 17v6z" ${W}/><path d="M4 59c5-3 9-3 14 0s9 3 14 0 9-3 14 0 9 3 14 0" ${L}/>`,
    slide: `<path d="M10 58V12M22 58V12M10 22h12M10 33h12M10 44h12" ${L}/><path d="M22 14c16 0 11 28 34 30v10C27 53 34 26 22 26z" ${P}/><path d="M40 21a4 4 0 0 0 8 0c0-3-4-8-4-8s-4 5-4 8zM52 30a3 3 0 0 0 6 0c0-2-3-6-3-6s-3 4-3 6z" ${W}/>`,
    joystick: `<path d="M8 42h48v14H8z" ${W}/><path d="M22 42V25" fill="none" stroke="var(--gi)" stroke-width="5"/><circle cx="22" cy="16" r="10" ${P}/><circle cx="41" cy="42" r="6" ${P}/><path d="M14 49h12" ${L}/>`,
    bounce: `<ellipse cx="32" cy="46" rx="27" ry="7" ${P}/><path d="M9 49v10M55 49v10M32 53v7" ${L}/><circle cx="32" cy="11" r="6" ${W}/><path d="M32 18v9M32 21l-13-7M32 21l13-7M32 27l-9 8M32 27l9 8" fill="none" stroke="var(--gi)" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>`,
    paw: `<path d="M32 30c9 0 17 9 17 17 0 6-5 9-9 9-3 0-5-1-8-1s-5 1-8 1c-4 0-9-3-9-9 0-8 8-17 17-17z" ${P}/><ellipse cx="13" cy="28" rx="6" ry="8" ${W}/><ellipse cx="25" cy="15" rx="6" ry="9" ${W}/><ellipse cx="40" cy="15" rx="6" ry="9" ${W}/><ellipse cx="52" cy="28" rx="6" ry="8" ${W}/>`,
    popcorn: `<path d="M12 27h40l-5 31H17z" ${W}/><path d="M22 27l2 31h7V27zM40 27l-1 31h6l5-31z" ${P}/><path d="M11 28a7 7 0 0 1 3-12 8 8 0 0 1 12-7 8 8 0 0 1 13 0 8 8 0 0 1 11 7 7 7 0 0 1 3 12z" ${W}/><path d="M22 20c2-2 4-2 6 0M36 18c2-2 4-1 5 1" ${L}/>`,
    masks: `<path d="M5 12c8 4 18 4 26 0v20c0 9-6 15-13 17C11 47 5 41 5 32z" ${W}/><path d="M29 22c10 4 20 4 30 0v17c0 10-7 16-15 18-8-2-15-8-15-18z" ${P}/><path d="M12 24h4M21 24h4M12 34c3 5 9 5 12 0M36 34h4M48 34h4M37 47c4-4 10-4 14 0" ${L}/>`,
    frame: `<path d="M7 13h50v42H7z" ${P}/><path d="M14 20h36v28H14z" ${W}/><path d="M14 44l11-13 9 9 6-6 10 11v3H14z" ${K}/><circle cx="41" cy="27" r="3.500" ${P}/><path d="M22 13 32 4l10 9" ${L}/>`,
    cave: `<path d="M4 57C4 27 15 9 32 9s28 18 28 48z" ${W}/><path d="M18 57c0-15 5-25 14-25s14 10 14 25z" ${K}/><path d="M32 41c-3-4-8-4-10 0 3-1 4 0 5 2 2-1 3-1 5 1 2-2 3-2 5-1 1-2 2-3 5-2-2-4-7-4-10 0z" fill="var(--gp)"/><path d="M15 25l5 4M45 21l-4 6" ${L}/>`,
    bunk: `<path d="M9 7v51M55 7v51" ${L}/><path d="M9 21h46v7H9zM9 45h46v7H9z" ${P}/><path d="M13 13h13v8H13zM13 37h13v8H13z" ${W}/><path d="M39 28v17M47 28v17M39 34h8M39 40h8" ${L}/>`,
    house: `<path d="M12 29v28h40V29L32 11z" ${W}/><path d="M5 32 32 8l27 24" fill="none" stroke="var(--gi)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 32 32 8l27 24" fill="none" stroke="var(--gp)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 57V43a7 7 0 0 1 14 0v14z" ${P}/>`,
    tower: `<path d="M14 9h36v49H14z" ${W}/><path d="M21 16h8v8h-8zM35 16h8v8h-8zM21 30h8v8h-8zM35 30h8v8h-8z" ${P}/><path d="M27 58V45h10v13z" ${K}/><path d="M8 58h48" ${L}/>`,
    key: `<circle cx="21" cy="24" r="15" ${P}/><circle cx="21" cy="24" r="5" ${W}/><path d="M32 34 54 56M44 46l6-6M50 52l5-5" fill="none" stroke="var(--gi)" stroke-width="5" stroke-linecap="round"/>`,
    sofa: `<path d="M14 32V20a7 7 0 0 1 7-7h22a7 7 0 0 1 7 7v12" ${W}/><path d="M5 34a6 6 0 0 1 12 0v6h30v-6a6 6 0 0 1 12 0v15H5z" ${P}/><path d="M12 49v7M52 49v7M32 14v25" ${L}/>`,
    block: `<path d="M5 29h17v29H5zM22 13h20v45H22zM42 34h17v24H42z" ${W}/><path d="M22 13 32 4l10 9z" ${P}/><path d="M28 22h8M28 31h8M28 40h8M11 37h5M11 46h5M48 42h5M48 50h5" ${L}/>`,
    party: `<path d="M6 58 21 21l22 22z" ${P}/><path d="M17 31l16 16M12 44l8 8" ${L}/><path d="M33 26c0-8 3-13 9-15M39 32c6-1 12 1 16 6" ${L}/><circle cx="50" cy="13" r="3.500" ${W}/><circle cx="27" cy="9" r="3" ${W}/><path d="M55 24l3-3M35 14l-2-6M52 48l5 2" ${L}/>`,
  };

  const BY_KIND = {
    coffee: "cup",
    momo: "momo",
    thakali: "thali",
    local: "bowl",
    food: "plate",
    live: "vinyl",
    bar: "beer",
    club: "disco",
    park: "tree",
    sunset: "sunset",
    area: "block",
    hostel: "bunk",
    coliving: "sofa",
    apartment: "key",
    guesthouse: "house",
    hotel: "tower",
    adrenaline: "peak",
    splash: "slide",
    games: "joystick",
    screen: "popcorn",
    wonder: "frame",
  };

  const PIZZA = /pizza|italian|concerto|roadhouse/i;
  const BY_NAME = [
    [/stupa|durbar square|temple|buddha park/i, "stupa"],
    [/cocktail|bitters|roof/i, "cocktail"],
    [/paraglid/i, "glider"],
    [/skate/i, "skate"],
    [/kart/i, "kart"],
    [/boat/i, "boat"],
    [/zoo|butterfly/i, "paw"],
    [/jump|trampoline/i, "bounce"],
    [/theat(re|er)/i, "masks"],
    [/cave|gorge|falls/i, "cave"],
  ];

  function seed(id) {
    let hash = 2166136261;
    for (let index = 0; index < id.length; index += 1) hash = Math.imul(hash ^ id.charCodeAt(index), 16777619);
    return hash >>> 0;
  }

  function rays() {
    let path = "";
    for (let index = 0; index < 12; index += 1) {
      const from = (index * Math.PI) / 6;
      const to = from + Math.PI / 12;
      path += `M50 50L${(50 + 80 * Math.cos(from)).toFixed(1)} ${(50 + 80 * Math.sin(from)).toFixed(1)}L${(50 + 80 * Math.cos(to)).toFixed(1)} ${(50 + 80 * Math.sin(to)).toFixed(1)}Z`;
    }
    return path;
  }

  function checks() {
    let path = "";
    for (let row = 0; row < 5; row += 1) {
      for (let col = row % 2; col < 5; col += 2) path += `M${col * 20} ${row * 20}h20v20h-20z`;
    }
    return path;
  }

  const RAYS = rays();
  const CHECKS = checks();
  const DOTS = Array.from({ length: 25 }, (_, index) => ({ x: 10 + (index % 5) * 20, y: 10 + Math.floor(index / 5) * 20 }));

  function backdrop(index) {
    if (index === 0) return `<path d="${RAYS}"/>`;
    if (index === 1) return `<path d="${CHECKS}"/>`;
    if (index === 2) return DOTS.map((dot) => `<circle cx="${dot.x}" cy="${dot.y}" r="5"/>`).join("");
    if (index === 3) return `<path d="M-10 0h20l-10 100h-20zM30 0h20l-10 100H20zM70 0h20l-10 100H60zM110 0h20l-10 100h-20z"/>`;
    if (index === 4) return `<circle cx="50" cy="50" r="40"/>`;
    return `<path d="M0 62c12-12 22-12 34 0s22 12 34 0 22-12 34 0v40H0z"/>`;
  }

  function glyphFor(spot) {
    if (spot.bucket === "eat" && PIZZA.test(`${spot.name} ${spot.line ?? ""}`)) return "pizza";
    if (spot.bucket === "hangout" || spot.bucket === "play") {
      const named = BY_NAME.find(([pattern]) => pattern.test(spot.name));
      if (named) return named[1];
    }
    return BY_KIND[spot.kinds[0]] ?? "party";
  }

  function flyerHtml(spot) {
    const look = seed(spot.id);
    const glyph = glyphFor(spot);
    return `<span class="flyer is-small" data-bucket="${spot.bucket}" data-tone="${look % 3}" aria-hidden="true"><svg viewBox="0 0 100 100"><g class="flyer-back">${backdrop(Math.floor(look / 3) % 6)}</g><g transform="translate(17 17) scale(1.03)">${GLYPHS[glyph]}</g></svg></span>`;
  }

  global.NearbyFlyers = { flyerHtml, glyphFor };
})(globalThis);
