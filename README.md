# 大漆浮韵 · Lacquer Fan Studio

An interactive Chinese lacquer fan (非遗漆扇) studio built with **TypeScript 7**, **Vite 8**, **WebGL2**, **Canvas 2D**, and **Web Audio**.

Live demo: [https://microphilosophy-r.github.io/Lacquer-fan/](https://microphilosophy-r.github.io/Lacquer-fan/)

## Features

- **Three-Step Single-Canvas Studio (Zero-Scroll Desktop)**:
  - **Step 1 · Marble**: Centered dark stoneware basin with 5 illustrated vertical tools on the right (below the canvas on mobile): dropper (live-tinted droplet), bamboo stylus, 5-tine comb, vortex rod, and wave paddle.
  - **Step 2 · Fan**: The same central stage transitions to the blank fan, with 3 animated fan silhouette cards (`Round`, `Folding`, `Begonia`) and vermilion chop seal options.
  - **Step 3 · Dip**: 4 animated dipping technique cards (`Straight`, `Z-Sway`, `Rotate`, `Diagonal`) preview both the immersion motion and expected pattern, paired with an animated trajectory overlay and a live mini-basin thumbnail showing real-time film depletion.
- **Zero-blur Analytic Marbling (WebGL2, `1024 × 1024`, 4× RGSS)**: Instead of repeatedly resampling raster grids (which blurs pigment boundaries), every action is stored in an `RGBA32F` operation log and traced backward per subpixel sample.
  - **Lu & Jaffer (*Mathematical Marbling*, IEEE CG&A 2012)**: closed-form area-preserving drops, exponential stylus tines, and 5-tine bamboo comb rakes.
  - **Lamb-Oseen Viscous Vortex**: strictly area-preserving rotational swirl with continuous core velocity.
  - **Sinusoidal Water Wave**: area-preserving basin rocking wave tool.
  - **Hydrographic Immersion & Film Depletion (Zhang et al., SIGGRAPH 2015)**: dipping maps fan SDF coordinates onto the water surface and depletes the water film analytically inside the immersed silhouette. Remaining lacquer can still be stirred, swirled, or re-dipped.
  - Automatic CPU analytic fallback when WebGL2 is unavailable.
- **Traditional Craft Details**:
  - 10 mineral lacquer pigments including **Gold Leaf (`泥金`)**, whose metallic flecks flow in pigment-local coordinates.
  - 4 curated presets: **Landscape (`千里江山`)**, **Sunset (`丹霞落日`)**, **Ink Rain (`水墨烟雨`)**, **Porcelain (`青花瓷韵`)**.
  - 3 fan silhouettes (**Round / 团扇**, **Folding / 折扇**, **Begonia / 海棠扇**) with matching SDF contours, Xuan-paper fiber texture, handle/tassel, 16 bamboo ribs, and vermilion chop seals.
  - 4 dipping techniques (**Straight**, **Sway**, **Rotate**, **Diagonal**) plus immersion depth control (`35%–100%`) for unpainted whitespace.
- **Modern Bilingual UX**: Live **中文 / EN** switching, Undo (`Ctrl+Z`) & Redo (`Ctrl+Shift+Z`), Fullscreen toggle, optional Web Audio sound effects, and `1536 × 1536` PNG gallery export.

## Architecture

```text
├── index.html                  # Vite entry HTML
├── public/seal.svg             # Carved vermilion seal favicon & brand mark
├── src/
│   ├── model.ts                # Constants, types, pigment palette, pure helpers
│   ├── geometry.ts             # Analytic fan SDFs, polar begonia contour, dip mappings
│   ├── marbling.ts             # Pure op builders, CPU tracer, preset generators
│   ├── gl.ts                   # WebGL2 RGBA32F backward-homeomorphism renderer & overflow bake
│   ├── fan.ts                  # Xuan-paper grain, fan geometry, seal, 1536px PNG export
│   ├── sound.ts                # Lightweight Web Audio drop & immersion synthesizer
│   ├── language.ts             # Bilingual zh / en dictionary & persistence
│   ├── main.ts                 # UI orchestration, pointer strokes, undo/redo, overlay
│   └── style.css               # OKLCH Jiangnan workshop styling
├── scripts/standalone.mjs      # Packs dist/ into a single offline HTML file
├── tests/                      # Native Node.js regression tests (geometry, marbling, i18n)
└── .github/workflows/pages.yml # Automated test & GitHub Pages deployment
```

## Development

Requires **Node.js 24+** (or Node 22.18+ for native TypeScript stripping in `node --test`).

```sh
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript verification (`tsc --noEmit`) |
| `npm test` | Run geometry, marbling physics, and i18n tests |
| `npm run build` | Typecheck and build production bundle to `dist/` |
| `npm run build:pages` | Build GitHub Pages edition at `/Lacquer-fan/` in `output/pages/` |
| `npm run standalone` | Pack `dist/` into single-file `output/lacquer_fan.html` |
