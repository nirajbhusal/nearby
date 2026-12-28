/**
 * Builds the Hang out and Play place files from OpenStreetMap.
 *
 * The picks below are hand-chosen. Names, points, hours and websites come from
 * the OSM object, so a rerun refreshes them. `line` is our own copy: keep it to
 * the mood, or to what the object itself says. Leave it out rather than guess.
 *
 *   node scripts/build-social-places.mjs
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OVERPASS = "https://overpass.kumi.systems/api/interpreter";
const out = (name) => fileURLToPath(new URL(`../src/data/nepal/${name}`, import.meta.url));

/** [osm ref, kinds, area, line, name override] */
const HANGOUT = [
  // Kathmandu Valley: bars, live music, clubs
  ["n4327597890", ["live", "bar"], "Thamel", "Rock bar, loud guitars, late finish. Bring your air-drumming friend."],
  ["n4697090889", ["live", "bar"], "Thamel", "The name says it. Go for the band, stay for the encore."],
  ["n6231328428", ["live", "bar"], "Thamel", "One love, cold drinks and a very relaxed dress code."],
  ["n4104026289", ["bar"], "Thamel", "Right on the chowk, which makes it the easiest meet-up point in Thamel."],
  ["n4764660021", ["bar"], "Thamel", "Pub that opens at four. So does your evening."],
  ["n6316039085", ["bar"], "Thamel", "Irish pub energy in the middle of Thamel. Someone will start singing."],
  ["n4363030845", ["bar"], "Thamel"],
  ["n4764659922", ["bar"], "Thamel", "Small pub, big chats. The kind of place you leave with new friends."],
  ["n6078491985", ["bar"], "Thamel"],
  ["n13306573301", ["bar"], "Thamel"],
  ["n4774872364", ["bar"], "Thamel"],
  ["n8402298659", ["bar"], "Thamel", "Café by day, bar by night. No need to change seats."],
  ["n5066973421", ["bar", "sunset"], "Paknajol", "Rooftop drinks above the Thamel buzz."],
  ["n9076898201", ["bar"], "Lazimpat", "Open from two, pouring until midnight."],
  ["w204881928", ["bar"], "Lazimpat"],
  ["n13260745701", ["bar"], "Durbar Marg", "Dress up a little. It's Durbar Marg."],
  ["n13304539501", ["bar"], "Thapathali", "Cocktails first, decisions later."],
  ["n9529645929", ["bar"], "Baluwatar"],
  ["n1892815646", ["bar"], "Jhamsikhel", "A Jhamsikhel classic for long, slow evenings."],
  ["n9951983477", ["bar"], "Jhamsikhel"],
  ["n9944043218", ["bar"], "Patan", "A drink a few steps from Patan Durbar Square."],
  ["n1964968475", ["club"], "Thamel", "Thamel dance floor. Save some energy for after midnight."],
  ["n3632902993", ["club"], "Tangal", "Twenty-five hours is a promise, not a typo."],
  ["n8695713357", ["club"], "Thamel"],
  // Kathmandu Valley: squares, gardens, sunset spots
  ["w85650618", ["park"], "Thamel", "Fountains, lawns and total quiet, one wall away from Thamel's horns."],
  ["w56688296", ["park"], "Boudha", "Join the evening loop around the stupa, then grab a rooftop seat.", "Boudhanath Stupa"],
  ["n2230569085", ["park"], "Patan", "Sit on the temple steps and people-watch until the lights come on."],
  ["r21498033", ["park"], "Basantapur", "Pigeons, palaces and half the city passing through."],
  ["n12287948902", ["park"], "Bhaktapur", "Rows of clay pots drying in the sun. Bring a camera.", "Pottery Square"],
  ["n6807710417", ["park"], "Jamal"],
  ["w171231503", ["park"], "Patan", "Urban garden meets art space. Very sit-down-and-stay-a-while."],
  ["w208532790", ["park"], "Balaju"],
  ["r2617276", ["park"], "Pulchowk", "It's called Love Garden. You know who to bring."],
  ["w301887470", ["park"], "Kupondole", "Riverside stretch for walks, games and evening air."],
  ["w172774287", ["park"], "Chobhar", null, "Manjushree Park"],
  ["w680349047", ["park"], "Boudha", "A calmer corner near the stupa."],
  ["w1158356596", ["park"], "Swayambhu", "Giant golden Buddhas at the foot of the Swayambhu hill."],
  ["n14073012705", ["sunset"], "West rim", "A hill named after selfies. No further questions."],
  ["n14073012701", ["sunset"], "Halchowk", "The whole valley, lit up, from the west side."],
  ["n14072964997", ["sunset"], "West rim", "Monastery hill with the city laid out below.", "Amitabha Monastery View Spot"],
  ["n2365593755", ["sunset"], "Pharping", "Out of town, up a hill, worth the ride."],
  ["n14061119417", ["sunset"], "Bhaktapur"],
  // Pokhara
  ["n3635819232", ["live", "bar"], "Lakeside", "A Lakeside institution that opens at eleven and goes till midnight."],
  ["n4800813806", ["live", "bar"], "Lakeside", "Blues, beers and Lakeside just outside."],
  ["w515904657", ["live", "bar"], "Lakeside", "Rock bar on the main strip. Loud is the point."],
  ["n4290990090", ["bar"], "Lakeside"],
  ["n4800743286", ["bar"], "Lakeside", "Irish pub, Himalayan backdrop. Somehow it works."],
  ["n13344332241", ["bar"], "Khahare"],
  ["n8578807773", ["bar", "sunset"], "Lakeside", "Up top, where the evening looks better.", "The Roof"],
  ["n4688687989", ["bar"], "Khahare", "North Lakeside bar for barefoot kind of evenings."],
  ["n4707657489", ["bar"], "Lakeside"],
  ["n12876569727", ["bar"], "Lakeside"],
  ["w423531153", ["bar"], "Lakeside", "Pub with a name that doubles as a plan."],
  ["n4800970676", ["bar"], "Lakeside", "Match on, grill going, everyone shouting at the same screen."],
  ["n4247734889", ["club"], "Lakeside"],
  ["n4690113177", ["club"], "Lakeside", "Lakeside after dark, bass turned up."],
  ["w203969496", ["park"], "Damside", "Quiet end of the lake, with room to lie down."],
  ["n11812281742", ["park"], "Phewa Lake", "A temple on its own tiny island. The boat ride is half the fun.", "Tal Barahi Temple Island"],
  ["n10187741487", ["park"], "Ratopahiro", null, "Botanical Garden"],
  ["w554650644", ["sunset"], "Phewa Lake", "A kiosk whose entire job is sunsets. Respect.", "Sunset-watching kiosk"],
  ["n3485963579", ["sunset"], "Sarangkot", "The famous sunrise one. Set the alarm, thank us later."],
  ["n4161865224", ["sunset"], "Lakeside", "Water, boats and hills in one frame."],
  ["n4666814990", ["sunset"], "Pumdikot", "Climb the tower, get the lake and the peaks."],
  ["n5500051503", ["sunset"], "Methlang", "Halfway up the hill, all of the view."],
  ["n5504193918", ["sunset"], "Pokhara city", "It's literally called Lovely Hill."],
];

