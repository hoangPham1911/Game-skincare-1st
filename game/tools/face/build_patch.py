"""Turns the Google GNM head (Apache 2.0) into the skin patches used in game: public/face/<patient>.bin
Run: python -I tools/face/build_patch.py <patient> [seed] [amount]     seed picks a fictional face, amount 0 = average face
The skin is flattened with an as-rigid-as-possible map so that UV distance stays close to distance along the skin."""
import json, os, sys
import numpy as np
from scipy import sparse as sp
from scipy.sparse.linalg import splu

HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.join(HERE, '..', '..')
# The patients. Seeds were picked by measuring 900 invented faces: width of the nose wings, how far the tip stands out, length of the bridge.
FACES = {'minh': (479, 0.7), 'thao': (288, 0.7), 'khoa': (287, 0.7)}
NAME = sys.argv[1]; SEED, AMOUNT = (int(sys.argv[2]), float(sys.argv[3])) if len(sys.argv) > 3 else FACES[NAME]
SIZE, TIP_V, SIDE = 10.0, 0.44, 257          # patch width in cm, where the nose tip sits in v, points along each side of the mesh
TIP = np.array([0, -0.25, 2.85])             # where the nose tip sits in the world: the middle of the drape's opening is at x = y = 0

z = np.load(os.path.join(GAME, '..', 'tai-nguyen', 'gnm-head-v4', 'gnm_head.npz'), allow_pickle=False)
names = [str(s) for s in z['vertex_group_names']]; group = lambda n: z['vertex_groups'][names.index(n)] > 0.5
idn = [str(s) for s in z['identity_names']]; coef = np.random.default_rng(SEED).normal(size=len(idn)) * AMOUNT
V = z['template_vertex_positions'].astype(float) + np.tensordot(coef, z['vertex_identity_basis'], 1); Q = z['quads']
ext, skin = group('skin_exterior'), group('skin'); mid = np.where(ext & (np.abs(z['template_vertex_positions'][:, 0]) < 0.004))[0]
P = (V - V[mid[V[mid, 2].argmax()]]) * 100   # centimetres, nose tip at the origin

box = ext & (np.abs(P[:, 0]) < 7.2) & (P[:, 1] > -6.2) & (P[:, 1] < 7) & (P[:, 2] > -8.5)
inner = skin & ~ext & (np.linalg.norm(P - [0, -0.9, -1.6], axis=1) < 3) & ~group('mouth_sock') & ~group('eye_sockets')
F = Q[(box | inner)[Q].all(1)]
def components(F, n):
    g = sp.coo_matrix((np.ones(F.size), (F.ravel(), np.roll(F, -1, 1).ravel())), (n, n)); return sp.csgraph.connected_components(g, False)[1]
import scipy.sparse.csgraph
lab = components(F, len(P)); F = F[lab[F[:, 0]] == np.bincount(lab[F[:, 0]]).argmax()]
used = np.unique(F); remap = np.full(len(P), -1); remap[used] = np.arange(len(used)); F = remap[F]; P = P[used]; inner = inner[used]; nose = group('nose_region')[used]
print(f'{len(P)} vertices, {len(F)} quads, {inner.sum()} inside the nostrils')

def subdivide(X, F):
    """Catmull-Clark on any vertex data (position, uv, masks)."""
    n = len(X); fp = X[F].mean(1); e = np.sort(np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2), 1)
    uq, inv, cnt = np.unique(e, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); fi = np.repeat(np.arange(len(F)), 4)
    m = X[uq].mean(1); s = np.zeros_like(m); np.add.at(s, inv, fp[fi]); ep = np.where((cnt == 2)[:, None], (X[uq].sum(1) + s) / 4, m)
    val = np.bincount(F.ravel(), minlength=n).astype(float); fs = np.zeros_like(X); np.add.at(fs, F.ravel(), np.repeat(fp, 4, 0))
    es = np.zeros_like(X); np.add.at(es, uq.ravel(), np.repeat(m, 2, 0)); ev = np.bincount(uq.ravel(), minlength=n).astype(float); v = val[:, None]
    vp = (fs / v + 2 * es / ev[:, None] + (v - 3) * X) / v; b = uq[cnt == 1]; bd = np.unique(b); bs = np.zeros_like(X); np.add.at(bs, b.ravel(), np.repeat(m[cnt == 1], 2, 0))
    vp[bd] = bs[bd] / 4 + X[bd] / 2; E = n + inv.reshape(-1, 4); f = n + len(uq) + np.arange(len(F))
    return np.vstack([vp, ep, fp]), np.concatenate([np.stack([F[:, i], E[:, i], f, E[:, i - 1]], 1) for i in range(4)])
