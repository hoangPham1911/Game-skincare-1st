// The 15 diseases of the plan, in order of difficulty. Names are in src/i18n/*/sim.json.
export const conditions = [
  'blackheads', 'inflammatoryAcne', 'sebaceousFilaments', 'closedComedones', 'seborrhoeicDermatitis',
  'impetigo', 'coldSore', 'nodularAcne', 'rosacea', 'fungalFolliculitis',
  'perioralDermatitis', 'steroidTinea', 'steroidDamage', 'erysipelas', 'basalCellCarcinoma',
].map((id) => ({ id }));
