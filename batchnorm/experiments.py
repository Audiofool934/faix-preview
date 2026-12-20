"""Three small checks of batch normalization, on the 8x8 digits of scikit-learn.

Fully connected ReLU nets, 12 hidden layers of 64, He initialization, plain SGD
without momentum, batches of 128. Training set only: the question is optimization.

  rates      training error after 30 epochs against the learning rate
  shift      a unit's input over training, and the training loss, for four nets:
             no BN, BN, and BN followed by noise whose mean and scale change at
             every step (Algorithm "Noisy BatchNorm" of arXiv 1805.11604), with the
             constants of that paper and with twice the spread. "jump" is how far a
             unit's batch mean moves from one step to the next, in units of its own
             standard deviation: mean over steps, median over all hidden units
  landscape  the loss along the gradient, for steps of 1/2 to 4 times the learning
             rate, as in the same paper

Run:  uv run --no-project --python 3.12 --with numpy==2.* --with scikit-learn python experiments.py > experiments.json
"""
import json
import sys

import numpy as np
from sklearn.datasets import load_digits

WIDTH, HIDDEN, BATCH, EPS = 64, 12, 128, 1e-5


def init(rng, bn):
    sizes = [64] + [WIDTH] * HIDDEN
    net = {"W": [rng.normal(0, np.sqrt(2 / a), (a, b)) for a, b in zip(sizes, sizes[1:])],
           "b": [np.zeros(WIDTH) for _ in range(HIDDEN)],       # the shift beta when BN is on
           "V": rng.normal(0, np.sqrt(1 / WIDTH), (WIDTH, 10)), "c": np.zeros(10)}
    if bn:
        net["g"] = [np.ones(WIDTH) for _ in range(HIDDEN)]      # the scale gamma
    return net


def loss_and_grad(net, x, y, noise=None, grad=True):
    """Cross-entropy on a batch, its gradient, and each layer's input to the ReLU."""
    bn, cache, inputs = "g" in net, [], []
    for l in range(HIDDEN):
        z, zn, sd, k = x @ net["W"][l], None, None, 1.0
        if bn:
            sd = np.sqrt(z.var(0) + EPS)
            zn = (z - z.mean(0)) / sd
            z = zn * net["g"][l]
        a = z + net["b"][l]
        if noise is not None:
            k, m = noise[l]
            a = a * k + m
        inputs.append(a)
        cache.append((x, zn, sd, k, a > 0))
        x = np.maximum(a, 0)
    s = x @ net["V"] + net["c"]
    s = s - s.max(1, keepdims=True)
    logp = s - np.log(np.exp(s).sum(1, keepdims=True))
    n = len(y)
    loss = -logp[np.arange(n), y].mean()
    if not grad:
        return loss, None, inputs, s
    d = np.exp(logp)
    d[np.arange(n), y] -= 1
    d /= n
    G = {"V": x.T @ d, "c": d.sum(0), "W": [None] * HIDDEN, "b": [None] * HIDDEN, "g": [None] * HIDDEN}
    d = d @ net["V"].T
    for l in range(HIDDEN - 1, -1, -1):
        x, zn, sd, k, on = cache[l]
        d = d * on * k
        G["b"][l] = d.sum(0)
        if bn:
            G["g"][l] = (d * zn).sum(0)
            d = d * net["g"][l]
            d = (d - d.mean(0) - zn * (d * zn).mean(0)) / sd    # through the batch mean and variance
        G["W"][l] = x.T @ d
        d = d @ net["W"][l].T
    return loss, G, inputs, s


def step(net, G, lr):
    out = {"V": net["V"] - lr * G["V"], "c": net["c"] - lr * G["c"]}
    for k in ("W", "b", "g"):
        if k in net:
            out[k] = [p - lr * g for p, g in zip(net[k], G[k])]
    return out


def make_noise(rng, n, strength=1):
    out = []
    for _ in range(HIDDEN):
        mu, sg = strength * rng.uniform(-0.5, 0.5, WIDTH), 1 + strength * rng.uniform(0, 0.25, WIDTH)
        out.append((rng.normal(sg, 0.1, (n, WIDTH)), rng.uniform(mu - 0.1, mu + 0.1, (n, WIDTH))))
    return out


def batches(rng, n, epochs):
    for _ in range(epochs):
        order = rng.permutation(n)
        for i in range(0, n - BATCH + 1, BATCH):
            yield order[i:i + BATCH]


