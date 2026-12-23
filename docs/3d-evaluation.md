# 3D Model Integration Evaluation · Lacquer Fan Studio

**Date checked:** 2026-12-22

## 1. Verdict

**Feasible and low-risk on the web.** The existing 2D Lacquer Fan Studio already renders both the marbling basin and the finished fan artwork into `1024 × 1024` HTML canvases using an analytic WebGL2 `RGBA32F` backward-homeomorphism engine. Those canvases can be bound directly as live `THREE.CanvasTexture`s onto 3D geometry with zero loss of marbling sharpness. The analytic marbling simulation stays 2D and exact, while Three.js handles the 3D basin, lighting, clearcoat reflections, fan tilt/immersion animation, and external glTF/GLB model import/export.

## 2. Web 3D Engine Comparison

| Engine / Tool | License | Cost | Typical Web Bundle (gzip) | Web Integration & Fit |
| --- | --- | --- | --- | --- |
| **Three.js** | MIT | Free (no royalties or seats) | ~150–200 KB (measured below) | Best fit: native ES module for Vite, strong TypeScript types, `GLTFLoader`/`GLTFExporter`, `RoomEnvironment`, direct `CanvasTexture` bridge, WebGPURenderer path. |
| **Babylon.js** | Apache-2.0 | Free | ~500 KB–1 MB+ (approx., verify per tree-shake) | Strong engine with built-in Inspector and physics, but noticeably heavier than needed for a single-basin studio. |
| **PlayCanvas** | Engine MIT; Cloud Editor frontend MIT | Engine free & self-hostable; hosted cloud editor: Free ($0, public, 1 GB), Personal ($15/mo, private, 10 GB), Org ($50/seat/mo, 50 GB) *(checked 2026-12-22 via playcanvas.com)* | ~300–500 KB (approx., verify) | Good WebGL/WebGPU performance if you want a visual cloud editor, though unnecessary overhead for a pure code-driven Vite app. |
| **`<model-viewer>`** | Apache-2.0 | Free | Small wrapper (bundles Three.js under the hood) | Display-only viewer for static/animated glTF assets; no custom raycast marbling interaction or procedural dip choreography. |
| **Unity WebGL** | Proprietary | Personal: free under $200k USD trailing 12-mo revenue/funding; Pro: $2,310/seat/yr prepaid ($210/mo annual commitment); Enterprise: custom at $25M+ *(Runtime Fee canceled; checked 2026-12-22 via unity.com & press summaries)* | Multi-MB (WASM + engine runtime) | Slow cold start, weak mobile browser memory/stability, awkward bridge to the existing TS/WebGL2 marbling engine. |
| **Godot 4 Web Export** | MIT | Free | ~8–10 MB+ compressed WASM (approx., verify) | Threaded exports require `COOP`/`COEP` headers, which GitHub Pages cannot set; heavy runtime for a lightweight web studio. |
| **Unreal Engine** | Proprietary (Source-available) | Free upfront; 5% royalty on lifetime gross revenue over $1M USD/product (waived on Epic Games Store) *(checked 2026-12-22 via unrealengine.com)* | Not viable for lightweight web | Official native HTML5/WebGL export was removed after UE 4.24; UE5 targets rely on experimental WASM/WebGPU source builds or cloud Pixel Streaming. |

## 3. Recommendation

Use **Three.js** (`0.188.x` with `@types/three`).

- **Permissive & zero cost:** MIT license, compatible with the static GitHub Pages deployment.
- **Minimal footprint:** Tree-shakes cleanly with Vite 8 and keeps total JS payload small.
- **Ecosystem fit:** First-class TypeScript types, official `OrbitControls`, `RoomEnvironment`, `GLTFLoader`, and `GLTFExporter` addons, plus an active `WebGPURenderer` migration path when broader browser support arrives.
- **Zero rewrite of marbling math:** Reuses `src/model.ts`, `src/geometry.ts`, `src/marbling.ts`, `src/gl.ts`, and `src/fan.ts` verbatim.

## 4. 3D Model Assets (glTF / GLB)

`glTF 2.0` / binary `.glb` is the standard web interchange format.

