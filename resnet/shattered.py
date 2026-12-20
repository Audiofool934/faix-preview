"""How a network's input gradient changes along a line, at initialization.

After Balduzzi et al., "The Shattered Gradients Problem" (arXiv 1702.08591).
The input is one number x in [-2, 2], the output one number. Layers are 200
wide with He initialization and batch normalization over the 256 points (its
statistics are held fixed in the derivative). Residual nets add x every two layers.

Run:  uv run --no-project --python 3.12 --with numpy==2.* python shattered.py > shattered.json
"""
import json
import sys

import numpy as np

WIDTH, POINTS, NETS = 200, 256, 40
DEPTHS = (2, 8, 20, 32, 56)


def gradient(depth, residual, rng):
    x = np.linspace(-2, 2, POINTS)[:, None]
    dx = np.ones_like(x)                      # forward-mode derivative with respect to the input
    skip = None
    for l in range(depth - 1):
        if l % 2 == 1:
            skip = (x, dx)
        W = rng.normal(0, np.sqrt(2 / x.shape[1]), (x.shape[1], WIDTH))
        b = rng.normal(0, 1, WIDTH) if l == 0 else 0   # breakpoints spread over the line
        z, dz = x @ W + b, dx @ W
        sd = z.std(0) + 1e-5
        z, dz = (z - z.mean(0)) / sd, dz / sd
        if residual and l and l % 2 == 0:
            z, dz = z + skip[0], dz + skip[1]
        x, dx = np.maximum(z, 0), dz * (z > 0)
    return (dx @ rng.normal(0, 1, (WIDTH, 1)))[:, 0]


def correlation(g, lag):
    g = g - g.mean()
    return (g[:-lag] * g[lag:]).mean() / (g ** 2).mean()


if __name__ == "__main__":
    out = []
    for residual in (False, True):
        for d in DEPTHS:
            gs = [gradient(d, residual, np.random.default_rng(1702 + s)) for s in range(NETS)]
            g = gs[0] / np.abs(gs[0]).max()
            c = float(np.mean([correlation(v, 1) for v in gs]))
            out.append({"depth": d, "residual": residual, "corr": round(c, 3), "g": g.round(3).tolist()})
            print("residual" if residual else "plain", d, round(c, 3), file=sys.stderr)
    json.dump({"points": POINTS, "nets": NETS, "lag": 1, "runs": out}, sys.stdout)