const PLAY = [
  // Kathmandu Valley
  ["n3092671516", ["adrenaline"], "Thamel", "Climbing wall in the middle of Thamel. Chalk up."],
  ["n5481584718", ["adrenaline"], "Thamel", "Climb and train indoors, ten till nine."],
  ["n5420159853", ["adrenaline"], "Paknajol", "Sport climbing for first-timers and wall addicts."],
  ["n4065088730", ["adrenaline"], "Patan", "Short walls, soft landings, sore forearms.", "Bouldering Gym, Patan"],
  ["n13116573452", ["adrenaline"], "Golfutar", "Ramps, rails and a friendly crowd to fall over with."],
  ["n4582351699", ["adrenaline"], "Ring Road", "Last one over the line buys dinner.", "Go Kart"],
  ["w178431626", ["games"], "Dhumbarahi", "Indoor trampolines. Your knees will complain, your inner kid won't."],
  ["n14136363739", ["games"], "Jhamsikhel", "Trampolines on the Patan side. Socks on, dignity off."],
  ["n10032702917", ["games"], "Bhrikuti Mandap", "An ice rink in Kathmandu. Yes, really."],
  ["w186148765", ["games"], "Bhrikuti Mandap", "Old-school rides and cotton-candy energy."],
  ["n12291042426", ["games"], "Chabahil", "Arcade night, sorted."],
  ["w234098633", ["games"], "Baluwatar", "Futsal with friends. Trash talk included."],
  ["n10050716157", ["games"], "Balkot", "Rack them up."],
  ["w52885782", ["games"], "Jawalakhel", "Tigers, rhinos and red pandas in the middle of Patan."],
  ["w448614133", ["splash"], "Chobhar", "Water slides and rides, open ten till five.", "Whoopee Land"],
  ["w302847876", ["splash"], "Bhaktapur side", "Full water-park day out. Pack a dry shirt.", "Kathmandu Fun Valley"],
  ["w208412356", ["splash"], "Dhapasi"],
  ["w185960377", ["splash"], "Balaju", "The classic city cool-down."],
  ["w206093286", ["splash"], "Boudha side"],
  ["n12408679301", ["screen"], "Thamel", "Big screen, bigger popcorn, right in Thamel."],
  ["n12408909001", ["screen"], "Kamalpokhari", null, "Big Movies"],
  ["n9412182817", ["screen"], "Baneshwor", null, "One Cinemas"],
  ["w180218166", ["screen"], "Kirtipur"],
  ["n4863826021", ["screen"], "Durbar Marg", null, "Q's Cinemas"],
  ["n10023273927", ["screen"], "Bhaktapur"],
  ["n10973663907", ["screen"], "Teku", "Live theatre, up close."],
  ["w126183887", ["screen"], "Jamal", null, "National Theatre"],
  ["w24758025", ["wonder"], "Durbar Marg", "Wander through a former royal palace. Closed Tuesdays and Wednesdays."],
  ["w905518415", ["wonder"], "Thamel", "Nepali art, old and new, off the Thamel lanes."],
  ["w502031421", ["wonder"], "Boudha", "Brick vaults, good light, art inside. A short walk from the stupa."],
  ["w136488251", ["wonder"], "Chhauni", "The national collection, best before a Swayambhu climb.", "National Museum, Chhauni"],
  ["w208812198", ["wonder"], "Swayambhu"],
  ["n2852782177", ["wonder"], "Durbar Marg"],
  ["n6499243432", ["wonder"], "Changunarayan", "Tiny museum, big hilltop village charm."],
  ["w207293089", ["wonder"], "Babar Mahal", "Check what's hanging this week."],
  ["n8695713363", ["wonder"], "Thamel", "Small gallery, easy to fall into between coffees."],
  ["n14256553462", ["wonder"], "Bhaktapur", "Push it, pull it, ask why. Fun for grown-ups too."],
  // Pokhara
  ["w1156893063", ["adrenaline"], "Mandredhunga", "Run, jump, float over Phewa Lake.", "Paragliding takeoff, Mandredhunga"],
  ["w1573507013", ["adrenaline"], "Toripani", "Another launch hill. Watch first, then be brave.", "Paragliding takeoff, Toripani"],
  ["n10758437454", ["adrenaline"], "Phewa Lake west", "Not flying today? Cheer the gliders in as they land.", "Paragliding landing zone"],
  ["n4499970892", ["adrenaline"], "Lakeside"],
  ["w1454866352", ["adrenaline"], "Phewa north shore", "Helmets on. Friendships tested.", "Go-Kart Pokhara"],
  ["w905839263", ["adrenaline"], "Pokhara city", "A skatepark under the Annapurnas. Hard to beat."],
  ["n1681282758", ["adrenaline"], "Khahare", "Real rock, real climbing."],
  ["w544475497", ["adrenaline"], "Ratopahiro", "Climb a wall at the Mountain Museum. On theme."],
  ["n568497246", ["splash"], "Phewa Lake", "Grab a paddle and drift. The most Pokhara thing you can do.", "Boats on Phewa Lake"],
  ["w570024311", ["splash"], "Kundahar", "Slides, pools and a proper splash day.", "Big Splash Waterpark"],
  ["w399598419", ["splash"], "Pokhara city"],
  ["w438981610", ["splash"], "Pokhara north", "A pool called Penguin. Sold."],
  ["w922509026", ["games"], "Khahare", "Not that Disneyland. This one's by the lake."],
  ["w423371882", ["games"], "Pokhara city", "Rides, noise and snacks, nine till six."],
  ["n5158248653", ["games"], "Pokhara city", null, "P and B Game House"],
  ["n10928955710", ["games"], "Pokhara north", "Pool cues and game nights.", "SBG Game House"],
  ["w435773057", ["games"], "Majheripatan", "Golf with mountains watching."],
  ["w1272055909", ["screen"], "Khahare", "Films outdoors, six till eleven. Bring a layer and someone to share popcorn with."],
  ["n5124042653", ["screen"], "Pokhara city"],
  ["n3700730527", ["screen"], "Pokhara city", "Eight whole D's."],
  ["w564752772", ["wonder"], "Batulechaur", "Lie back and look at stars in the daytime.", "Pokhara Planetarium & Science Centre"],
  ["w419608190", ["wonder"], "Ratopahiro", "Everything about the peaks you've been staring at."],
  ["w564059950", ["wonder"], "Pokhara north", "Gurkha stories, told properly."],
  ["w120747249", ["wonder"], "Pokhara city", "Wings in every colour."],
  ["n4213348389", ["wonder"], "Chhorepatan", "The river drops straight into the ground. Loud in monsoon.", "Devi's Falls"],
  ["w454210722", ["wonder"], "Batulechaur", "Duck your head and go underground."],
  ["w568646426", ["wonder"], "Batulechaur", "Yes, there are bats. That's the whole idea."],
  ["w239888846", ["wonder"], "Pokhara north", "A deep, narrow gorge hiding inside the city.", "Seti River Gorge"],
];

