# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["duckdb==1.4.4"]
# ///
"""Recheck two GSM8K answer sheets. This script never runs either model."""

import argparse
import csv
import hashlib
import json
import re
import subprocess
import tempfile
from collections import Counter
from decimal import Decimal
from pathlib import Path

import duckdb

VERSION = "db0a9a321c769ebd745b28f3509a6f14ee9a3eb5"
REPO = "open-llm-leaderboard-old/details_meta-llama__Meta-Llama-3-8B"
BASE = f"https://huggingface.co/datasets/{REPO}/resolve/{VERSION}"
GSM = "3101c7d5072418e28b9008a6636bde82a006892c"
TASK = "harness|gsm8k|5"
FILES = {
    "test.jsonl": (
        f"https://raw.githubusercontent.com/openai/grade-school-math/{GSM}/grade_school_math/data/test.jsonl",
        "3730d312f6e3440559ace48831e51066acaca737f6eabec99bccb9e4b3c39d14",
    )
}
RUNS = [
    (
        "A",
        "2024-04-19T01-26-07.544774",
        "torch.float16",
        "e943505eb0e713bab74d10d1b36bffa67e758127f963e357ed773911ded1c162",
        "3ea65d1835eaf17573557fed1ac71735b0d5532a3d107cf3d822194ef35a7155",
    ),
    (
        "B",
        "2024-04-19T01-30-21.111444",
        "torch.bfloat16",
        "c549c2f65caf3a084c1f36d6a45d0f2e6a7f5ecba125025884cff52072c6ddc1",
        "e6cc7260f2a0f1936bc01408be023c3c198241b0c7cdcf16ac0e300b034cc3a5",
    ),
]
for name, date, _, parquet_digest, metadata_digest in RUNS:
    FILES[f"{name}.parquet"] = (
        f"{BASE}/{date}/details_harness%7Cgsm8k%7C5_{date}.parquet",
        parquet_digest,
    )
    FILES[f"{name}.json"] = (f"{BASE}/results_{date}.json", metadata_digest)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inputs(folder, fetch):
    for filename, (url, sha256) in FILES.items():
        dest = folder / filename
        if fetch and not dest.exists():
            folder.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(dir=folder) as tmp:
                temp = Path(tmp) / filename
                subprocess.run(
                    [
                        "curl",
                        "-fsSL",
                        "--proto",
                        "=https",
                        "--retry",
                        "2",
                        "--max-time",
                        "120",
                        "--max-filesize",
                        "16000000",
                        "-o",
                        str(temp),
                        url,
                    ],
                    check=True,
                )
                require(digest(temp) == sha256, f"下载内容校验失败 {filename}")
                dest.hardlink_to(temp)
        require(dest.is_file(), f"缺少 {dest}，首次运行可加 --fetch")
        require(digest(dest) == sha256, f"输入校验失败 {filename}，不会覆盖已有文件")


def extract(text, allow_dollar=False):
    # Emulate the historical harness v0.3.0 GSM8K answer rule.
    if allow_dollar:
        text = text.replace("#### $", "#### ")
    match = re.search(r"#### (-?[0-9.,]+)", text)
    return match[1].replace(",", "") if match else None


def load_run(folder, name, expected_type):
    config = json.loads((folder / f"{name}.json").read_text())
    general = config["config_general"]
    require(general["model_dtype"] == expected_type, "数值格式不符")
    rows = (
        duckdb.read_parquet(str(folder / f"{name}.parquet"))
        .project(
            "example, metrics.acc, full_prompt, input_tokens, predictions, "
            "num_asked_few_shots, num_effective_few_shots"
        )
        .fetchall()
    )
    by_question = {}
    for q, score, prompt, tokens, answers, asked, shown in rows:
        require(q not in by_question, f"答卷 {name} 存在重复题")
        require(asked == shown == 5 and len(answers) == 1, "提示或回答数目异常")
        require(type(score) is bool and answers[0] is not None, "评分或回答缺失")
        by_question[q] = score, prompt, tokens, answers[0]
    total = sum(x[0] for x in by_question.values())
    expected = config["results"][TASK]["acc"]
    require(abs(total / len(rows) - expected) < 1e-12, f"答卷 {name} 与公布总分不同")
    return general, by_question


