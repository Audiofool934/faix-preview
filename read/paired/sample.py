"""Probability of seeing at least one A-only result when sampling without replacement."""

from fractions import Fraction
from math import comb


def detect(pool: int, losses: int, draws: int) -> Fraction:
    if not 0 <= losses <= pool or not 0 <= draws <= pool:
        raise ValueError("Invalid count")
    return 1 - Fraction(comb(pool - losses, draws), comb(pool, draws))


def minimum_draws(pool: int, losses: int, target: Fraction) -> int:
    return next(k for k in range(pool + 1) if detect(pool, losses, k) >= target)


if __name__ == "__main__":
    for size in (1319, 604):
        print(
            size,
            f"{float(detect(size, 48, 20)):.1%}",
            minimum_draws(size, 48, Fraction(95, 100)),
        )
