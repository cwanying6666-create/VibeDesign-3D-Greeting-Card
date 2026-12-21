# Nano Banana（`image-generator`）锁画风提示词模板（`prompts.md`）

> 调用 `image-generator` 时直接套用以下 6 套模板，把 `<...>` 替换为当前场景的具体描述，确保 100% 沿用参考画风与笔触、零风格漂移、零残影。每次最多并行 2 个调用，避免触发并发限流。

---

## 模板 0 · 无原图时参考 3 款视觉风格生成 `3:4` 原始插画（Stage 1 路径 B）
当用户没有现成图片时，将其选定的 `resources/style-refs/style_feast.jpg` / `style_movie.jpg` / `style_city.jpg` 作为严格视觉风格参考，结合用户提示词一步生成适合 3D 拆层的标准 `3:4` 竖版无水印原画：
```text
Using <STYLE_REF_PATH> as the STRICT visual art style reference (match its EXACT hand-painted gouache/pastel brushwork, grain texture, warm storybook lighting, and vintage festive color palette — do NOT switch to 3D CGI, anime, or heavy black outlines), illustrate a 3:4 PORTRAIT (768x1024) pop-up-card-ready scene depicting: <USER_SCENE_PROMPT>.

COMPOSITION FOR 3D POP-UP LAYERING:
- Flat, straight-on frontal stage perspective (slight cozy tabletop/room depth, NOT extreme fisheye or top-down).
- Clear continuous back wall or night sky backdrop behind the scene.
- Clear floor, rug, or snowy ground surface at the bottom.
- One clear, prominent central hero structure or furniture centerpiece (<CENTRAL_HERO_HINT>, e.g., round dining table, velvet sofa, brick fireplace, or festive storefront building) suitable to become a true 3D volumetric centerpiece.
- 5 to 8 distinct, non-overlapping storybook characters, pets, trees, or props arranged cleanly in foreground, midground, and background so they can be layered into a 3D paper pop-up card.
- ZERO text, ZERO borders, ZERO watermarks or signatures anywhere.
```

---

## 模板 1 · 标准 `3:4` 竖版无水印封面规范化（Stage 1）
```text
Normalize <REFERENCE_IMAGE_PATH> into a clean 3:4 PORTRAIT illustration (vertical orientation matching 768x1024) with ZERO watermark or signature text anywhere.
Keep the EXACT brushwork, texture, lighting, and color palette of the reference illustration.
Seamlessly extend the top and/or bottom margins in the same hand-painted style so all main subjects sit comfortably centered with zero cropping.
```

---

## 模板 2 · 纯净 `4:3` 背景墙去前景重绘（`backwall.png`）
```text
Generate a clean, flat, straight-on vertical backwall illustration matching the EXACT brushwork, color palette, and texture of <REFERENCE_IMAGE_PATH>.
Keep the FULL background wall intact from left to right: <LIST_BACKGROUND_ELEMENTS>.
CRITICAL REMOVALS: Completely remove all foreground and midground subjects (<LIST_REMOVED_OBJECTS>), including any 3D hero object (<HERO_3D_OBJECT>) that will be built separately in 3D.
Ensure clean, continuous wall paneling/baseboards straight across the bottom edge with zero ghost edges, zero lanterns/props overlapping the 3D hero zone, and zero text watermarks. Landscape 4:3 ratio.
```

---

## 模板 3 · 纯净 `4:3` 平面地板 / 地毯 / 雪地（`floor.png`）
```text
Generate a clean, flat, top-down / orthographic floor texture matching the EXACT illustration style and colors of <REFERENCE_IMAGE_PATH>.
Show <DESCRIBE_FLOOR_AND_RUG_OR_SNOW_ROAD>.
CRITICAL: Completely empty flat floor surface ONLY — zero furniture, zero characters, zero pets, zero gifts, zero cast shadows, zero text or watermark. Landscape 4:3 ratio.
```

---

## 模板 4 · 3D 主角正立面贴图（`hero_front.png`）
```text
Using <REFERENCE_IMAGE_PATH> as the STRICT art style reference (identical brushwork, colors, and texture — do NOT change style or add black outlines), generate a flat, straight-on orthographic front elevation of ONLY <HERO_3D_OBJECT>, filling the ENTIRE image rectangle edge-to-edge with zero outer margin:
<LIST_FRONT_FACE_DETAILS>
CRITICAL: Flat texture-map view filling 100% edge-to-edge. Do NOT include any surrounding room walls, floor, props above the top ledge, or adjacent furniture.
```

---

## 模板 5 · 纯白底完整贴纸立牌表（2–4 件一组）
```text
Using <REFERENCE_IMAGE_PATH> as the STRICT art style reference (identical brushwork, colors, and texture — NO style change, NO black outlines unless in original), create a clean <N>-item cutout sprite sheet on a PURE SOLID WHITE (#FFFFFF) background with generous white space separating every item so they NEVER touch:

1. <POSITION>: Complete, 100% intact <ITEM_1> (complete any occluded limbs, edges, or base — never cropped!).
2. <POSITION>: Complete, 100% intact <ITEM_2>.
3. <POSITION>: Complete, 100% intact <ITEM_3>.

Pure flat #FFFFFF white background everywhere around the isolated items, NO cast shadows on the white background, NO borders, NO text.
```
