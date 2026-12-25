// Everything on the tray. Prices are in dong, the same number in both languages.
// charge: 'once' bought one time per case, 'visit' paid once per day it is used, 'each' paid every time.
// onset: days before a daily product starts to work. harsh: adds up when several are piled on in one day.
const topical = { modes: ['once', 'daily'], charge: 'once', allergens: [] };
const oral = { ...topical };
const tool = { modes: ['once'], charge: 'visit', allergens: [] };

export const products = [
  { id: 'finger', group: 'instrument', ...tool, price: 0 },
  { id: 'extractor', group: 'instrument', ...tool, price: 120000 },
  { id: 'needle', group: 'instrument', ...tool, price: 60000 },
  { id: 'suction', group: 'instrument', ...tool, price: 80000 },
  { id: 'warmTowel', group: 'instrument', ...tool, price: 10000 },
  { id: 'coolTowel', group: 'instrument', ...tool, price: 10000 },
  { id: 'antiseptic', group: 'instrument', ...tool, price: 20000 },

  { id: 'cleanser', group: 'topical', ...topical, price: 150000 },
  { id: 'moisturizer', group: 'topical', ...topical, price: 220000 },
  { id: 'sunscreen', group: 'topical', ...topical, price: 280000 },
  { id: 'bha', group: 'topical', ...topical, price: 260000, onset: 3, harsh: true },
  { id: 'bpo', group: 'topical', ...topical, price: 180000, onset: 3, harsh: true },
  { id: 'retinoid', group: 'topical', ...topical, price: 230000, onset: 5, harsh: true },
  { id: 'azelaic', group: 'topical', ...topical, price: 320000, onset: 5, harsh: true },
  { id: 'antibioticCream', group: 'topical', ...topical, price: 90000, onset: 2, allergens: ['neomycin'] },
  { id: 'antifungal', group: 'topical', ...topical, price: 110000, onset: 3 },
  { id: 'antiviralCream', group: 'topical', ...topical, price: 130000, onset: 2 },
  { id: 'steroidCream', group: 'topical', ...topical, price: 60000 },
  { id: 'mixedCream', group: 'topical', ...topical, price: 150000, allergens: ['fragrance'] },

  { id: 'antibioticOral', group: 'oral', ...oral, price: 140000, onset: 2, allergens: ['penicillin'] },
  { id: 'antifungalOral', group: 'oral', ...oral, price: 260000, onset: 3 },
  { id: 'antiviralOral', group: 'oral', ...oral, price: 300000, onset: 2 },
  { id: 'isotretinoin', group: 'oral', ...oral, price: 900000, onset: 7 },
  { id: 'antihistamine', group: 'oral', ...oral, price: 80000 },

  { id: 'steroidInjection', group: 'procedure', ...tool, charge: 'each', price: 250000 },
  { id: 'filler', group: 'procedure', ...tool, charge: 'each', price: 3500000 },
  { id: 'peelLight', group: 'procedure', ...tool, price: 600000 },
  { id: 'peelDeep', group: 'procedure', ...tool, price: 2500000 },
  { id: 'laser', group: 'procedure', ...tool, price: 1800000 },
  { id: 'led', group: 'procedure', ...tool, price: 300000 },

  { id: 'referHospital', group: 'refer', ...tool, price: 800000 },
];
