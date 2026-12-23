# 大漆浮韵 · Lacquer Fan Studio

An interactive Chinese lacquer fan (非遗漆扇) studio built with **TypeScript 7**, **Vite 8**, **WebGL2**, **Canvas 2D**, and **Web Audio**.

[Open the studio · 在线体验](https://microphilosophy-r.github.io/Lacquer-fan/) · [Download the Android APK · 安卓版下载](https://github.com/microphilosophy-R/Lacquer-fan/releases/latest)

## Install on your phone · 手机安装

| Device · 设备 | Installation · 安装方式 |
| --- | --- |
| Android 10+ | Download the signed `.apk` from the [latest release](https://github.com/microphilosophy-R/Lacquer-fan/releases/latest) and open it to install. 从[最新版](https://github.com/microphilosophy-R/Lacquer-fan/releases/latest)下载并打开签名版 `.apk` 即可安装。 |
| iPhone & iPad | Open [the studio](https://microphilosophy-r.github.io/Lacquer-fan/) in Safari and tap **Share → Add to Home Screen**. 用 Safari 打开[大漆浮韵](https://microphilosophy-r.github.io/Lacquer-fan/)，点「分享 → 添加到主屏幕」。 |
| Android PWA | Open [the studio](https://microphilosophy-r.github.io/Lacquer-fan/) in Chrome and choose **Add to Home screen → Install**. 用 Chrome 打开[大漆浮韵](https://microphilosophy-r.github.io/Lacquer-fan/)，在菜单中选择「添加到主屏幕 → 安装」。 |

For either PWA, launch the new icon while online and wait for **Ready offline**. 首次从主屏幕打开网页版时，请保持联网，直到显示「可离线使用」。

## Features

Tap **Marble**, **Fan**, or **Dip** to switch steps. After dipping, **save your PNG before going back**. Returning to Marble or Fan restores the original water pattern and clears the finished fan.

点击顶部的「调漆」「择扇」「浸染」即可切换步骤。浸染完成后，**请先保存作品再返回**。返回「调漆」或「择扇」会恢复染前水纹，并将扇面重置为素扇。

- **Three-Step Single-Canvas Studio (Zero-Scroll Desktop)**:
  - **Step 1 · Marble**: Centered dark stoneware basin with 5 illustrated vertical tools on the right (below the canvas on mobile): dropper (live-tinted droplet), bamboo stylus, 5-tine comb, vortex rod, and wave paddle.
  - **Step 2 · Fan**: The same central stage transitions to the blank fan, with 3 animated fan silhouette cards (`Round`, `Folding`, `Begonia`) and vermilion chop seal options.
  - **Step 3 · Dip**: 4 animated dipping technique cards (`Straight`, `Z-Sway`, `Rotate`, `Diagonal`) preview the motion and pattern. Tap the basin thumbnail to edit the pre-dip pattern.
- **Zero-blur Analytic Marbling (WebGL2, `1024 × 1024`, 4× RGSS)**: Instead of repeatedly resampling raster grids (which blurs pigment boundaries), every action is stored in an `RGBA32F` operation log and traced backward per subpixel sample.
  - **Lu & Jaffer (*Mathematical Marbling*, IEEE CG&A 2012)**: closed-form area-preserving drops, exponential stylus tines, and 5-tine bamboo comb rakes.
  - **Lamb-Oseen Viscous Vortex**: strictly area-preserving rotational swirl with continuous core velocity.
  - **Sinusoidal Water Wave**: area-preserving basin rocking wave tool.
  - **Hydrographic Immersion & Film Depletion (Zhang et al., SIGGRAPH 2015)**: dipping maps fan SDF coordinates onto the water surface and depletes the water film analytically inside the immersed silhouette.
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

## Take the studio offline · 离线使用

### App-produced icons · 用自己的漆扇当图标

The default launcher and web icon is rendered directly by the studio's own WebGL2 marbling engine (the **Blue Peaks · 千里江山** preset dipped onto a round fan with the **漆韵** seal). After dipping any fan, tap **Use as Icon / 设为图标** to make *your* finished lacquer fan the app icon—updating the browser favicon and iOS `apple-touch-icon` (for Safari **Share → Add to Home Screen**), or prompting Android to pin your fan as a Home Screen shortcut with zero extra permissions. You can restore the default icon anytime inside Craft Notes.

默认应用图标直接由本工坊的 WebGL2 调漆引擎实染生成（「千里江山」团扇 + 朱文「漆韵」印）。每次浸染完成后，点击「设为图标」即可将你的漆扇作品设为图标：网页与 iOS 会更新标签页图标及 `apple-touch-icon`（在 Safari「分享 → 添加到主屏幕」即可固定），安卓端会唤起系统弹窗将该漆扇固定为桌面快捷图标（零额外权限）。在「工艺说明」内可随时恢复默认图标。

### iPhone & iPad (Safari PWA)

Open [Lacquer Fan](https://microphilosophy-r.github.io/Lacquer-fan/) in Safari. Tap **Share → Add to Home Screen**, enable **Open as Web App** if offered, and tap **Add**. Open the new fan icon while online and wait for **Ready offline** beneath the title. On touch devices, **Save PNG** opens the iOS share sheet so you can save directly to Photos or Files even offline.

用 Safari 打开[大漆浮韵](https://microphilosophy-r.github.io/Lacquer-fan/)，点「分享」→「添加到主屏幕」。如有「作为网页 App 打开」选项，请开启，再点「添加」。首次从主屏幕图标打开时，请保持联网，直到标题下方显示「可离线使用」。在触屏设备上，点「保存高清 PNG」会唤起系统分享菜单，可离线存至相册或文件。

### Single file · 单文件网页版

Run `npm run standalone` and open `output/lacquer_fan.html` in any browser.

### Android · 安卓版

Zero-permission WebView host for Android 10+ (API 29+). Keep Android System WebView up to date. Works fully offline and saves 1536px PNG exports to **Pictures / Lacquer Fan**. See [Building the Android APK](docs/android.md) for SDK setup, signing, and device checks.

适用于 Android 10 及以上版本，零权限、完全离线运行，导出成品保存在「图片 / Lacquer Fan」。详见 [docs/android.md](docs/android.md)。

## Development

Requires **Node.js 24+** (or Node 22.18+ for native TypeScript stripping in `node --test`).

```sh
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript verification (`tsc --noEmit`) |
| `npm test` | Run geometry, marbling physics, i18n, and PWA/Android contract tests |
| `npm run build` | Typecheck and build production bundle to `dist/` |
| `npm run build:pages` | Build installable offline PWA at `/Lacquer-fan/` in `output/pages/` |
| `npm run preview:pages` | Serve `output/pages/` locally at `http://127.0.0.1:4179/Lacquer-fan/` |
| `npm run standalone` | Pack `dist/` into single-file `output/lacquer_fan.html` |
| `npm run icons` | Render default app icons (`pwa/icon-*.png`, `public/app-icon.png`, Android foreground PNG) via the WebGL2 engine |
| `npm run apk` | Build and sign development Android APK in `output/` (requires JDK 21 + Android SDK) |
