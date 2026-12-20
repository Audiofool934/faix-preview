"""Small-scale check of the degradation problem in "Deep Residual Learning".

Fully connected nets on the 8x8 digits of scikit-learn (1,797 images). Blocks,
initialization and optimizer follow the paper: two layers a block, batch
normalization before each ReLU, He initialization, SGD with momentum 0.9 and
weight decay 1e-4. A plain net is the same net without "+ x", so both have the
same parameters. Reported: error on the training images, in percent.

Run:  uv run --no-project --python 3.12 --with numpy==2.* --with scikit-learn python degradation.py > degradation.json
"""
import json
import sys

import numpy as np
from sklearn.datasets import load_digits

WIDTH, BATCH, EPOCHS, LR = 32, 128, 60, 0.1
DEPTHS, SEEDS = (8, 20, 32, 56), 5


def init(depth, rng):
    sizes = [(64, WIDTH)] + [(WIDTH, WIDTH)] * (depth - 2)
    P = [rng.normal(0, np.sqrt(2 / a), (a, b)) for a, b in sizes]            # He initialization
    P += [np.ones(WIDTH) for _ in sizes] + [np.zeros(WIDTH) for _ in sizes]  # BN scale, shift
    return P + [rng.normal(0, np.sqrt(1 / WIDTH), (WIDTH, 10)), np.zeros(10)]


def forward(P, x, residual):
    n = (len(P) - 2) // 3
    caches, skip = [], None
    for l in range(n):
        if l % 2 == 1:
            skip = x                                    # a block is layers 1-2, 3-4, ...
        z = x @ P[l]
        mu, sd = z.mean(0), np.sqrt(z.var(0) + 1e-5)
        zn = (z - mu) / sd
        a = zn * P[n + l] + P[2 * n + l]
        if residual and l and l % 2 == 0:
            a = a + skip
        caches.append((x, zn, sd, a > 0))
        x = np.maximum(a, 0)
    return x @ P[-2] + P[-1], x, caches


def backward(P, logits, last, caches, y, residual):
    n, m = len(caches), len(y)
    p = np.exp(logits - logits.max(1, keepdims=True))
    p /= p.sum(1, keepdims=True)
    loss = -np.log(p[np.arange(m), y] + 1e-12).mean()
    p[np.arange(m), y] -= 1
    p /= m
    G = [None] * len(P)
    G[-2], G[-1] = last.T @ p, p.sum(0)
    g, skip = p @ P[-2].T, None
    for l in range(n - 1, -1, -1):
        x, zn, sd, on = caches[l]
        g = g * on
        if residual and l and l % 2 == 0:
            skip = g                                    # the gradient the shortcut carries back
        G[n + l], G[2 * n + l] = (g * zn).sum(0), g.sum(0)
        g = g * P[n + l]
        g = (g - g.mean(0) - zn * (g * zn).mean(0)) / sd
        G[l] = x.T @ g
        g = g @ P[l].T
        if residual and l % 2 == 1:
            g = g + skip
    return loss, G


def train(depth, residual, seed, X, Y):
    rng = np.random.default_rng(seed)
    P = init(depth, rng)
    M = [np.zeros_like(p) for p in P]
    curve = []
    for epoch in range(EPOCHS):
        lr = LR * (0.1 if epoch >= EPOCHS * 0.5 else 1) * (0.1 if epoch >= EPOCHS * 0.75 else 1)
        order = rng.permutation(len(X))
        for i in range(0, len(X) - BATCH + 1, BATCH):
            b = order[i:i + BATCH]
            logits, last, caches = forward(P, X[b], residual)
            _, G = backward(P, logits, last, caches, Y[b], residual)
            for p, g, m in zip(P, G, M):
                m *= 0.9
                m += g + (1e-4 * p if p.ndim == 2 else 0)
                p -= lr * m
        curve.append(float((forward(P, X, residual)[0].argmax(1) != Y).mean() * 100))
    return curve


def check():
    """Backpropagation against central differences, in float64."""
    rng = np.random.default_rng(0)
    x, y = rng.normal(size=(16, 64)), rng.integers(0, 10, 16)
    worst = 0
    for residual in (False, True):
        P = init(8, rng)
        _, G = backward(P, *forward(P, x, residual), y, residual)
        for k in range(len(P)):
            i = tuple(rng.integers(0, s) for s in P[k].shape)
            old, out = P[k][i], []
            for e in (1e-6, -1e-6):
                P[k][i] = old + e
                out.append(backward(P, *forward(P, x, residual), y, residual)[0])
            P[k][i] = old
            worst = max(worst, abs((out[0] - out[1]) / 2e-6 - G[k][i]))
    return worst


if __name__ == "__main__":
    print("gradient check, worst difference:", check(), file=sys.stderr)
    X, Y = load_digits(return_X_y=True)
    X = (X - X.mean(0)) / 8
    runs = []
    for residual in (False, True):
        for d in DEPTHS:
            c = np.array([train(d, residual, s, X, Y) for s in range(SEEDS)])
            runs.append({"depth": d, "residual": residual, "curve": c.mean(0).round(3).tolist(),
                         "final": c[:, -1].round(3).tolist()})
            print("residual" if residual else "plain", d, c[:, -1].round(2), file=sys.stderr)
    json.dump({"width": WIDTH, "epochs": EPOCHS, "seeds": SEEDS, "runs": runs}, sys.stdout)
