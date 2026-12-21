#!/usr/bin/env python3
"""Generate a 900x1200 vintage Christmas postcard QR share poster (PNG).

Uses bundled scripts/qrcode.min.js (via Node) for 100% offline scannable QR matrix
generation and Pillow for high-resolution rendering matching the user's template.

Usage:
  python3 generate-poster.py \
    --url "https://example.vercel.app" \
    --art "cards/my-card/assets/scene/original.webp" \
    --frame "cards/my-card/assets/covers/frame_lattice.webp" \
    --out "cards/my-card/share-poster.png"
"""

import argparse
import json
import math
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SKILL_DIR = Path(__file__).resolve().parent.parent
QR_JS = SKILL_DIR / "scripts" / "qrcode.min.js"
DEFAULT_SEAL = SKILL_DIR / "resources" / "starter-card" / "assets" / "seal_rose_red_cutout.webp"


def get_qr_matrix(url: str):
    js_code = (
        f"const qrcode=require({json.dumps(str(QR_JS))});"
        f"const qr=qrcode(0,'M');qr.addData({json.dumps(url)});qr.make();"
        f"const n=qr.getModuleCount();const m=[];"
        f"for(let r=0;r<n;r++){{const row=[];for(let c=0;c<n;c++)row.push(qr.isDark(r,c)?1:0);m.push(row);}}"
        f"process.stdout.write(JSON.stringify(m));"
    )
    out = subprocess.check_output(["node", "-e", js_code], text=True)
    return json.loads(out)


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            ("/System/Library/Fonts/Supplemental/Songti.ttc", 1),
            ("/System/Library/Fonts/Supplemental/Songti.ttc", 0),
            ("/System/Library/Fonts/STHeiti Medium.ttc", 0),
            ("/System/Library/Fonts/PingFang.ttc", 0),
        ]
        if bold
        else [
            ("/System/Library/Fonts/Supplemental/Songti.ttc", 0),
            ("/System/Library/Fonts/PingFang.ttc", 0),
        ]
    )
    for p, idx in candidates:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size, index=idx)
            except Exception:
                continue
    return ImageFont.load_default()


def load_serif_en(size: int):
    for p in [
        "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
        "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
        "/System/Library/Fonts/Times.ttc",
    ]:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def cover_crop(im: Image.Image, tw: int, th: int, align_y: float = 0.5) -> Image.Image:
    ir = im.width / im.height
    br = tw / th
    if ir > br:
        sw = int(round(im.height * br))
        sx = (im.width - sw) // 2
        crop = im.crop((sx, 0, sx + sw, im.height))
    else:
        sh = int(round(im.width / br))
        sy = int(round((im.height - sh) * align_y))
        crop = im.crop((0, sy, im.width, sy + sh))
    return crop.resize((tw, th), Image.Resampling.LANCZOS)


def draw_heart(draw: ImageDraw.ImageDraw, cx: float, cy: float, s: float, color="#b82e24"):
    pts = []
    for i in range(48):
        t = (i / 48) * 2 * math.pi
        hx = 16 * (math.sin(t) ** 3)
        hy = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + hx * s / 16, cy + hy * s / 16))
    pts.append(pts[0])
    draw.line(pts, fill=color, width=3, joint="curve")


def draw_holly(draw: ImageDraw.ImageDraw, cx: float, cy: float, fx: int, fy: int):
    for dx, dy, r in [(10, 10, 4), (17, 6, 4), (6, 17, 4)]:
        px, py = cx + fx * dx, cy + fy * dy
        draw.ellipse((px - r, py - r, px + r, py + r), fill="#b92e25")
    for dx, dy, rx, ry in [(25, 4, 10, 5), (34, 12, 9, 4), (9, 27, 5, 10), (17, 19, 7, 5)]:
        px, py = cx + fx * dx, cy + fy * dy
        draw.ellipse((px - rx, py - ry, px + rx, py + ry), fill="#536e38")


