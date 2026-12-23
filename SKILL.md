---
name: vibedesign-3d-greeting-card
description: >-
  Turn any flat 2D illustration—or generate a fresh 3:4 illustration from a
  user's text prompt styled after 3 built-in visual style references—into a
  standalone, ready-to-send 3D pop-up greeting card HTML (Christmas, New Year,
  Birthday, Anniversary, etc.) with strict step-by-step user checkpoints,
  locked paper-craft aesthetic tokens, 1 mandatory 3D volumetric centerpiece,
  automated cutout integrity audit, custom greeting/font/music/cover,
  wax-sealed envelope unboxing, and automatic vintage postcard QR share poster
  generation upon deployment. Use when the user feeds an illustration or
  describes a scene they want turned into a standalone 3D electronic pop-up
  greeting card.
---

# VibeDesign · 3D Greeting Card（`vibedesign-3d-greeting-card`）

将任意一张平面插画，按**严格的纸艺拆层规范 + 锁定视觉模板 + 分步确认工作流**，制作成 **1 个开箱即用的独立 3D 立体贺卡 HTML**（`index.html` + `assets/`），而非复杂的 DIY 编辑网站。

打开成品后，收件人将经历完整的实体拆信仪式：
**酒红玫瑰火漆信封 → 点击「拆开信封」（静音）→ 向上轻掀烫金封面 → 3D 分层纸艺展开 + 暖光亮起 + 配乐从头响起 + 固定橄榄绿/烫金双细线内页边框与烫金寄语。**

---

## 核心资源与按需查阅文档（Progressive Disclosure）

执行对应阶段前，先读取对应文档，不要凭记忆猜测坐标或提示词：

| 文件 | 用途 | 何时读取 |
| --- | --- | --- |
| [resources/starter-card/](./resources/starter-card/) | 锁定视觉与交互的单卡模板（`index.html`、`card.css`、`card-app.js`、`card-config.js`、3D 引擎、玫瑰火漆、3 款烫金封面、3 首 `.m4a` 配乐） | Stage 3 组装前 |
| [resources/style-refs/](./resources/style-refs/) | 3 款经典视觉风格参考图（`style_feast.jpg` 暖杏绘本水粉 / `style_movie.jpg` 复古暖灯居家 / `style_city.jpg` 浓彩童话街景），供无原图时锁画风生图 | Stage 1（用户无原图时） |
| [references/prompts.md](./references/prompts.md) | 6 套已验证的 Nano Banana 锁画风生图 / 扩图 / 拆层 / 3D 立面 / 贴纸表提示词模板 | Stage 1 & Stage 3 |
| [references/centerpieces.md](./references/centerpieces.md) | 4 套锁定 3D 主角骨架与安全坐标区（壁炉/建筑盒、圆桌、沙发/柜子、三层立牌网格） | Stage 2 & Stage 3 |
| [references/asset-pipeline.md](./references/asset-pipeline.md) | 标准尺寸、拆层判断标准与无损抠图规范 | Stage 1–3 |
| [references/checklist.md](./references/checklist.md) | **P0 阻断门禁 + P1 体验校验清单**（交付前必须逐条通过） | Stage 3 & Stage 4a |
| [scripts/fetch-assets.py](./scripts/fetch-assets.py) | 首次运行自动补齐图片/配乐资源（当通过小红书 Red Skill 等仅保留文本的平台安装时自动从 GitHub 拉取） | 首次运行 Stage 1 路径 B 或 Stage 3 前 |
| [scripts/audit-cutouts.py](./scripts/audit-cutouts.py) | 自动化贴纸质检脚本（碎点 / 内部白洞 / 边缘截断） | Stage 3 必跑 |
| [scripts/build-web.py](./scripts/build-web.py) | 按需 WebP + 64kbps AAC 极限压缩脚本 | Stage 5（仅用户确认发布时） |
| [scripts/generate-poster.py](./scripts/generate-poster.py) | 复古圣诞明信片风格二维码海报生成器（`900 × 1200 px` 纯离线本地渲染） | Stage 5（部署出链接后自动生成） |

---

## 硬约束 / 绝对禁令（Anti-Slop Hard Constraints）