tris = lambda F: np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])

X, F = subdivide(np.column_stack([P, inner.astype(float), nose.astype(float)]), F); P, inner, nose = X[:, :3], X[:, 3], X[:, 4]
T = tris(F); hidden = inner[T].mean(1) > 0.5; TE = T[~hidden]; n0 = len(P)
# Plug each nostril with a fan of helper triangles, so flattening cannot pull the rim shut over itself.
def border(T):
    d = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); s = set(map(tuple, d.tolist())); return np.array([x for x in d.tolist() if (x[1], x[0]) not in s])
be = border(TE); lab = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(be)), be.T), (n0, n0)), False)[1]; lining = np.isin(np.arange(n0), T[hidden])
for l in np.unique(lab[be[:, 0]]):
    ring = be[lab[be[:, 0]] == l]
    if lining[ring].mean() > 0.9: P = np.vstack([P, P[ring[:, 0]].mean(0)]); TE = np.vstack([TE, np.column_stack([ring[:, 1], ring[:, 0], np.full(len(ring), len(P) - 1)])]); print(f'plugged an opening with a rim of {len(ring)} edges')
n = len(P)

def cot(T):
    r = []
    for k in range(3):
        i, j, o = T[:, (k + 1) % 3], T[:, (k + 2) % 3], T[:, k]; a, b = P[i] - P[o], P[j] - P[o]
        r.append((i, j, np.clip((a * b).sum(1) / (np.linalg.norm(np.cross(a, b), axis=1) + 1e-12), 0.02, 20) / 2))
    return r
def laplacian(T):
    A = sum(sp.coo_matrix((np.r_[w, w], (np.r_[i, j], np.r_[j, i])), (n, n)) for i, j, w in cot(T)).tocsr(); return sp.diags(np.asarray(A.sum(1)).ravel()) - A
def solve_fixed(L, fixed, val, free):
    out = np.zeros((n, 2)); out[fixed] = val; lu = splu(L[free][:, free].tocsc()); out[free] = lu.solve(-(L[free][:, fixed] @ val)); return out

# Start from a flat view with the outer border unrolled sideways, then relax towards true lengths.
ev, tv = np.unique(TE), None
e = np.sort(np.stack([TE, np.roll(TE, -1, 1)], -1).reshape(-1, 2), 1); uq, c = np.unique(e, axis=0, return_counts=True); bl = uq[c == 1]
lab = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(bl)), bl.T), (n, n)), False)[1]; outer = np.unique(bl[lab[bl[:, 0]] == np.bincount(lab[bl[:, 0]]).argmax()])
ang = np.arctan2(P[:, 0], P[:, 2] + 9.5); flat = np.column_stack([ang * 7.5, P[:, 1]])
L = laplacian(TE); free = np.setdiff1d(ev, outer); uv = solve_fixed(L, outer, flat[outer], free)
e1 = P[TE[:, 1]] - P[TE[:, 0]]; e2 = P[TE[:, 2]] - P[TE[:, 0]]; l1 = np.linalg.norm(e1, axis=1); ax = e1 / l1[:, None]; x2 = (e2 * ax).sum(1); y2 = np.linalg.norm(e2 - ax * x2[:, None], axis=1)
loc = np.zeros((len(TE), 3, 2)); loc[:, 1, 0] = l1; loc[:, 2, 0] = x2; loc[:, 2, 1] = y2; W = cot(TE)
pin = ev[np.linalg.norm(P[ev], axis=1).argmin()]; rest = np.setdiff1d(ev, [pin]); lu = splu(L[rest][:, rest].tocsc()); Dm = np.linalg.inv(np.stack([loc[:, 1], loc[:, 2]], -1))
def jac(uv): return np.stack([uv[TE[:, 1]] - uv[TE[:, 0]], uv[TE[:, 2]] - uv[TE[:, 0]]], -1) @ Dm
for it in range(400):
    U, S, Vt = np.linalg.svd(jac(uv)); d = np.sign(np.linalg.det(U @ Vt)); U[:, :, 1] *= d[:, None]; R = U @ Vt; b = np.zeros((n, 2))
    for k, (i, j, w) in enumerate(W):
        h = np.einsum('tab,tb->ta', R, loc[:, (k + 1) % 3] - loc[:, (k + 2) % 3]) * w[:, None]; np.add.at(b, i, h); np.add.at(b, j, -h)
    nxt = np.zeros((n, 2)); nxt[rest] = lu.solve(b[rest]); step = np.abs(nxt - (uv - uv[pin])).max(); uv = nxt
    if step < 1e-4: break
