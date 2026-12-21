#!/usr/bin/env python3
"""Audit transparent cutout PNGs for 3D pop-up card integrity.

Checks every cutout PNG in a scene folder for:
1. Stray disconnected alpha islands (floating fragments / neighbor crop bleed).
2. Large trapped interior pure-white (#FFFFFF) holes (e.g. between chair/table legs).
3. Abrupt flat scissor-cropped left/right/top edges (signs of an incomplete figure).

Usage:
  python3 audit-cutouts.py assets/templates/<scene_id>
"""

import sys
from collections import deque
from pathlib import Path
from PIL import Image

SKIP_NAMES = {
    "backwall.png",
    "floor.png",
    "original.png",
    "building_front.png",
    "building_side.png",
    "building_roof.png",
    "fireplace_front.png",
    "fireplace_side.png",
    "fireplace_top.png",
    "cabinet_front.png",
    "cabinet_side.png",
    "tablecloth.png",
}


def audit_file(path: Path):
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    px = im.load()

    # 1. Connected opaque components
    seen = bytearray(w * h)
    comps = []
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if not seen[idx] and px[x, y][3] > 10:
                q = deque([(x, y)])
                seen[idx] = 1
                cnt = 0
                while q:
                    cx, cy = q.popleft()
                    cnt += 1
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if not seen[nidx] and px[nx, ny][3] > 10:
                                seen[nidx] = 1
                                q.append((nx, ny))
                comps.append(cnt)
    comps.sort(reverse=True)
    stray = [c for c in comps[1:] if c < max(2500, comps[0] * 0.08)] if comps else []

    # 2. Large interior pure-white regions (> 246 RGB, >= 400 px)
    white_px = sum(
        1
        for y in range(h)
        for x in range(w)
        if px[x, y][3] > 10 and px[x, y][0] > 246 and px[x, y][1] > 246 and px[x, y][2] > 246
    )

    # 3. Check for flat scissor-cropped left/right/top borders (>35% contiguous opaque pixels on edge)
    left_edge = sum(1 for y in range(h) if px[0, y][3] > 20) / max(h, 1)
    right_edge = sum(1 for y in range(h) if px[w - 1, y][3] > 20) / max(h, 1)
    top_edge = sum(1 for x in range(w) if px[x, 0][3] > 20) / max(w, 1)

    issues = []
    if stray:
        issues.append(f"STRAY_FRAGMENTS({len(stray)} islands: {stray[:4]})")
    if white_px >= 1200:
        issues.append(f"INTERIOR_WHITE_HOLES({white_px}px — check chair/table legs)")
    if left_edge > 0.35 or right_edge > 0.35 or top_edge > 0.35:
        issues.append(
            f"POSSIBLE_FLAT_CROP(L={left_edge:.0%}, R={right_edge:.0%}, T={top_edge:.0%})"
        )

    status = "WARN" if issues else "PASS"
    print(f"[{status}] {path.name:24s} {w}x{h}  islands={len(comps)}  " + ("; ".join(issues) if issues else "clean"))
    return len(issues)


def main():
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python3 audit-cutouts.py <scene_folder>")
    folder = Path(sys.argv[1])
    total_issues = 0
    for p in sorted(folder.glob("*.png")):
        if p.name in SKIP_NAMES:
            continue
        total_issues += audit_file(p)
    print(f"\nAudit complete: {total_issues} issue(s) flagged.")


if __name__ == "__main__":
    main()
