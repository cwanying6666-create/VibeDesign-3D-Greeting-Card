# 锁定 3D 主角骨架与安全坐标库（`centerpieces.md`）

> 像排版的固定网格一样，直接从下面 4 套已验证骨架中选型填入 `js/card-config.js`，避免 AI 凭空猜测坐标导致穿模、太小或飞出画布。

---

## 卡片物理坐标系速查
- **卡片底面范围**：`X ∈ [-2.45, +2.45]`（左负右正），`Z ∈ [-1.75, +1.35]`（后负前正，`-1.75` 紧贴背景墙，`+1.35` 靠近底部寄语区）
- **地板高度**：`Y = 0`（所有立牌底边自动对齐 `Y = 0`）
- **背景墙高度**：`Y ∈ [0, 3.65]`
- **安全三层深度带**：
  - **后排（`stackLayer: 2`）**：`Z ∈ [-1.35, -0.85]`（圣诞树、高灯、木柴篮）
  - **中排（`stackLayer: 1`）**：`Z ∈ [-0.45, +0.15]`（摇椅、人物、礼物堆、巴士/出租车）
  - **前排（`stackLayer: 0`）**：`Z ∈ [+0.35, +1.05]`（茶几、小狗/小猫、前景行人、小摆件）
- **微错落偏转角规范（关键）**：
  - **推荐范围**：`restRotY ∈ [-0.24, +0.24]` rad（约 `±5° ~ ±14°`），**绝对上限 `|restRotY| ≤ 0.28` rad（约 `16°`）**。
  - **角度错落、避免齐步走**：禁止所有立牌清一色 `restRotY: 0` 或朝向完全一致；相邻素材与前/中/后排之间应正负交错、各有轻微角度差（左侧多取 `+0.08 ~ +0.22`，右侧多取 `-0.08 ~ -0.22`，居中元素取 `±0.06 ~ ±0.12`）。
  - **偏转克制不过度**：绝不把立牌拧得过侧（超过 `±0.28` rad 会让平面纸片在正面视角显薄、失真）。

---

## 骨架 A · 凸出建筑 / 壁炉盒体（`building`）
适用：**红砖壁炉、百货大楼、圣诞小屋、店铺立面、城堡**。  
特点：从背景墙向前凸出的真 3D 长方体，顶部台面支持 `rooftopItems` 叠放立牌（如壁炉灯笼/小屋、屋顶泰迪熊/玩具火车）。

```js
building: {
  pos: [-0.08, 0, -1.56],     // 紧贴背景墙向前凸出
  width: 2.38,                // 建议 2.1 ~ 3.1
  height: 1.76,               // 建议 1.6 ~ 2.7
  depth: 0.48,                // 建议 0.45 ~ 0.85
  frontTex: './assets/scene/hero_front.png',
  sideTex: './assets/scene/hero_side.png',
  roofTex: './assets/scene/hero_top.png',
  rooftopItems: [
    // 站在 3D 盒体顶面上的独立立牌（pos 相对顶面中心）
    { src: './assets/scene/top_decor.png', height: 0.74, pos: [0, 0, 0.04], stackLayer: 0, thickness: 0.024, restRotY: 0 },
  ],
},
```

---

## 骨架 B · 中心圆桌 / 蛋糕台（`table`）
适用：**圣诞大餐、生日蛋糕派对、下午茶、年夜饭团圆桌**。  
特点：立体圆柱桌布台，桌面直接摆放蛋糕、烛台、小点心立牌，四周环绕人物/小动物立牌。

```js
table: {
  pos: [0.0, 0, -0.05],
  radius: 0.86,
  height: 0.72,
  clothTex: './assets/scene/tablecloth.png',
  items: [
    { src: './assets/scene/cake.png', height: 0.68, pos: [0, 0, 0.0], stackLayer: 1, thickness: 0.032, restRotY: 0.05 },
    { src: './assets/scene/candle.png', height: 0.52, pos: [0.16, 0, -0.46], stackLayer: 1, thickness: 0.024, restRotY: -0.18 },
  ],
},
```

---

## 骨架 C · 客厅沙发 + 边柜（`sofa` / `cabinet`）
适用：**电影之夜、居家客厅、猫狗窝在沙发上**。  
特点：3D 立体丝绒沙发 + 坐垫上叠放抱枕/猫咪卡片 + 沙发前垂落毛毯卡片。

```js
sofa: {
  pos: [0.0, 0, -0.15],
  width: 1.95,
  depth: 0.82,
  seatHeight: 0.48,
  backHeight: 0.96,
  color: '#2e5d3b',
  items: [
    { src: './assets/scene/pillow_left.png', height: 0.50, pos: [-0.46, 0, -0.02], yOffset: 0.54, stackLayer: 1, thickness: 0.022, restRotY: 0.16 },
    { src: './assets/scene/pet.png', height: 0.34, pos: [0.0, 0, 0.14], yOffset: 0.56, stackLayer: 1, thickness: 0.022, restRotY: -0.10 },
    { src: './assets/scene/blanket.png', height: 0.62, pos: [0.06, 0, 0.46], yOffset: 0.08, stackLayer: 0, thickness: 0.022, restRotY: 0.06 },
  ],
},
```

---

## 骨架 D · 标准 5–9 张立牌排布模板（`standees`）
```js
standees: [
  // 后排 (stackLayer: 2) — 大型树、高灯、背景篮筐
  { src: './assets/scene/tree.png', height: 2.45, pos: [1.75, 0, -1.04], stackLayer: 2, thickness: 0.036, restRotY: -0.16 },
  // 中排 (stackLayer: 1) — 主角家具、礼物堆、角色
  { src: './assets/scene/chair.png', height: 1.75, pos: [-1.54, 0, -0.22], stackLayer: 1, thickness: 0.036, restRotY: 0.22 },
  { src: './assets/scene/gifts.png', height: 0.72, pos: [1.56, 0, -0.02], stackLayer: 1, thickness: 0.032, restRotY: -0.20 },
  // 前排 (stackLayer: 0) — 矮茶几、小动物、前景点缀
  { src: './assets/scene/coffee_table.png', height: 0.82, pos: [-0.22, 0, 0.36], stackLayer: 0, thickness: 0.032, restRotY: 0.10 },
  { src: './assets/scene/pet_1.png', height: 0.72, pos: [0.76, 0, 0.46], stackLayer: 0, thickness: 0.030, restRotY: -0.15 },
  { src: './assets/scene/pet_2.png', height: 0.58, pos: [-0.72, 0, 0.96], stackLayer: 0, thickness: 0.028, restRotY: 0.14 },
],
```
