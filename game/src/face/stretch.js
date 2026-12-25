// How far one step in UV reaches on the skin, sampled on an even n x n grid. 1 means true distance.
// Four numbers per sample: along +u, sideways shift of +v, along the skin's own up direction, share of open sky.
// With them a pore, a furrow or a slope keeps its real size and shape where the UV sheet is stretched.
export function stretchGrid(patch, n = 128) {
  const out = new Float32Array(n * n * 4), e = 0.004, cm = patch.sizeCm;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
    const u = (i + 0.5) / n, v = (j + 0.5) / n, f = patch.frameAt(u, v);
    const l = Math.max(0, u - e), r = Math.min(1, u + e), d = Math.max(0, v - e), t = Math.min(1, v + e);
    const du = patch.frameAt(r, v).position.sub(patch.frameAt(l, v).position).divideScalar((r - l) * cm), dv = patch.frameAt(u, t).position.sub(patch.frameAt(u, d).position).divideScalar((t - d) * cm);
    out[k] = du.dot(f.tangentU); out[k + 1] = dv.dot(f.tangentU); out[k + 2] = dv.dot(f.tangentV); out[k + 3] = patch.skyAt ? patch.skyAt(u, v) : 1;
  }
  return { n, data: out };
}