up = uv[ev][(np.abs(P[ev, 0]) < 0.15) & (P[ev, 1] > 0.5) & (P[ev, 1] < 3.5)].mean(0); a = np.arctan2(up[0], up[1]); uv = uv @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
TS = T[hidden]; iv = np.setdiff1d(np.unique(T), ev); uv = np.where(np.isin(np.arange(n), iv)[:, None], 0, uv)      # the lining of the nostrils goes inside the holes they leave
rim = np.intersect1d(np.unique(TS), ev); e = np.sort(np.stack([TS, np.roll(TS, -1, 1)], -1).reshape(-1, 2), 1); e = np.unique(e, axis=0)
G = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); uv[iv] = solve_fixed((sp.diags(np.asarray(G.sum(1)).ravel()) - G).tocsr(), rim, uv[rim], iv)[iv]
S = np.linalg.svd(jac(uv), compute_uv=False); cen = P[TE].mean(1); seen = (cen[:, 0] / 4) ** 2 + ((cen[:, 1] - 0.2) / 2.9) ** 2 < 1; flips = (np.linalg.det(jac(uv)) < 0)
stretch = np.maximum(S[:, 0], 1 / S[:, 1])[seen]; print(f'relaxed in {it + 1} steps, stretch in the opening: median {np.median(stretch):.2f}, 95% {np.percentile(stretch, 95):.2f}, worst {stretch.max():.2f}, flipped triangles {flips[seen].sum()} in the opening, {flips.sum()} in total')

uv = uv[:n0] / SIZE + [0.5, TIP_V]; X, F = subdivide(np.column_stack([P[:n0], uv, inner, nose]), F); P, uv, inner, nose = X[:, :3], X[:, 3:5], X[:, 5], X[:, 6]
keep = ((uv[F] > -0.02) & (uv[F] < 1.02)).all((1, 2)); F = F[keep]; used = np.unique(F); r = np.full(len(P), -1); r[used] = np.arange(len(used)); F = r[F]; P, uv, inner, nose = P[used], uv[used], inner[used], nose[used]
T = tris(F); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], fn) for k in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True)
duv = np.stack([uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]], -1); det = np.linalg.det(duv); det[np.abs(det) < 1e-14] = 1e-14
tu = ((P[T[:, 1]] - P[T[:, 0]]) * duv[:, 1, 1, None] - (P[T[:, 2]] - P[T[:, 0]]) * duv[:, 1, 0, None]) / det[:, None]; tu /= np.linalg.norm(tu, axis=1, keepdims=True) + 1e-12
A = np.zeros_like(P); [np.add.at(A, T[:, k], tu * np.linalg.norm(fn, axis=1)[:, None]) for k in range(3)]; A -= N * (A * N).sum(1, keepdims=True); A /= np.linalg.norm(A, axis=1, keepdims=True) + 1e-12

# Open sky per vertex, from depth maps in many directions. Keeps the nostrils and creases dark without a runtime cost.
occ, wsum = np.zeros(len(P)), np.zeros(len(P)); K = 160; gi = np.arange(K) + 0.5; ph = np.arccos(1 - gi / K); th = np.pi * (1 + 5 ** 0.5) * gi
for d in np.column_stack([np.sin(ph) * np.cos(th), np.sin(ph) * np.sin(th), np.cos(ph)]):
    a = np.cross(d, [0, 1, 0.01]); a /= np.linalg.norm(a); b = np.cross(d, a); q = np.column_stack([P @ a, P @ b]); dep = P @ d; res = 0.09
    ij = np.floor((q - q.min(0)) / res).astype(int); W_ = ij[:, 0].max() + 1; key = ij[:, 0] + ij[:, 1] * W_; top = np.full(key.max() + 1, -1e9); np.maximum.at(top, key, dep)
    w = np.maximum((N @ d), 0); occ += w * (dep > top[key] - 0.16); wsum += w
occ = np.where(wsum > 0, occ / np.maximum(wsum, 1e-6), 0) * np.clip(wsum / np.percentile(wsum, 60), 0, 1) ** 0.5
adj = sp.coo_matrix((np.ones(F.size * 2), (np.r_[F.ravel(), np.roll(F, -1, 1).ravel()], np.r_[np.roll(F, -1, 1).ravel(), F.ravel()])), (len(P),) * 2).tocsr(); adj.data[:] = 1; deg = np.asarray(adj.sum(1)).ravel()
for _ in range(4): occ = 0.5 * occ + 0.5 * (adj @ occ) / deg

