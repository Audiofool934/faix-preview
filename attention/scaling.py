"""Recompute the footnote argument for 1/sqrt(d_k) in "Attention Is All You Need".

Assumption, as in the paper's footnote: every component of q and k is an
independent standard normal variable. This checks the arithmetic of that
assumption only. It says nothing about trained models.

Run:  uv run --no-project --python 3.12 --with numpy==2.* scaling.py
"""

import json
import sys

import numpy as np

SEED = 1706  # arXiv 1706.03762
TRIALS = 20_000  # queries per setting
KEYS = 10  # keys each query attends over
DIMS = (4, 16, 64, 256, 512)  # 64: base model per head; 512: h = 1 row of Table 3 (A)


def softmax(x):
    z = x - x.max(axis=-1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=-1, keepdims=True)


def jacobian_norm(p):
    # d softmax / d logits = diag(p) - p p^T ; Frobenius norm per query
    eye = np.einsum("ij,...j->...ij", np.eye(p.shape[-1]), p)
    jac = eye - np.einsum("...i,...j->...ij", p, p)
    return np.sqrt((jac**2).sum(axis=(-2, -1)))


def run():
    rng = np.random.default_rng(SEED)
    rows = []
    for d in DIMS:
        q = rng.standard_normal((TRIALS, 1, d))
        k = rng.standard_normal((TRIALS, KEYS, d))
        logits = (q * k).sum(-1)  # q . k for each key
        row = {"d_k": d, "var_logit": float(logits.var())}
        for name, x in (("raw", logits), ("scaled", logits / np.sqrt(d))):
            p = softmax(x)
            row[name] = {
                "max_weight": float(p.max(-1).mean()),
                "grad_norm": float(jacobian_norm(p).mean()),
                "share_saturated": float((p.max(-1) > 0.99).mean()),
            }
        rows.append(row)
    return {"seed": SEED, "trials": TRIALS, "keys": KEYS, "rows": rows}


if __name__ == "__main__":
    out = run()
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
    print(file=sys.stderr)
    print("d_k  var   raw:max  raw:grad raw:>.99  sc:max  sc:grad", file=sys.stderr)
    for r in out["rows"]:
        a, b = r["raw"], r["scaled"]
        print(f"{r['d_k']:>4} {r['var_logit']:7.1f} {a['max_weight']:.3f} {a['grad_norm']:.4f} "
              f"{a['share_saturated']:.3f}  {b['max_weight']:.3f} {b['grad_norm']:.4f}", file=sys.stderr)
