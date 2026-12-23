#!/usr/bin/env python3
"""
Download binary media assets (style references, gold-foil covers, wax seals,
and holiday music tracks) from the official GitHub repository when installed
via text-only platforms such as Xiaohongshu Red Skill.

Zero external dependencies (Python 3 standard library only).
"""

import sys
import urllib.request
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
REPO_RAW_BASE = (
    "https://raw.githubusercontent.com/"
    "cwanying6666-create/VibeDesign-3D-Greeting-Card/main/"
)

BINARY_ASSETS = [
    "resources/style-refs/style_feast.jpg",
    "resources/style-refs/style_movie.jpg",
    "resources/style-refs/style_city.jpg",
    "resources/starter-card/assets/covers/frame_stripe.png",
    "resources/starter-card/assets/covers/frame_lattice.png",
    "resources/starter-card/assets/covers/frame_blue.png",
    "resources/starter-card/assets/music/deck_the_halls.m4a",
    "resources/starter-card/assets/music/we_wish_you.m4a",
    "resources/starter-card/assets/music/jingle_bells_song.m4a",
    "resources/starter-card/assets/rose-wax.jpg",
    "resources/starter-card/assets/seal_rose_red_cutout.webp",
]


def ensure_assets() -> int:
    missing = [rel for rel in BINARY_ASSETS if not (SKILL_DIR / rel).exists()]
    if not missing:
        print(f"[fetch-assets] All {len(BINARY_ASSETS)} media assets are present.")
        return 0

    print(
        f"[fetch-assets] Missing {len(missing)}/{len(BINARY_ASSETS)} media assets. "
        "Downloading from GitHub..."
    )
    failed = []
    for rel in missing:
        dest = SKILL_DIR / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        url = REPO_RAW_BASE + rel
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent": "VibeDesign-3D-Greeting-Card/1.0"}
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = resp.read()
            dest.write_bytes(data)
            print(f"  [OK] {rel} ({len(data) / 1024:.1f} KB)")
        except Exception as exc:
            print(f"  [ERR] {rel}: {exc}", file=sys.stderr)
            failed.append(rel)

    if failed:
        print(
            f"[fetch-assets] Failed to download {len(failed)} file(s). "
            "You can manually clone https://github.com/cwanying6666-create/VibeDesign-3D-Greeting-Card",
            file=sys.stderr,
        )
        return 1

    print("[fetch-assets] All media assets downloaded successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(ensure_assets())