const TYPE = { n: "node", w: "way", r: "relation" };

function tidyHours(value) {
  if (!value || value === "24/7") return value ?? null;
  // An opening time after its closing time is almost always a typo in the map.
  if (/05:00-12:10/.test(value)) return null;
  return value;
}

function tidyUrl(value) {
  if (!value || !/\./.test(value) || /@|\s/.test(value)) return null;
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

async function fetchObjects(refs) {
  const query = `[out:json][timeout:120];(${refs.map((ref) => `${TYPE[ref[0]]}(${ref.slice(1)});`).join("")});out center tags;`;
  let response;
  // The public server turns requests away when it is busy, so wait and ask again.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
    response = await fetch(OVERPASS, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "nearby-place-builder" },
      body: new URLSearchParams({ data: query }),
    });
    if (response.ok) break;
  }
  if (!response.ok) throw new Error(`Overpass answered ${response.status}`);
  const data = await response.json();
  return {
    base: data.osm3s.timestamp_osm_base,
    byRef: new Map(data.elements.map((row) => [`${row.type[0]}${row.id}`, row])),
  };
}

const { base, byRef } = await fetchObjects([...HANGOUT, ...PLAY].map((row) => row[0]));

function build(rows) {
  return rows.flatMap(([ref, kinds, area, line, rename]) => {
    const object = byRef.get(ref);
    if (!object) {
      console.warn(`skipped ${ref}: no longer on the map`);
      return [];
    }
    const tags = object.tags ?? {};
    const lat = object.lat ?? object.center.lat;
    const lng = object.lon ?? object.center.lon;
    return [
      {
        id: ref,
        name: rename ?? tags["name:en"] ?? tags.name,
        kinds,
        city: lat > 28 ? "pokhara" : "kathmandu",
        area,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        hours: tidyHours(tags.opening_hours),
        website: tidyUrl(tags.website ?? tags["contact:website"]),
        phone: tags.phone ?? tags["contact:phone"] ?? null,
        line: line ?? null,
      },
    ];
  });
}

for (const [file, rows] of [
  ["places-hangout.json", HANGOUT],
  ["places-play.json", PLAY],
]) {
  const places = build(rows);
  writeFileSync(out(file), `${JSON.stringify({ source: "OpenStreetMap contributors, ODbL", osm_base: base, places }, null, 1)}\n`);
  console.log(`${file}: ${places.length} places`);
}
