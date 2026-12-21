# Illustration Normalization & Layer-Splitting Rules

## 1. Standard Canvas Normalization (Mandatory Step 1)
Every 3D pop-up card template uses two exact standard ratios:
- **Landing Gallery & Cover Art (`original.jpg`)**: **`3:4` portrait (`768×1024`)** so all tilted cards on the landing rail share identical proportions!
- **3D Pop-Up Wall & Floor (`backwall.png` & `floor.png`)**: **`4:3` landscape (`1280×960` or `1310×995`)** matching the `CARD_W × CARD_D` card geometry.

Before decomposing any image:
- **Check original dimensions**: If the uploaded illustration is `1:1` (square) or non-`3:4`, do **not** stretch it or blindly crop off edge details.
- **Normalize `original.jpg` to `3:4` (`768×1024`)**: Use `image-generator` (Nano Banana) to seamlessly extend top/bottom margins in the **exact original brushwork and color palette**, and remove any corner signatures/watermarks.
- Always append a cache-busting query string (`?v=N`) when replacing an existing `original.jpg` so immutable CDN caches serve the new dimensions immediately.

---

## 2. What to Split vs What to Keep Flat (Mandatory Step 2 Blueprint)

Present a clear 4-category plan to the user **before** generating layers:

| Category | Split? | What Goes Here | Examples Across Scenes |
| --- | --- | --- | --- |
| **1. Backwall (`backwall.png`)** | **Keep flat (不拆)** | Distant walls, windows, sky, bookshelves, wallpaper, flat wall frames, curtains | Fireplace room bookshelves & wallpaper; full-width snowy French window; NYC night skyline |
| **2. Floor (`floor.png`)** | **Keep flat (不拆)** | Floorboards, rugs, flat snow ground, roads, sidewalks | Wooden floor + crimson rug; cozy parlor floor; flat snowy street & crosswalk |
| **3. 1 Hero 3D Centerpiece** | **True 3D Box (必拆 1 个核心三维立体)** | The single strongest visual anchor in the scene, built with real 3D depth (`frontTex`, `sideTex`, `topTex`/`roofTex`) + small decor cards mounted on/around it | **Feast**: 3D round banquet table + cake/candles on top<br>**Movie**: 3D green velvet sofa + pillows/cat/blanket + 3D cabinet<br>**City**: 3D Macy's department store + 3 rooftop toy layers<br>**Hearth**: 3D pink-brick fireplace + mantel garlands/stockings/lanterns |
| **4. Standee Cutouts (`5–9` cards)** | **Split into 3 depth rows (必拆立牌)** | Standalone people, animals, Christmas trees, chairs, side tables, gift piles, baskets, streetlamps, vehicles | `Back (stackLayer: 2)`: trees, tall lamps, firewood basket<br>`Mid (stackLayer: 1)`: rocking chair, gifts, bus/taxis<br>`Front (stackLayer: 0)`: coffee table, dogs/cats, shoppers |

### Decision Rule: Should an Object Be Split Out?
- **YES (Split as standee)** if it has clear foreground/midground depth separation, sits on the floor/table/roof, or creates satisfying parallax when orbiting the 3D card.
- **NO (Keep on backwall/floor)** if it is flat wall decor (wallpaper, distant buildings, recessed bookshelves, flat rug patterns, flat snow/road surfaces) or tiny cluttered micro-items that would look messy as thin floating cards.

---

## 3. Generation & Cutout Quality Rules
1. **Strict Style Lock**: Never change the user's illustration style (e.g., never turn warm gouache into glossy 3D render or thick black-outline cartoon).
2. **100% Intact Figures**: Never scissor-crop a character, chair, tree, or dog that was partially occluded in the original art—always ask `image-generator` to complete the missing edge/limbs on a pure `#FFFFFF` background.
3. **Avoid Concurrent Rate Limits**: Generate sprite sheets sequentially or in pairs of 2 max so image generation doesn't hit 503 capacity errors.
4. **Clean Alpha, Interior Holes & Integrity Audit Gate (Mandatory)**:
   - Flood-fill remove outer `#FFFFFF` background (preserving interior whites like snowflakes, mugs, white fur).
   - Run `python3 scripts/audit-cutouts.py assets/templates/<id>` on every cutout PNG before 3D assembly:
     - **Zero stray fragments**: Delete disconnected alpha islands (`STRAY_FRAGMENTS`) caused by neighboring items in a sprite sheet.
     - **Punch open-frame interior white**: Clear trapped `#FFFFFF` gaps between table legs, chair slats/rungs, or lantern frames (`INTERIOR_WHITE_HOLES`) while preserving white painted surfaces (snowflakes, plates, mugs).
     - **Zero half-cut figures**: If any cutout flags `POSSIBLE_FLAT_CROP` or visually shows a truncated body/edge, regenerate it intact via `image-generator` instead of shipping a clipped piece.
   - Tightly crop the transparent bounding box (`im.getbbox()`) so the bottom pixel row is the exact floor contact line (`y = 0`).
5. **Natural Parallax**: Give standees subtle alternating yaw (`restRotY` between `-0.42` and `+0.48` rad) instead of rigid flat `0` angles.
