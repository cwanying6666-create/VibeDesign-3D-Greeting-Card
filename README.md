# VibeDesign · 3D Greeting Card（3D 立体贺卡生成 Skill）

把你喜欢的任意一张平面插画（圣诞、新年、生日、纪念日等）——或者**哪怕没有现成图片，直接选 1 款内置经典绘本风格 + 一句话描述画面**——通过 **5 阶段透明引导流程**，直接生成 **1 个开箱即用的独立 3D 立体贺卡 HTML**。

## 效果亮点
- **有图无图都能做**：支持直接喂入现成插画；若没有原图，内置 **3 款经典视觉风格参考**（暖杏绘本水粉风 / 复古暖灯居家风 / 浓彩童话街景风），提供提示词即可帮你先生成高审美原画再拆层做 3D
- **实体拆信仪式感**：酒红玫瑰火漆信封 → 点击「拆开信封」（静音）→ 向上轻掀烫金封面 → 3D 分层纸艺展开 + 暖光渐亮 + 音乐从头响起
- **真 3D 立体层次**：每张贺卡必含 **1 个核心真 3D 凸出主角**（如壁炉、圆桌、沙发、大楼）+ 5–9 张完整补全的前/中/后三层立牌
- **锁定高审美视觉**：内置棉纸纹理、固定橄榄绿 + 烫金双细线内边框、站酷小薇体 + `Mountains of Christmas` 烫金字、3 款烫金封面框与 3 首精选配乐
- **自动化质检防翻车**：内置 `audit-cutouts.py` 自动排查碎点、桌腿白洞与半截残图，交付前全项 P0 自检
- **一键上线 + 复古二维码海报**：部署上线后自动调用 `generate-poster.py`，生成 `900 × 1200 px` 复古明信片风格二维码海报（含定制封面、火漆信封、雪花邮戳与锯齿邮票二维码），扫码即拆信

## 安装方法
将本仓库克隆到你的 AI Agent 全局技能目录即可：
- **Antigravity**：
  ```bash
  git clone https://github.com/cwanying6666-create/VibeDesign-3D-Greeting-Card.git ~/.gemini/config/skills/VibeDesign-3D-Greeting-Card
  ```
- **Claude Code / Cursor**：
  ```bash
  git clone https://github.com/cwanying6666-create/VibeDesign-3D-Greeting-Card.git ~/.claude/skills/VibeDesign-3D-Greeting-Card
  ```

## 一句话调用示例
把你的插画直接发给 Agent（或直接描述画面），然后说：
- 「调用 `vibedesign-3d-greeting-card`，用这张图给我做一张 3D 圣诞立体贺卡」
- 「用 `vibedesign-3d-greeting-card` 把这张生日蛋糕插画做成一张送给小红的 3D 立体贺卡」
- 「用 `vibedesign-3d-greeting-card` 帮我做一张新年贺卡，我想换上自己上传的封面图和语音祝福」
- 「我没有现成图片，调用 `vibedesign-3d-greeting-card`，参考暖杏绘本水粉风格，帮我画一张两只柯基在壁炉前拆礼物的圣诞立体贺卡」