def rates(X, Y, seeds=5):
    grid = [round(float(v), 5) for v in np.logspace(-3, 1, 13)]
    out = []
    for bn in (False, True):
        for lr in grid:
            errs = []
            for s in range(seeds):
                rng = np.random.default_rng(s)
                net = init(rng, bn)
                for b in batches(rng, len(X), 30):
                    loss, G, _, _ = loss_and_grad(net, X[b], Y[b])
                    if not np.isfinite(loss):
                        break
                    net = step(net, G, lr)
                scores = loss_and_grad(net, X, Y, grad=False)[3]
                wrong = scores.argmax(1) != Y if np.isfinite(scores).all() else np.ones(len(Y)) * 0.9
                errs.append(float(wrong.mean() * 100))
            out.append({"bn": bn, "lr": lr, "err": round(float(np.mean(errs)), 2)})
            print("BN " if bn else "no ", lr, np.round(errs, 1), file=sys.stderr)
    return out


def shift(X, Y, lr, epochs=15, seeds=10, unit=7):
    out = []
    for kind, strength in (("none", 0), ("bn", 0), ("noisy", 1), ("noisy2", 2)):
        curves, jumps = [], []
        for s in range(seeds):
            rng = np.random.default_rng(s)
            net = init(rng, kind != "none")
            losses, band, means, sds = [], [], [], []
            for b in batches(rng, len(X), epochs):
                noise = make_noise(rng, BATCH, strength) if strength else None
                loss, G, inputs, _ = loss_and_grad(net, X[b], Y[b], noise)
                net = step(net, G, lr)
                losses.append(float(loss))
                means.append([a.mean(0) for a in inputs])
                sds.append([a.std(0) for a in inputs])
                band.append(np.percentile(inputs[-1][:, unit], [15, 50, 85]).round(3).tolist())
            curves.append(losses)
            move = np.abs(np.diff(means, axis=0)).mean(0) / (np.median(sds, 0) + 1e-6)
            jumps.append(float(np.median(move)))
            if s == 0:
                first = band
        bad = int((~np.isfinite(curves)).any(1).sum())
        mean = np.mean(curves, 0)
        out.append({"kind": kind, "loss": mean.round(4).tolist(), "jump": round(float(np.mean(jumps)), 3), "band": first})
        print(kind, "loss", mean[[0, 20, 60, -1]].round(3), "diverged:", bad, "jump:", np.round(np.mean(jumps), 3), file=sys.stderr)
    return out


def landscape(X, Y, lr, epochs=15):
    out = []
    for bn in (False, True):
        rng = np.random.default_rng(0)
        net = init(rng, bn)
        rows = []
        for b in batches(rng, len(X), epochs):
            loss, G, _, _ = loss_and_grad(net, X[b], Y[b])
            along = [loss_and_grad(step(net, G, lr * t), X[b], Y[b], grad=False)[0] for t in np.geomspace(0.5, 4, 8)]
            rows.append([round(float(v), 4) for v in (min(along), max(along))])
            net = step(net, G, lr)
        out.append({"bn": bn, "range": rows})
        width = np.array(rows)
        print("BN" if bn else "no", "mean spread", (width[:, 1] - width[:, 0]).mean().round(3), file=sys.stderr)
    return out


def check():
    rng, worst = np.random.default_rng(0), 0
    x, y = rng.normal(size=(16, 64)), rng.integers(0, 10, 16)
    for bn in (False, True):
        net, noise = init(rng, bn), make_noise(rng, 16)
        G = loss_and_grad(net, x, y, noise)[1]
        for k in net:
            for p, g in (zip(net[k], G[k]) if isinstance(net[k], list) else [(net[k], G[k])]):
                i = tuple(rng.integers(0, n) for n in p.shape)
                old, v = p[i], []
                for e in (1e-6, -1e-6):
                    p[i] = old + e
                    v.append(loss_and_grad(net, x, y, noise, grad=False)[0])
                p[i] = old
                worst = max(worst, abs((v[0] - v[1]) / 2e-6 - g[i]))
    return worst


if __name__ == "__main__":
    np.seterr(all="ignore")
    print("gradient check, worst difference:", check(), file=sys.stderr)
    X, Y = load_digits(return_X_y=True)
    X = (X - X.mean(0)) / 8
    LR = float(sys.argv[1]) if len(sys.argv) > 1 else 0.2
    json.dump({"lr": LR, "rates": rates(X, Y), "shift": shift(X, Y, LR), "landscape": landscape(X, Y, LR)}, sys.stdout)