def draw_postmark(canvas: Image.Image, cx: int, cy: int):
    ov = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    ink = (58, 42, 32, 185)
    # Wavy cancellation lines
    for i in range(-2, 3):
        oy = cy + i * 9 - 10
        pts = [(cx + x, oy + math.sin(x * 0.085) * 4.0) for x in range(-188, -56, 4)]
        d.line(pts, fill=ink, width=2)
    # Rings
    d.ellipse((cx - 56, cy - 56, cx + 56, cy + 56), outline=ink, width=2)
    d.ellipse((cx - 34, cy - 34, cx + 34, cy + 34), outline=ink, width=2)
    # Snowflake
    for i in range(6):
        a = i * math.pi / 3
        d.line((cx, cy, cx + math.cos(a) * 20, cy + math.sin(a) * 20), fill=ink, width=2)
        mx, my = cx + math.cos(a) * 12, cy + math.sin(a) * 12
        d.line((mx, my, cx + math.cos(a + 0.4) * 18, cy + math.sin(a + 0.4) * 18), fill=ink, width=2)
        d.line((mx, my, cx + math.cos(a - 0.4) * 18, cy + math.sin(a - 0.4) * 18), fill=ink, width=2)
    # Top/bottom stamp labels
    f = load_serif_en(12)
    d.text((cx, cy - 45), "MERRY", fill=ink, font=f, anchor="mm")
    d.text((cx, cy + 45), "CHRISTMAS", fill=ink, font=f, anchor="mm")
    canvas.alpha_composite(ov)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True, help="Live card URL to encode in QR code")
    ap.add_argument("--art", required=True, help="Path to normalized card illustration (original.webp/jpg)")
    ap.add_argument("--frame", default="", help="Path to selected gold-foil cover frame (optional)")
    ap.add_argument("--seal", default=str(DEFAULT_SEAL), help="Path to crimson rose wax seal cutout")
    ap.add_argument("--focal-y", type=float, default=0.50, help="Vertical art alignment (0..1)")
    ap.add_argument("--caption", default="爱你的人寄来一张圣诞贺卡", help="Main caption text")
    ap.add_argument("--subcaption", default="长按识别二维码拆信", help="Sub-caption text")
    ap.add_argument("--out", required=True, help="Output PNG path")
    args = ap.parse_args()

    W, H = 900, 1200
    canvas = Image.new("RGBA", (W, H), "#f9f3e6")
    d = ImageDraw.Draw(canvas)

    # Subtle cotton paper texture via alpha-composited overlay
    tex = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    td = ImageDraw.Draw(tex)
    for i in range(900):
        px, py = (i * 197 + 13) % W, (i * 313 + 29) % H
        td.rectangle((px, py, px + (i % 3) + 1, py + 1), fill=(158, 126, 86, 16))
    canvas.alpha_composite(tex)
    d = ImageDraw.Draw(canvas)

    # 1. Red & green dotted double border + inner gold rule
    pad, gpad, aupad = 28, 48, 64
    d.rectangle((pad, pad, W - pad, H - pad), outline="#b42e24", width=4)
    for x in range(pad + 18, W - pad - 14, 22):
        d.rectangle((x, pad, x + 5, pad + 11), fill="#b42e24")
        d.rectangle((x, H - pad - 11, x + 5, H - pad), fill="#b42e24")
    for y in range(pad + 18, H - pad - 14, 22):
        d.rectangle((pad, y, pad + 11, y + 5), fill="#b42e24")
        d.rectangle((W - pad - 11, y, W - pad, y + 5), fill="#b42e24")

    d.rectangle((gpad, gpad, W - gpad, H - gpad), outline="#3f5f34", width=3)
    for x in range(gpad + 14, W - gpad - 10, 22):
        d.ellipse((x - 3, gpad + 5, x + 3, gpad + 11), fill="#3f5f34")
        d.ellipse((x - 3, H - gpad - 11, x + 3, H - gpad - 5), fill="#3f5f34")
    for y in range(gpad + 14, H - gpad - 10, 22):
        d.ellipse((gpad + 5, y - 3, gpad + 11, y + 3), fill="#3f5f34")
        d.ellipse((W - gpad - 11, y - 3, W - gpad - 5, y + 3), fill="#3f5f34")

    d.rectangle((aupad, aupad, W - aupad, H - aupad), outline="#b88f4c", width=2)

    # Corner hearts & holly
    for cx, cy in [(50, 50), (W - 50, 50), (50, H - 50), (W - 50, H - 50)]:
        draw_heart(d, cx, cy, 11)
    for cx, cy, fx, fy in [(74, 74, 1, 1), (W - 74, 74, -1, 1), (74, H - 74, 1, -1), (W - 74, H - 74, -1, -1)]:
        draw_holly(d, cx, cy, fx, fy)

    # 2. Open burgundy envelope shadow + back flap
    envW, envH = 684, 448
    envX, envY = (W - envW) // 2, 448

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rectangle((envX, envY + 14, envX + envW, envY + envH + 14), fill=(62, 22, 24, 72))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    canvas.alpha_composite(shadow)

    d = ImageDraw.Draw(canvas)
    d.rectangle((envX, envY, envX + envW, envY + envH), fill="#6c1e24")
    d.polygon([(envX, envY), (W // 2, 122), (envX + envW, envY)], fill="#641a20")

    # 3. Customized card peeking out of the open envelope
    cardW, cardH = 608, 456
    cardX, cardY = (W - cardW) // 2, 216
    card_img = Image.new("RGBA", (cardW, cardH), "#fbf8f1")
    art = Image.open(args.art).convert("RGBA")
    if args.frame and Path(args.frame).exists():
        art_w, art_h = int(cardW * 0.58), int(cardH * 0.79)
        art_fit = cover_crop(art, art_w, art_h, align_y=args.focal_y)
        card_img.alpha_composite(art_fit, (int(cardW * 0.21), int(cardH * 0.11)))
        frame = Image.open(args.frame).convert("RGBA")
        frame_fit = cover_crop(frame, cardW, cardH, align_y=0.5)
        card_img.alpha_composite(frame_fit, (0, 0))
    else:
        art_fit = cover_crop(art, cardW, cardH, align_y=args.focal_y)
        card_img.alpha_composite(art_fit, (0, 0))

    cshadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(cshadow).rectangle((cardX, cardY + 6, cardX + cardW, cardY + cardH + 6), fill=(40, 16, 16, 68))
    canvas.alpha_composite(cshadow.filter(ImageFilter.GaussianBlur(12)))
    canvas.alpha_composite(card_img, (cardX, cardY))

    # 4. Envelope front pocket V-flaps
    d = ImageDraw.Draw(canvas)
    d.polygon([(envX, envY), (W // 2, envY + int(envH * 0.52)), (envX, envY + envH)], fill="#752228")
    d.polygon([(envX + envW, envY), (W // 2, envY + int(envH * 0.52)), (envX + envW, envY + envH)], fill="#6d1e24")
    d.polygon([(envX, envY + envH), (W // 2, envY + int(envH * 0.43)), (envX + envW, envY + envH)], fill="#7f262c")
    # Subtle fold highlight lines
    d.line([(envX, envY + envH), (W // 2, envY + int(envH * 0.43)), (envX + envW, envY + envH)], fill=(160, 72, 76, 110), width=2)

    # 5. Embossed crimson rose wax seal (with trimmed alpha edge & soft drop shadow)
    if Path(args.seal).exists():
        seal = Image.open(args.seal).convert("RGBA")
        r, g, b, a = seal.split()
        a = a.filter(ImageFilter.MinFilter(3))
        seal = Image.merge("RGBA", (r, g, b, a))
        sw = 124
        sh = int(round(sw * seal.height / seal.width))
        seal = seal.resize((sw, sh), Image.Resampling.LANCZOS)
        sx, sy = W // 2 - sw // 2, envY + int(envH * 0.39) - sh // 2
        ssh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(ssh).ellipse((sx + 6, sy + 10, sx + sw - 4, sy + sh + 4), fill=(36, 8, 10, 96))
        canvas.alpha_composite(ssh.filter(ImageFilter.GaussianBlur(7)))
        canvas.alpha_composite(seal, (sx, sy))

    # 6. Postmark stamp
    draw_postmark(canvas, 684, 154)

    # 7. Bottom caption & vintage postage-stamp QR code
    d = ImageDraw.Draw(canvas)
    f_main = load_font(33, bold=True)
    f_sub = load_font(21, bold=False)
    d.text((352, 996), args.caption, fill="#2d231b", font=f_main, anchor="mm")
    d.text((352, 1054), args.subcaption, fill="#5a4533", font=f_sub, anchor="mm")
    # Gold flourishes flanking subcaption
    d.line([(178, 1054), (226, 1054)], fill="#a88447", width=2)
    d.line([(478, 1054), (526, 1054)], fill="#a88447", width=2)

    # Scalloped postage stamp frame + real QR code
    cx, cy, size = 682, 1020, 178
    x0, y0 = cx - size // 2, cy - size // 2
    d.rectangle((x0, y0, x0 + size, y0 + size), fill="#fffdf7", outline="#b49257", width=2)
    # Scallop notches around perimeter
    teeth = 14
    step = size / teeth
    for i in range(teeth):
        r = step * 0.32
        mx = x0 + (i + 0.5) * step
        my = y0 + (i + 0.5) * step
        d.ellipse((mx - r, y0 - r, mx + r, y0 + r), fill="#f9f3e6", outline="#b49257", width=1)
        d.ellipse((mx - r, y0 + size - r, mx + r, y0 + size + r), fill="#f9f3e6", outline="#b49257", width=1)
        d.ellipse((x0 - r, my - r, x0 + r, my + r), fill="#f9f3e6", outline="#b49257", width=1)
        d.ellipse((x0 + size - r, my - r, x0 + size + r, my + r), fill="#f9f3e6", outline="#b49257", width=1)
    d.rectangle((x0 + 12, y0 + 12, x0 + size - 12, y0 + size - 12), fill="#fffdf7", outline=(168, 132, 71, 145), width=2)

    matrix = get_qr_matrix(args.url)
    n = len(matrix)
    qpad = 20
    qbox = size - qpad * 2
    cell = qbox / n
    for r_idx, row in enumerate(matrix):
        for c_idx, dark in enumerate(row):
            if dark:
                rx0 = x0 + qpad + c_idx * cell
                ry0 = y0 + qpad + r_idx * cell
                d.rectangle((rx0, ry0, rx0 + math.ceil(cell), ry0 + math.ceil(cell)), fill="#4e2f1d")

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out_path, "PNG")
    print(f"Generated vintage QR postcard poster: {out_path} ({W}x{H})")


if __name__ == "__main__":
    main()
