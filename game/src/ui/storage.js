// Remembers a few choices between visits. Storage can be blocked by the browser, then the game simply forgets.
export const recall = (key, fallback = null) => { try { return JSON.parse(localStorage.getItem(`clinic.${key}`)) ?? fallback; } catch { return fallback; } };
export const remember = (key, value) => { try { localStorage.setItem(`clinic.${key}`, JSON.stringify(value)); } catch { /* forget */ } };
