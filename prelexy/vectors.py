"""Word vectors: any fastText `.vec.gz` file works, so any language with one works."""

from __future__ import annotations

import gzip
from collections.abc import Iterable, Mapping
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

Vector = NDArray[np.float32]


def load(path: Path, words: Iterable[str]) -> dict[str, Vector]:
    """Unit vectors for `words` only; the full file (2 million words) never sits in memory."""
    wanted = set(words)
    found: dict[str, Vector] = {}
    with gzip.open(path, "rt", encoding="utf-8", newline="\n", errors="ignore") as lines:
        next(lines)  # header: count and dimensions
        for line in lines:
            word, _, rest = line.partition(" ")
            if word in wanted and word not in found:
                vector = np.array(rest.split(), dtype=np.float32)
                found[word] = vector / (np.linalg.norm(vector) or 1.0)
                if len(found) == len(wanted):
                    break
    return found


def matrix(words: list[str], vectors: Mapping[str, Vector]) -> Vector:
    """Cosine similarity between every pair of words; 0 where a vector is missing."""
    size = len(next(iter(vectors.values())))
    rows = np.stack([vectors.get(w, np.zeros(size, dtype=np.float32)) for w in words])
    result: Vector = rows @ rows.T
    return result


def layout(words: list[str], vectors: Mapping[str, Vector], dims: int = 3) -> Vector:
    """Principal components scaled to [-1, 1]: a rough map where related words sit together."""
    size = len(next(iter(vectors.values())))
    rows = np.stack([vectors.get(w, np.zeros(size, dtype=np.float32)) for w in words])
    centred = rows - rows.mean(axis=0)
    _, _, axes = np.linalg.svd(centred, full_matrices=False)
    points = centred @ axes[:dims].T
    result: Vector = points / np.maximum(np.abs(points).max(axis=0), 1e-9)
    return result