1. **禁止跳步与黑盒生成**：严格按「一次只走一个确认门禁」推进，**绝对不要把 Stage 1（画幅检查）和 Stage 2（拆层方案）合并在同一条回复里**。
2. **锁定视觉系统，禁止自由发挥改样式**：
   - 保留固定棉纸底色（`#f8f3e8`）、松针绿按钮（`#1f392a`）、酒红火漆信封与**全局固定橄榄绿 + 烫金双细线内边框**（`book.js` 默认开启）。
   - **禁止**在贺卡 UI 或寄语里添加 Emoji。
   - **禁止**随意修改 `book.js`、`scene.js`、`card-app.js`、`card.css` 的核心布局，新贺卡只需拷贝模板并填写 `js/card-config.js`。
3. **严格锁定原画风格**：生成背景墙、地面、3D 盒体与贴纸时，必须 100% 沿用用户原图的笔触与色彩，严禁擅自改成 3D 渲染风或粗黑描边卡通风。
4. **每个场景必选 1 个真 3D 立体主角**：绝不做全平面贴纸贺卡；必须挑选视觉中心做成真 3D 体积（`building` / `table` / `sofa`），并彻底清除背景墙上对应的旧 2D 残影。
5. **严禁残缺剪裁**：凡在原图中被遮挡的人物、动物、家具或树，必须用 `image-generator` 在纯白底上补全完整，绝不剪半截凑数。
6. **迭代期只做本地预览，禁止提前部署上线**：本地起 `python3 -m http.server` 验证即可；只有用户明确确认完工并要求上线时，才执行 Stage 5 压缩与发布。

---

## 5 阶段引导工作流（一步一确认）

### Stage 1 · 视觉底图准备与标准画幅检查（Gate 1 — 单独确认）
> **首次资源检查**：如果本 Skill 是通过小红书 Red Skill 等纯文本渠道安装的，本地可能缺少 `resources/` 下的图片与配乐文件。首次执行 Stage 1（路径 B）或 Stage 3 前，先运行一次 `python3 scripts/fetch-assets.py`（全存在时自动跳过，缺失时自动从官方 GitHub 仓库补齐）。

先判断用户是否已经提供了现成插画，按以下两条路径二选一执行，**在此停住等待用户确认后，再进入 Stage 2**（暂不输出拆层方案）：

- **路径 A · 用户已提供原图**：
  1. 检测用户上传原图的像素尺寸、宽高比以及是否存在角落水印。
  2. 对照双标准规格：
     - 封面原图 `assets/scene/original.jpg`：**`3:4` 竖版（`768 × 1024`）**，无水印
     - 3D 内页背景墙 & 地面 `backwall.png` / `floor.png`：**`4:3` 横版（`~1280 × 960`）**
  3. 向用户汇报检测结果和扩图/去水印建议，等待用户确认。
- **路径 B · 用户没有现成图片（按 3 款经典视觉风格生图）**：
  1. 向用户介绍 Skill 内置的 **3 款视觉风格参考**（位于 [resources/style-refs/](./resources/style-refs/)），让用户**选 1 款风格 + 给出想要的画面提示词**（节日主题、角色、场景元素等）：
     - **风格 1 · 暖杏绘本水粉风**（`style_feast.jpg`）：温暖奶油杏色墙面、柔和手绘水粉笔触，适合圆桌聚餐、生日蛋糕、小动物派对等温馨近景；
     - **风格 2 · 复古暖灯居家风**（`style_movie.jpg`）：浓暖油画棒质感、暗绿与暖红撞色、窗外飘雪配室内暖灯，适合客厅沙发、壁炉、宠物居家场景；
     - **风格 3 · 浓彩童话街景风**（`style_city.jpg`）：复古冬夜深蓝星空与暖黄灯火、丰富细节建筑立面，适合百货大楼、圣诞集市、冬日小镇街景。
  2. 用户选定风格并提供画面提示词后，以对应的 `resources/style-refs/style_*.jpg` 作为**严格画风参考图**，套用 [references/prompts.md](./references/prompts.md) 的**模板 0**，直接生成标准 **`3:4` 竖版无水印插画**（构图天然包含清晰的背景墙、地面、1 个居中视觉主角及可拆分的立牌元素）。
  3. 将生成的插画展示给用户确认（若不满意可按反馈微调重生成）；用户确认满意后，即作为本卡 `original.jpg` 进入 Stage 2。

### Stage 2 · 图层拆分方案与 3D 主角确认（Gate 2 — 单独确认）
待 Stage 1 确认并完成 `3:4` 封面规范化后，读取 [references/centerpieces.md](./references/centerpieces.md)，向用户输出简洁的 **4 类拆层蓝图** 并等待确认：
1. **背景墙（不拆）**：远景墙面、窗户、书架、壁纸、天空等平面背景
2. **地面（不拆）**：木地板、地毯、平雪地、马路等平整底面
3. **核心 3D 立体主角（必选 1 个）**：明确挑出视觉中心做成真 3D 盒体/家具，其上小摆件作为独立立牌叠放
4. **独立立牌卡片（5–9 张）**：按 `后排 (stackLayer: 2)` / `中排 (stackLayer: 1)` / `前排 (stackLayer: 0)` 分三层列出