# The surface as a regular sheet of points, closer together around the nose where the skin bends most.
def axis(centre, spread, amount):
    s = np.arange(SIDE) / (SIDE - 1); f = lambda x: x - amount * spread * (np.tanh((x - centre) / spread) - np.tanh(-centre / spread)); return f(s) / f(1.0)
us, vs = axis(0.5, 0.24, 0.42), axis(0.42, 0.2, 0.4)
sheet = np.full((SIDE, SIDE, 8), np.nan); D = np.column_stack([P, N, occ, nose])
for tri in T[np.argsort(-inner[T].mean(1), kind='stable')]:   # outer skin is written last, so it wins at the rim
    p = uv[tri]; i0, i1 = np.searchsorted(us, p[:, 0].min() - 1e-7), np.searchsorted(us, p[:, 0].max() + 1e-7); j0, j1 = np.searchsorted(vs, p[:, 1].min() - 1e-7), np.searchsorted(vs, p[:, 1].max() + 1e-7)
    if i1 <= i0 or j1 <= j0: continue
    xs, ys = np.meshgrid(np.arange(i0, i1), np.arange(j0, j1)); m = np.array([p[1] - p[0], p[2] - p[0]]).T; dt = m[0, 0] * m[1, 1] - m[0, 1] * m[1, 0]
    if abs(dt) < 1e-14: continue
    dx, dy = us[xs] - p[0, 0], vs[ys] - p[0, 1]; s = (dx * m[1, 1] - dy * m[0, 1]) / dt; t = (dy * m[0, 0] - dx * m[1, 0]) / dt; ok = (s > -1e-4) & (t > -1e-4) & (s + t < 1.0002)
    if ok.any(): sheet[ys[ok], xs[ok]] = D[tri[0]] + s[ok][:, None] * (D[tri[1]] - D[tri[0]]) + t[ok][:, None] * (D[tri[2]] - D[tri[0]])
from scipy.ndimage import distance_transform_edt
hole = np.isnan(sheet[..., 0]); idx = distance_transform_edt(hole, return_distances=False, return_indices=True); sheet = sheet[idx[0], idx[1]]
pos, nor, sky, reg = sheet[..., :3] + TIP, sheet[..., 3:6], sheet[..., 6], sheet[..., 7] > 0.5; nor = nor / np.linalg.norm(nor, axis=-1, keepdims=True)

nearest = lambda x, y: uv[np.argmin(((P[:, :2] - [x, y]) ** 2).sum(1) - (N[:, 2] > 0.2) * 1e-3 + (inner > 0.4) * 9)].round(4).tolist()
ns = np.where((nose > 0.5) & (inner < 0.4) & (np.abs(P[:, 1] + 0.45) < 0.5) & (P[:, 2] > -1.75) & (P[:, 2] < -1.0))[0]; wing = lambda s: uv[ns[(P[ns, 0] * s).argmax()]].round(4).tolist()
marks = {'tip': nearest(0, 0), 'wingL': wing(-1), 'wingR': wing(1), 'bridge': nearest(0, 2.6)}
lo, hi = pos.min((0, 1)), pos.max((0, 1)); pack = lambda a, k: np.rint(a * k)
parts = {'us': us.astype('<f4'), 'vs': vs.astype('<f4'), 'position': pack((pos - lo) / (hi - lo), 65535).astype('<u2'), 'normal': pack(nor, 32767).astype('<i2'), 'sky': pack(np.clip(sky, 0, 1), 255).astype('<u1'), 'nose': reg.astype('<u1')}
head = {'sizeCm': SIZE, 'side': SIDE, 'seed': SEED, 'amount': AMOUNT, 'lo': lo.tolist(), 'hi': hi.tolist(), 'landmarks': marks, 'arrays': {}}
off, blob = 0, []
for k, a in parts.items():
    b = a.tobytes(); b += b'\0' * (-len(b) % 4); head['arrays'][k] = {'offset': off, 'length': int(a.size), 'type': a.dtype.str[1:]}; blob.append(b); off += len(b)
h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4); out = os.path.join(GAME, 'public', 'face', NAME + '.bin'); open(out, 'wb').write(len(h).to_bytes(4, 'little') + h + b''.join(blob))
print(f"{NAME}: {os.path.getsize(out) / 1e6:.2f} MB, {100 * hole.mean():.1f}% of the sheet had to be continued past the skin, sky {np.percentile(sky, [1, 5, 50]).round(2)}, landmarks {marks}")
