# Standalone 3D Pop-Up Card Architecture

## Starter Card Layout (`resources/starter-card/`)
Each generated card is a clean, self-contained static HTML folder—no editor UI, no backend database:
- `index.html`: Lightweight standalone card viewer (~45 lines).
- `card.css`: Full-screen responsive stage, sealed-envelope top heading, pine-green `拆开信封` pill, frameless `↑ 向上轻掀封面` hint, and floating music toggle.
- `js/card-config.js`: **Single declarative config file** holding greeting text, cover frame, music track, 1 mandatory 3D centerpiece (`building` / `table` / `sofa`), and `standees[]`.
- `js/card-app.js`: Standalone 3D viewer runtime:
  - Default load: wax-sealed burgundy linen envelope → click「拆开信封」→ card slides out with gentle breathing micro-lift → upward swipe or tap opens cover → 3D pop-up unfolds + warm interior lamp glows + music starts from `0:00`!
  - Local QA shortcut: append `?open=1` to open directly in the unfolded 3D view for fast visual layout tuning.
- `js/book.js`: Hinged 3D card geometry (`CARD_W`, `CARD_D`) with **fixed built-in double pinstripe inner border** (olive-green `#536f3b` + hot-stamped gold-foil `#b88c42` + 8-point foil stars flanking the greeting — enabled automatically for every card!).
- `js/scene.js`, `js/envelope.js`, `js/mail-motion.js`, `js/paper.js`: Core 3D pop-up fold kinematics, volumetric centerpiece builders, and wax-seal unboxing choreography.

## Audio & Mobile Rules (Built Into `card-app.js`)
- **Pure native `<audio>`**: Never route through `AudioContext` (avoids iOS Safari & WeChat silent-mute bugs).
- **Exact timing**: Silent muted unlock happens on「拆开信封」and cover `pointerdown`; music plays **only** when the card cover opens (`openCover()`), never during envelope unsealing.
- **Mobile GPU budget**: `<= 860px` automatically caps `pixelRatio` at `1.75` and shadow map at `1024×1024` (`2` and `2048×2048` on desktop).
- **Font preload**: Awaits `document.fonts.load('400 48px "Mountains of Christmas"')` & `700 66px` before painting the inner greeting canvas.