### Stage 3 & 4a · 素材生成、P0 质检与默认单卡即时预览（Gate 3）
待 Stage 2 确认后，一口气完成以下动作，**直接把默认配置的可运行单卡 HTML 端到用户面前看效果**：
1. 参照 [references/prompts.md](./references/prompts.md) 分批（每次最多 2 个并发，防限流）生成纯净 `backwall.png`、`floor.png`、3D 主角贴图与纯 `#FFFFFF` 完整贴纸表。
2. 提取透明 RGBA PNG，清白边、镂空桌腿/椅背等封闭区域内部白洞、底边紧贴 `y = 0`。
3. **必跑自动质检**：执行 `python3 scripts/audit-cutouts.py <scene目录>` 并用 `read_file` 目视复核所有告警项，修到零碎点、零截断、背景墙零旧 2D 残影。
4. 拷贝 [resources/starter-card/](./resources/starter-card/)，仅填写 `js/card-config.js`（默认称谓 `Dear`、默认寄语 `Merry Christmas`、默认站酷小薇体 + `Mountains of Christmas`、默认红金条纹封面、默认 `Deck the Halls` 配乐）；**摆放所有立牌时必须保持角度微错落**（`restRotY` 在 `±0.08 ~ ±0.24` rad 间正负交错，既避免全部同一朝向呆板排队，又克制在 `|restRotY| ≤ 0.28` rad 以免侧面过偏）。
5. 启动本地预览并按 [references/checklist.md](./references/checklist.md) 跑完 **全部 P0 门禁**（含 `?open=1` 展开态与 `/` 完整拆信封态），确认 `0` 报错后向用户交付本地预览链接。

### Stage 4b · 称谓、寄语与字体确认（Gate 4 — 单独确认）
用户确认 3D 画面满意后，依次确认文字部分：
1. **称谓（`Dear ___`）**：默认仅显示 `Dear`，是否填写具体收件人
2. **寄语**：默认 `Merry Christmas`，是否改成自定义中英文祝福
3. **字体**：默认英文 `Mountains of Christmas` + 中文 **站酷小薇体（`ZCOOL XiaoWei`）**，是否保留或更换

### Stage 4c · 配乐确认（Gate 5 — 单独确认）
向用户提供精确 **4 个选项**（仅在掀开封面时从头响起，拆信期间严格静音）：
1. `Deck the Halls`（默认）
2. `We Wish You a Merry Christmas`
3. `Jingle Bells`
4. 上传你自己的音乐文件或录音（`.mp3` / `.m4a` / `.wav`）

### Stage 4d · 烫金封面框确认（Gate 6 — 单独确认）
向用户提供精确 **4 个选项**：
1. **红金条纹**（默认）
2. **星芒菱格**
3. **雪夜蓝纹**
4. **上传你自己的封面图片**：告知标准封面尺寸为 **`4:3` 横版（建议 `1024 × 768`）**；若比例不符，自动按构图重心居中裁剪并缩放至 `1024 × 768` 套用。

### Stage 5 · 压缩、部署上线与生成复古明信片二维码海报（仅用户确认完工后执行）
在 Stage 4d 完成后，简洁询问用户是否直接将这张独立贺卡部署上线；用户确认后执行：
1. 运行 [scripts/build-web.py](./scripts/build-web.py) 将图片转为 WebP、音频转为 64kbps AAC（剔除未选中的封面与配乐，体积缩减 ~80%）。
2. 将最终独立贺卡目录部署至 Vercel（或用户指定的静态托管），拿到可直接分享给收件人的线上 HTTPS 链接（无需额外打包 Skill）。
3. **自动生成复古明信片二维码海报**：执行 `python3 scripts/generate-poster.py --url "<线上链接>" --art "<卡片目录>/assets/scene/original.webp" --frame "<卡片目录>/assets/covers/<所选封面>" --out "<卡片目录>/share-poster.png"`（若使用了自定义满版封面则省略 `--frame`），用 `read_file` 目视复核海报排版无裁切/错位后，将**线上链接 + 复古明信片二维码海报图片**一并交付给用户。
