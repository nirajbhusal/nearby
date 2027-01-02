export type Bucket = "eat" | "hangout" | "live" | "play";
export type CityId =
  | "kathmandu"
  | "pokhara"
  | "chitwan"
  | "nagarkot"
  | "dhulikhel"
  | "bandipur"
  | "lumbini"
  | "dharan"
  | "biratnagar"
  | "butwal"
  | "bhairahawa"
  | "ilam"
  | "mustang"
  | "janakpur"
  | "bardiya"
  | "everest"
  | "annapurna"
  | "gorkha"
  | "hetauda"
  | "tansen"
  | "dang"
  | "nepalgunj"
  | "birgunj"
  | "itahari"
  | "jhapa"
  | "surkhet"
  | "dhangadhi"
  | "dolakha"
  | "rara";
/** Destination picker value, including the nationwide view. */
export type ExplorerCity = CityId | "all";

/** One place, whichever bucket it sits in. */
export type Spot = {
  id: string;
  bucket: Bucket;
  name: string;
  /** Filter ids from the bucket, most telling first. */
  kinds: string[];
  city: CityId;
  area: string | null;
  lat: number;
  lng: number;
  /** The point marks the neighbourhood, not the door. */
  approx: boolean;
  hours: string | null;
  website: string | null;
  instagram: string | null;
  phone: string | null;
  /** One line of our own copy. */
  line: string | null;
  knownFor: string | null;
  perks: string[];
  price: string | null;
  priceAsOf: string | null;
};

export type NearSpot = Spot & { distanceKm: number };