def table(scores):
    counts = Counter(scores)
    return {
        "both": counts[True, True],
        "A_only": counts[True, False],
        "B_only": counts[False, True],
        "neither": counts[False, False],
    }


def audit(folder, show):
    records = [
        json.loads(line) for line in (folder / "test.jsonl").read_text().splitlines()
    ]
    questions = [r["question"] for r in records]
    require(len(set(questions)) == len(records) == 1319, "题库重复或题数不符")
    (ga, a), (gb, b) = [load_run(folder, n, t) for n, _, t, *_ in RUNS]
    require(set(questions) == a.keys() == b.keys(), "两份答卷和题库未一一匹配")
    for key in ("model_sha", "lighteval_sha", "model_name", "override_batch_size"):
        require(ga[key] == gb[key], f"两次记录的 {key} 不同")

    original, relaxed, diffs, adjusted_ids = [], [], [], []
    for i, (q, item) in enumerate(zip(questions, records, strict=True), start=1):
        gold = extract(item["answer"])
        require(gold is not None, f"第 {i} 题没有标准答案")
        require(a[q][1] == b[q][1] and a[q][2] == b[q][2], f"第 {i} 题输入不同")
        x, y = a[q][3], b[q][3]
        xa, yb = extract(x), extract(y)
        pair = (a[q][0], b[q][0])
        require(pair == (xa == gold, yb == gold), f"第 {i} 题重算与记录不符")
        corrected = (extract(x, True) == gold, extract(y, True) == gold)
        original.append(pair)
        relaxed.append(corrected)
        if corrected != pair:
            adjusted_ids.append(i)
        if pair[0] != pair[1]:
            if xa is None or yb is None:
                kind = "一边未提取到数字"
            elif Decimal(xa) != Decimal(yb):
                kind = "数值不同"
            else:
                kind = "数值相同但写法不同"
            diffs.append(
                [
                    i,
                    gold,
                    xa,
                    yb,
                    int(pair[0]),
                    int(pair[1]),
                    kind,
                    int(corrected[0] != corrected[1]),
                ]
            )
        if i in show:
            print(f"\n题号 {i}  标准答案 {gold}\n{q}\nA\n{x.strip()}\nB\n{y.strip()}\n")

    return {
        "questions": len(records),
        "model_sha": ga["model_sha"],
        "lighteval_sha_recorded": ga["lighteval_sha"],
        "dtypes": [ga["model_dtype"], gb["model_dtype"]],
        "matched_scores": 2 * len(records),
        "recorded": table(original),
        "differences": dict(Counter(r[6] for r in diffs)),
        "allow_dollar": table(relaxed),
        "allow_dollar_changed_items": adjusted_ids,
    }, diffs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="输入文件目录")
    parser.add_argument("--fetch", action="store_true", help="下载缺少的五个公开文件")
    parser.add_argument("--out", type=Path, help="新建核对结果目录")
    parser.add_argument(
        "--show", nargs="+", type=int, default=[], help="按原始题库行号打印两份答案"
    )
    args = parser.parse_args()
    require(all(1 <= i <= 1319 for i in args.show), "题号为 1 至 1319")
    inputs(args.folder, args.fetch)
    summary, diffs = audit(args.folder, set(args.show))
    result = json.dumps(summary, ensure_ascii=False, indent=2)
    print(result)
    if args.out:
        args.out.mkdir(parents=True, exist_ok=False)
        (args.out / "counts.json").write_text(result + "\n")
        with (args.out / "changes.csv").open(
            "x", encoding="utf-8-sig", newline=""
        ) as f:
            writer = csv.writer(f)
            writer.writerow(
                [
                    "题库行号",
                    "参考值",
                    "A提取值",
                    "B提取值",
                    "A得分",
                    "B得分",
                    "原始差异",
                    "放宽美元符号后仍有分歧",
                ]
            )
            writer.writerows(diffs)


if __name__ == "__main__":
    main()
