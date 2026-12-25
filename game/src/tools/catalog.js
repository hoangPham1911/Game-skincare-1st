// What the hand does with each item the player can pick. Items that never touch the skin (tablets, referral) are not listed.
export const INSTRUMENT_KEYS = ['finger', 'extractor', 'needle', 'suction', 'warmTowel', 'antiseptic', 'coolTowel'];

const kinds = {
  squeeze: ['finger', 'extractor', 'needle', 'suction'],
  towel: ['warmTowel', 'coolTowel'],
  swab: ['antiseptic'],
  cream: ['cleanser', 'moisturizer', 'sunscreen', 'bha', 'bpo', 'retinoid', 'azelaic', 'antibioticCream', 'antifungal', 'antiviralCream', 'steroidCream', 'mixedCream'],
  inject: ['steroidInjection', 'filler'],
  peel: ['peelLight', 'peelDeep'],
  laser: ['laser'],
  led: ['led'],
};
const kindById = new Map(Object.entries(kinds).flatMap(([kind, ids]) => ids.map((id) => [id, kind])));
export const kindOf = (id) => kindById.get(id) ?? null;

// Look of each film on the skin: colour (sRGB), thickness laid down 0..1, how much light it stops, gloss.
const cream = { color: 0xf7f3ea, load: 0.85, cover: 5.5, rough: 0.36 };
export const FILMS = {
  ...Object.fromEntries(kinds.cream.map((id) => [id, cream])),
  cleanser: { color: 0xf4f8fa, load: 0.7, cover: 2.6, rough: 0.2 },
  moisturizer: { color: 0xfbfaf6, load: 0.8, cover: 4.2, rough: 0.28 },
  sunscreen: { color: 0xf8f1e2, load: 0.75, cover: 6.5, rough: 0.42 },
  bha: { color: 0xeff3ee, load: 0.45, cover: 0.9, rough: 0.12 },
  bpo: { color: 0xfcfcfb, load: 0.8, cover: 6.5, rough: 0.5 },
  retinoid: { color: 0xf6edcf, load: 0.6, cover: 3.6, rough: 0.34 },
  azelaic: { color: 0xf9f8f4, load: 0.85, cover: 6, rough: 0.45 },
  antibioticCream: { color: 0xf3ecd8, load: 0.65, cover: 2, rough: 0.16 },
  mixedCream: { color: 0xf1e6c4, load: 0.9, cover: 5, rough: 0.3 },
};