- **Procedural (implemented in `demo-3d/fanMesh.ts`):** **$0**. Builds round, begonia, and folding fan silhouettes from the exact analytic contours used in the 2D SDF shader, plus lacquer basin, rim, handle, tassel, and 17 folding ribs.
- **CC0 / CC-BY Libraries (Poly Haven, Sketchfab):** **$0**, verify attribution/commercial license per asset (great for studio props like wooden tables, bowls, stands).
- **Commissioned Custom Fan / Workshop Model:** **~$50–$500+ freelance range** *(approx., verify per artist/detail level)* depending on sculpted bamboo ribs, silk tassel physics bones, and PBR texture sets.

### Authoring Rules for Imported `.glb` Fan Models

- Name the painted paper mesh or its material to match `/face|fan|canvas|paper/i` (recommended: `FanFace`).
- Unwrap **UV0** onto the square `[0, 1] × [0, 1]` layout matching the 2D fan canvas (the demo assigns a `flipY = false` `CanvasTexture` automatically to matching meshes that carry a `uv` attribute).
- Compress geometry with **Draco** or **meshopt** and keep textures downsized; target **< 2 MB** per `.glb` asset for fast web delivery.

## 5. Integration Architecture

```mermaid
flowchart LR
  A["Marbling WebGL2 Engine<br/>(src/gl.ts · RGBA32F)"] --> B["waterCanvas (1024×1024)"]
  A --> C["fanLayerCanvas (1024×1024)"]
  C --> D["renderFanToContext<br/>(paper grain + seal)"]
  D --> E["faceCanvas (1024×1024)"]
  B --> F["THREE.CanvasTexture<br/>(waterTex)"]
  E --> G["THREE.CanvasTexture<br/>(faceTex / faceTexGltf)"]
  F --> H["Three.js WebGL2 Scene<br/>(basin + lighting + orbit)"]
  G --> H
```

- **Two WebGL2 contexts:** One offscreen WebGL2 context runs the existing analytic marbling shaders; the second drives Three.js. Both run cleanly in modern desktop and mobile browsers (browsers typically allow 8–16 simultaneous contexts).
- **Per-frame upload cost:** `waterTex.needsUpdate = true` and `faceTex.needsUpdate = true` are flagged only when content changes (pointer input, preset switch, or during the dip animation). Idle frames perform **zero** texture uploads.

## 6. Measured Results

- **Production build (`npm run build:3d` → `output/3d/`, Vite 8.4.5, 2026-12-22):**
  - `assets/index-DYqTJdkJ.js`: `764,501` bytes raw (`764.50 kB`) / **`194,116` bytes gzip** (`zlib.gzipSync`; Vite reports `195.57 kB` decimal)
  - `assets/index-CXP8E4Rf.css`: `5,538` bytes raw (`5.53 kB`) / **`1,862` bytes gzip** (`1.86 kB`)
  - `index.html`: `5.08 kB` raw / **`1.76 kB` gzip**
- **Browser verification:** Tested in headless Chromium via built-in browser view at `http://localhost:5180/` (0 console errors). Verified initial `landscape` basin + 3D round fan render, clicking water in Drop mode (`朱砂 Cinnabar`), full dip choreography (approach → far-edge-first immersion → lift with pattern transfer and basin film depletion), and live rebuilding across Round, Fold, and Begonia shapes.

## 7. Risks & Next Steps

1. **Mobile GPU & fill rate:** `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` caps DPR; lower shadow map size or marbling preview resolution during drag if profiling reveals frame drops on older phones.
2. **Folding-fan pleat geometry:** The demo currently uses a flat extruded sector with 17 bamboo ribs. Adding alternating sinusoidal Z-displacement along the 16 fold lines will create realistic pleated silk/paper shading.
3. **Single WebGL2 context (future optimization):** Rendering the marbling shaders straight into Three.js `WebGLRenderTarget`s eliminates the `drawImage` + `CanvasTexture` upload hop during dipping.
4. **Deployment:** Add `npm run build:3d` into `.github/workflows/pages.yml` (e.g., publishing `output/3d/` at `/Lacquer-fan/3d/`) when ready to ship alongside the 2D studio. *(Workflow intentionally left untouched for this demo.)*
