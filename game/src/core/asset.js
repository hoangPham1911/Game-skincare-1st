// Where a file from public/ is found. The single-page edition (tools/web.mjs) carries them all inside the page itself.
export const asset = (path) => globalThis.__files?.[path] ?? `${import.meta.env.BASE_URL}${path}`;
