#!/usr/bin/env python3
"""Build a tiny, mobile-fast dist-web/ bundle from the workspace masters.

- Leaves root master PNG/JPG/MP3 assets completely untouched.
- Converts all referenced images in dist-web/ to crisp WebP (preserving alpha).
- Converts all 3 MP3 tracks in dist-web/ to 64 kbps AAC (.m4a) via macOS afconvert.
- Rewrites asset references inside dist-web/ text files (.html, .css, .js).
"""

import os
import re
import shutil
import subprocess
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist-web"

JS_FILES = [
    "book.js",
    "diy.js",
    "envelope.js",
    "mail-motion.js",
    "paper.js",
    "qrcode.min.js",
    "scene-gallery.js",
    "scene.js",
    "share-poster.js",
    "supabase-cards.js",
    "templates.js",
]

ASSET_EXT_MAP = {
    ".png": ".webp",
    ".jpg": ".webp",
    ".jpeg": ".webp",
    ".mp3": ".m4a",
}


def human(n_bytes: int) -> str:
    if n_bytes < 1024 * 1024:
        return f"{n_bytes / 1024:.1f} KB"
    return f"{n_bytes / (1024 * 1024):.2f} MB"


def choose_image_params(rel: Path):
    s = str(rel).replace("\\", "/")
    # Cover frames: keep crisp edges and full alpha for the transparent window
    if s.startswith("assets/covers/"):
        return 900, 82, 92
    # Backwalls / floors / rose wax seal texture
    if any(k in s for k in ("backwall", "floor", "rose-wax")):
        return 1024, 80, 90
    # Gallery thumbnails & card covers
    if s.endswith(("original.jpg", "cover_full.jpg")):
        return 768, 80, 90
    # Small wax seal cutout used on share poster
    if "seal_rose_red_cutout" in s:
        return 256, 86, 95
    # 3D pop-up cutout props & characters
    return 768, 82, 92


def convert_image_to_webp(src: Path, dst: Path, rel: Path):
    max_dim, q, aq = choose_image_params(rel)
    with Image.open(src) as im:
        has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
        if has_alpha:
            im = im.convert("RGBA")
        else:
            im = im.convert("RGB")

        w, h = im.size
        if max(w, h) > max_dim:
            scale = max_dim / max(w, h)
            im = im.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.LANCZOS)

        dst.parent.mkdir(parents=True, exist_ok=True)
        save_kwargs = {"format": "WEBP", "quality": q, "method": 6}
        if has_alpha:
            save_kwargs["alpha_quality"] = aq
        im.save(dst, **save_kwargs)


def convert_mp3_to_m4a(src: Path, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    # 64 kbps stereo AAC-LC in MP4/M4A container (universally supported on iOS/Android/desktop)
    subprocess.run(
        [
            "afconvert",
            "-f", "m4af",
            "-d", "aac ",
            "-b", "64000",
            "-s", "2",
            str(src),
            str(dst),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )


def rewrite_refs(text: str) -> str:
    # Only rewrite paths inside assets/... ending with .png, .jpg, .jpeg, or .mp3
    return re.sub(
        r"(assets/[^'\"?\s)]+?)(\.png|\.jpe?g|\.mp3)",
        lambda m: m.group(1) + ASSET_EXT_MAP[m.group(2).lower()],
        text,
        flags=re.IGNORECASE,
    )


def main():
    # Collect the exact set of assets currently inside dist-web/assets before cleaning
    prev_assets = []
    if (DIST / "assets").exists():
        for p in sorted((DIST / "assets").rglob("*")):
            if p.is_file():
                rel = p.relative_to(DIST)
                prev_assets.append(rel)

    if not prev_assets:
        raise SystemExit("dist-web/assets is empty; nothing to optimize.")

    # Preserve .vercel/ link directory
    staging = ROOT / "dist-web-staging"
    if staging.exists():
        shutil.rmtree(staging)
    staging.mkdir(parents=True)
    (staging / "js").mkdir(parents=True)

    # Copy core web files and rewrite asset refs
    html_text = rewrite_refs((ROOT / "diy.html").read_text(encoding="utf-8"))
    (staging / "index.html").write_text(html_text, encoding="utf-8")

    css_text = rewrite_refs((ROOT / "diy.css").read_text(encoding="utf-8"))
    (staging / "diy.css").write_text(css_text, encoding="utf-8")

    stamp_css = rewrite_refs((ROOT / "stamp.css").read_text(encoding="utf-8"))
    (staging / "stamp.css").write_text(stamp_css, encoding="utf-8")

    for js_name in JS_FILES:
        src = ROOT / "js" / js_name
        if src.exists():
            txt = src.read_text(encoding="utf-8")
            if js_name != "qrcode.min.js":
                txt = rewrite_refs(txt)
            (staging / "js" / js_name).write_text(txt, encoding="utf-8")

    # Write vercel.json with aggressive immutable caching + cleanUrls
    vercel_json = DIST / "vercel.json"
    if vercel_json.exists():
        shutil.copy2(vercel_json, staging / "vercel.json")

    total_before = 0
    total_after = 0
    for rel in prev_assets:
        src = ROOT / rel
        if not src.exists():
            src = DIST / rel
        ext = src.suffix.lower()
        orig_sz = src.stat().st_size
        total_before += orig_sz

        if ext in (".png", ".jpg", ".jpeg"):
            dst = staging / rel.with_suffix(".webp")
            convert_image_to_webp(src, dst, rel)
            new_sz = dst.stat().st_size
        elif ext == ".mp3":
            dst = staging / rel.with_suffix(".m4a")
            convert_mp3_to_m4a(src, dst)
            new_sz = dst.stat().st_size
        else:
            dst = staging / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            new_sz = dst.stat().st_size

        total_after += new_sz

    # Replace dist-web contents while keeping dist-web/.vercel intact
    for item in list(DIST.iterdir()):
        if item.name == ".vercel":
            continue
        if item.is_dir():
            shutil.rmtree(item)
        else:
            item.unlink()

    for item in list(staging.iterdir()):
        shutil.move(str(item), str(DIST / item.name))
    shutil.rmtree(staging)

    # Report savings
    pct = (1 - total_after / max(total_before, 1)) * 100
    print(f"Assets before: {human(total_before)}")
    print(f"Assets after:  {human(total_after)}  (-{pct:.1f}%)")
    print(f"Total files in dist-web/assets: {sum(1 for p in (DIST / 'assets').rglob('*') if p.is_file())}")


if __name__ == "__main__":
    main()
