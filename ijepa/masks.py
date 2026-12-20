"""I-JEPA 的多块遮挡：按官方代码的行为重写，量上下文有多大、每个图块多常被用到。

uv run --no-project --python 3.12 --with numpy python masks.py
"""
import json
import math
import pathlib

import numpy as np

BATCH = 128  # 官方配置里每张显卡的批次


def block_size(u, scale, aspect, n):
    """u 是一个随机数。官方代码用同一个 u 决定面积和宽高比。"""
    area = int(n * n * (scale[0] + u * (scale[1] - scale[0])))
    ratio = aspect[0] + u * (aspect[1] - aspect[0])
    h, w = round(math.sqrt(area * ratio)), round(math.sqrt(area / ratio))
    return min(h, n - 1), min(w, n - 1)


def place(rng, size, n):
    h, w = size
    # 上界不含在内，所以块碰不到最后一行和最后一列
    top, left = rng.integers(0, n - h), rng.integers(0, n - w)
    return top, left, h, w


def sample_batch(rng, n, target=(0.15, 0.2), context=(0.85, 1.0), count=4):
    """返回每张图的目标块、上下文图块的编号，以及截短之前上下文的大小。"""
    t_size = block_size(rng.random(), target, (0.75, 1.5), n)
    c_size = block_size(rng.random(), context, (1, 1), n)
    blocks, kept = [], []
    while len(kept) < BATCH:
        mine = [place(rng, t_size, n) for _ in range(count)]
        grid = np.zeros((n, n), bool)
        top, left, h, w = place(rng, c_size, n)
        grid[top:top + h, left:left + w] = True
        for top, left, h, w in mine:
            grid[top:top + h, left:left + w] = False
        idx = np.flatnonzero(grid)
        if len(idx) > 10:
            blocks.append(mine)
            kept.append(idx)
    full = [len(k) for k in kept]
    short = min(full)  # 一批里的上下文要一样长，都截到最短的那个，编号大的（靠下的）先丢
    return blocks, np.array([k[:short] for k in kept]), full


def measure(n, batches=2000, **kw):
    rng = np.random.default_rng(0)
    share, full_share = [], []
    ctx, tgt = np.zeros(n * n), np.zeros((n, n))
    for _ in range(batches):
        blocks, kept, full = sample_batch(rng, n, **kw)
        share.append(kept.shape[1] / n / n)
        full_share.append(np.mean(full) / n / n)
        np.add.at(ctx, kept.ravel(), 1)
        for mine in blocks:
            hit = np.zeros((n, n), bool)
            for top, left, h, w in mine:
                hit[top:top + h, left:left + w] = True
            tgt += hit
    total = batches * BATCH
    return {"share": float(np.mean(share)), "full": float(np.mean(full_share)),
            "context": (ctx.reshape(n, n) / total).round(4).tolist(), "target": (tgt / total).round(4).tolist()}


# 论文表 8 到表 10：ViT-B/16，224 像素，14×14 个图块；最后一列是论文报告的准确率
ABLATIONS = {
    "target": [((0.075, 0.2), 19.2), ((0.1, 0.2), 39.2), ((0.125, 0.2), 42.4), ((0.15, 0.2), 54.2), ((0.2, 0.25), 38.9), ((0.2, 0.3), 33.6)],
    "context": [((0.4, 1.0), 31.2), ((0.65, 1.0), 47.1), ((0.75, 1.0), 49.3), ((0.85, 1.0), 54.2)],
    "count": [(1, 9.0), (2, 22.0), (3, 48.5), (4, 54.2)],
}

if __name__ == "__main__":
    rng = np.random.default_rng(3)
    samples = []
    for _ in range(4):
        blocks, kept, _ = sample_batch(rng, 16)
        samples.append({"blocks": [[int(v) for v in b] for b in blocks[0]], "context": kept[0].tolist()})
    out = {
        "samples": samples,
        "coverage": measure(16),
        "ablations": {k: [{"value": v, "acc": acc, "share": measure(14, 2000, **{k: v})["share"]} for v, acc in rows] for k, rows in ABLATIONS.items()},
    }
    pathlib.Path(__file__).with_name("masks.json").write_text(json.dumps(out))
    c = out["coverage"]
    print("context share", c["share"], "before trimming", c["full"])
    print("rows, context", [round(float(np.mean(r[:-1])), 2) for r in c["context"]])
    print("last row/col", sum(c["context"][-1]), sum(r[-1] for r in c["context"]), sum(c["target"][-1]), sum(r[-1] for r in c["target"]))
    for k, rows in out["ablations"].items():
        print(k, [(r["value"], round(r["share"], 3), r["acc"]) for r in rows])
    print([(len(s["context"]), s["blocks"]) for s in samples])
