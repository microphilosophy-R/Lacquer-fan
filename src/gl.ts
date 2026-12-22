import {
  BASIN_NORM_RADIUS,
  DIAG_COS,
  DIAG_SIN,
  MAX_OPS,
  SIZE,
  type MarblingOp
} from './model.ts'
import { FAN_BOUNDS } from './geometry.ts'

export interface MarblingGLRenderer {
  readonly available: true
  renderWater(list: readonly MarblingOp[], count: number, hasBase: boolean, samples?: number): void
  bakeOldest(batchList: readonly MarblingOp[], hasBase: boolean): void
  uploadPrevFan(canvas: HTMLCanvasElement): void
  uploadOps(list: readonly MarblingOp[], count?: number): void
  renderDipFan(
    sourceOpsCount: number,
    hasBase: boolean,
    shapeId: number,
    styleId: number,
    depthRatio: number,
    scanProgress: number,
    samples?: number
  ): void
}

export interface MarblingGLUnavailable {
  readonly available: false
}

export type MarblingGL = MarblingGLRenderer | MarblingGLUnavailable

export function createMarblingGL(
  waterCtx: CanvasRenderingContext2D,
  fanLayerCtx: CanvasRenderingContext2D
): MarblingGL {
  const glCanvas = document.createElement('canvas')
  glCanvas.width = SIZE
  glCanvas.height = SIZE

  let gl: WebGL2RenderingContext | null = null
  try {
    gl = glCanvas.getContext('webgl2', {
      antialias: false,
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true
    })
  } catch {
    gl = null
  }

  if (!gl) {
    return { available: false }
  }

  const VERT_SRC = `#version 300 es
    void main() {
      vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
      gl_Position = vec4(pos, 0.0, 1.0);
    }
  `

  const SHARED_TRACE_GLSL = `
    precision highp float;
    precision highp int;

    const float PI = 3.14159265359;
    const float DIAG_SIN = ${DIAG_SIN.toFixed(7)};
    const float DIAG_COS = ${DIAG_COS.toFixed(7)};
    const float BASIN_RADIUS = ${BASIN_NORM_RADIUS.toFixed(4)};

    uniform float uSize;
    uniform sampler2D uOpsTex;
    uniform int uOpCount;
    uniform sampler2D uBaseTex;
    uniform int uHasBaseTex;

    uniform vec4 uRoundBounds;
    uniform vec4 uFoldBounds;
    uniform vec4 uBegoniaBounds;

    vec4 getBounds(int shapeId) {
      if (shapeId == 0) return uRoundBounds;
      if (shapeId == 1) return uFoldBounds;
      return uBegoniaBounds;
    }

    float smin(float a, float b, float k) {
      float h = max(k - abs(a - b), 0.0) / k;
      return min(a, b) - h * h * k * 0.25;
    }

    float sdfFan(vec2 p, int shapeId) {
      if (shapeId == 0) {
        return length(p - vec2(0.0, -0.125)) - 0.6953125;
      }
      if (shapeId == 1) {
        vec2 q = p - vec2(0.0, 0.7421875);
        float r = length(q);
        float angleFromUp = atan(abs(q.x), -q.y);
        float halfAngle = 1.19;
        if (angleFromUp <= halfAngle) {
          return max(r - 1.4140625, 0.515625 - r);
        }
        vec2 edge = vec2(sin(halfAngle), -cos(halfAngle));
        float t = clamp(dot(vec2(abs(q.x), q.y), edge), 0.515625, 1.4140625);
        return length(vec2(abs(q.x), q.y) - edge * t);
      }
      float cy = -0.125;
      float dL = length(p - vec2(-0.26, cy)) - 0.48;
      float dR = length(p - vec2( 0.26, cy)) - 0.48;
      float dT = length(p - vec2( 0.0, cy - 0.21)) - 0.45;
      float dB = length(p - vec2( 0.0, cy + 0.21)) - 0.45;
      return smin(smin(dL, dR, 0.14), smin(dT, dB, 0.14), 0.14);
    }

    float dipProgress(vec2 f, int shapeId, int styleId) {
      vec4 b = getBounds(shapeId);
      if (styleId == 3) {
        float s = f.x * DIAG_SIN + f.y * DIAG_COS;
        return clamp((s - b.z) / max(1e-4, b.w - b.z), 0.0, 1.0);
      }
      return clamp((f.y - b.x) / max(1e-4, b.y - b.x), 0.0, 1.0);
    }

    vec2 mapFanToWater(vec2 f, int shapeId, int styleId) {
      float prog = dipProgress(f, shapeId, styleId);
      if (styleId == 0) {
        return vec2(f.x + 0.012 * sin(prog * 3.0 * PI), f.y);
      }
      if (styleId == 1) {
        return vec2(f.x + 0.135 * sin(prog * 5.5 * PI), f.y);
      }
      if (styleId == 2) {
        float a = 1.15 * prog;
        float c = cos(a);
        float s = sin(a);
        return vec2(f.x * c - f.y * s, f.x * s + f.y * c);
      }
      float shift = 0.025 * sin(prog * 3.5 * PI);
      return f + vec2(DIAG_COS, -DIAG_SIN) * shift;
    }

    vec2 invMapWaterToFan(vec2 w, int shapeId, int styleId) {
      if (styleId == 0) {
        float prog = dipProgress(w, shapeId, 0);
        return vec2(w.x - 0.012 * sin(prog * 3.0 * PI), w.y);
      }
      if (styleId == 1) {
        float prog = dipProgress(w, shapeId, 1);
        return vec2(w.x - 0.135 * sin(prog * 5.5 * PI), w.y);
      }
      if (styleId == 2) {
        float prog = dipProgress(w, shapeId, 2);
        vec2 f = w;
        for (int it = 0; it < 4; it++) {
          float a = -1.15 * prog;
          float c = cos(a);
          float s = sin(a);
          f = vec2(w.x * c - w.y * s, w.x * s + w.y * c);
          prog = dipProgress(f, shapeId, 2);
        }
        return f;
      }
      float prog = dipProgress(w, shapeId, 3);
      float shift = 0.025 * sin(prog * 3.5 * PI);
      return w - vec2(DIAG_COS, -DIAG_SIN) * shift;
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 goldSparkle(vec3 baseRgb, vec2 matCoord) {
      vec2 cell = floor(matCoord * 240.0);
      float h = hash12(cell);
      float h2 = hash12(cell + vec2(19.7, 7.3));
      float sheen = (h > 0.88) ? 0.24 : (h > 0.62 ? 0.08 : -0.045);
      float grain = (h2 - 0.5) * 0.04;
      return clamp(baseRgb + vec3(sheen + grain, (sheen * 0.86) + grain * 0.9, (sheen * 0.35)), 0.0, 1.0);
    }

    vec4 traceWater(vec2 startP, int count) {
      vec2 p = startP;
      float film = 1.0;

      for (int k = 0; k < 512; k++) {
        int i = count - 1 - k;
        if (i < 0) break;

        vec4 r0 = texelFetch(uOpsTex, ivec2(i, 0), 0);
        vec4 r1 = texelFetch(uOpsTex, ivec2(i, 1), 0);
        int op = int(r0.x + 0.5);

        if (op == 1) {
          vec2 c = r0.yz;
          float rBase = r0.w;
          vec2 d = p - c;
          float d2 = dot(d, d);
          float dist = sqrt(d2);
          float ang = atan(d.y, d.x);
          float seed = abs(r1.w);
          float wobble = 1.0 + 0.028 * sin(3.0 * ang + seed) + 0.015 * cos(5.0 * ang - 1.7 * seed);
          float rLocal = rBase * wobble;

          if (dist <= rLocal) {
            vec3 rgb = r1.rgb;
            if (r1.w < 0.0) {
              rgb = goldSparkle(rgb, d);
            }
            return vec4(rgb, clamp(film, 0.0, 1.0));
          }
          float r2 = rLocal * rLocal;
          float scale = sqrt(max(0.0, 1.0 - r2 / max(d2, 1e-8)));
          p = c + d * scale;
        } else if (op == 2) {
          vec2 a = r0.yz;
          vec2 b = vec2(r0.w, r1.x);
          vec2 seg = b - a;
          float z = length(seg);
          if (z < 1e-5) continue;
          vec2 m = seg / z;
          vec2 n = vec2(-m.y, m.x);
          vec2 mid = 0.5 * (a + b);
          float lam = max(1e-4, r1.y);
          float sig = max(1e-4, r1.z);
          float gain = r1.w;

          vec2 rel1 = p - mid;
          float dPerp1 = dot(rel1, n);
          float over1 = max(0.0, abs(dot(rel1, m)) - 0.5 * z);
          float w1 = exp2(-abs(dPerp1) / lam) * exp(-(over1 * over1) / (2.0 * sig * sig));
          vec2 pMid = p - m * (z * gain * w1 * 0.5);

          vec2 rel2 = pMid - mid;
          float dPerp2 = dot(rel2, n);
          float over2 = max(0.0, abs(dot(rel2, m)) - 0.5 * z);
          float w2 = exp2(-abs(dPerp2) / lam) * exp(-(over2 * over2) / (2.0 * sig * sig));
          p = p - m * (z * gain * w2);
        } else if (op == 3) {
          vec2 a = r0.yz;
          vec2 b = vec2(r0.w, r1.x);
          vec2 seg = b - a;
          float z = length(seg);
          if (z < 1e-5) continue;
          vec2 m = seg / z;
          vec2 n = vec2(-m.y, m.x);
          vec2 mid = 0.5 * (a + b);
          float spacing = r1.y;
          float lam = max(1e-4, r1.z);
          float gain = r1.w;
          float sig = 0.24;

          vec2 rel1 = p - mid;
          float dp1 = dot(rel1, n);
          float over1 = max(0.0, abs(dot(rel1, m)) - 0.5 * z);
          float para1 = exp(-(over1 * over1) / (2.0 * sig * sig));
          float wc1 = (
            exp2(-abs(dp1 + 2.0 * spacing) / lam) +
            exp2(-abs(dp1 + spacing) / lam) +
            exp2(-abs(dp1) / lam) +
            exp2(-abs(dp1 - spacing) / lam) +
            exp2(-abs(dp1 - 2.0 * spacing) / lam)
          );
          float w1 = min(1.25, wc1) * para1;
          vec2 pMid = p - m * (z * gain * w1 * 0.5);

          vec2 rel2 = pMid - mid;
          float dp2 = dot(rel2, n);
          float over2 = max(0.0, abs(dot(rel2, m)) - 0.5 * z);
          float para2 = exp(-(over2 * over2) / (2.0 * sig * sig));
          float wc2 = (
            exp2(-abs(dp2 + 2.0 * spacing) / lam) +
            exp2(-abs(dp2 + spacing) / lam) +
            exp2(-abs(dp2) / lam) +
            exp2(-abs(dp2 - spacing) / lam) +
            exp2(-abs(dp2 - 2.0 * spacing) / lam)
          );
          float w2 = min(1.25, wc2) * para2;
          p = p - m * (z * gain * w2);
        } else if (op == 4) {
          vec2 c = r0.yz;
          float coreR = max(1e-4, r0.w);
          float peakAngle = r1.x;
          float cutoffR = max(1e-4, r1.y);
          vec2 d = p - c;
          float r2 = dot(d, d);
          float u = r2 / (coreR * coreR);
          float oseen = (u < 1e-4) ? (1.0 - 0.5 * u) : ((1.0 - exp(-u)) / u);
          float theta = -peakAngle * oseen * exp(-r2 / (cutoffR * cutoffR));
          float cs = cos(theta);
          float sn = sin(theta);
          p = c + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
        } else if (op == 5) {
          float cs = r0.y;
          float sn = r0.z;
          float amp = r0.w;
          float kWave = r1.x;
          float phase = r1.y;
          float u = p.x * cs + p.y * sn;
          float v = -p.x * sn + p.y * cs;
          u -= amp * sin(kWave * v + phase);
          p = vec2(u * cs - v * sn, u * sn + v * cs);
        } else if (op == 6) {
          int shapeId = int(r0.y + 0.5);
          int styleId = int(r0.z + 0.5);
          float depthRatio = r0.w;
          float scanProg = r1.x;
          vec2 f = invMapWaterToFan(p, shapeId, styleId);
          if (sdfFan(f, shapeId) <= 0.0) {
            float prog = dipProgress(f, shapeId, styleId);
            if (prog <= scanProg * depthRatio) {
              film *= 0.14;
            }
          }
        }
      }

      if (uHasBaseTex == 1) {
        vec2 uv = vec2((p.x + 1.0) * 0.5, 1.0 - (p.y + 1.0) * 0.5);
        if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
          vec4 b = texture(uBaseTex, uv);
          if (b.a > 0.002) {
            return vec4(b.rgb, clamp(b.a * film, 0.0, 1.0));
          }
        }
      }

      return vec4(0.0);
    }
  `

  const WATER_FRAG_SRC = `#version 300 es
    ${SHARED_TRACE_GLSL}
    uniform int uSamples;
    uniform int uRawMode;
    out vec4 fragColor;

    void main() {
      vec4 acc = vec4(0.0);
      vec2 offsets[4] = vec2[4](
        vec2(-0.375, -0.125),
        vec2( 0.125, -0.375),
        vec2( 0.375,  0.125),
        vec2(-0.125,  0.375)
      );
      int n = uSamples >= 4 ? 4 : 1;

      for (int s = 0; s < 4; s++) {
        if (s >= n) break;
        vec2 off = n == 1 ? vec2(0.0) : offsets[s];
        vec2 fc = gl_FragCoord.xy + off;
        vec2 p = vec2((fc.x / uSize) * 2.0 - 1.0, ((uSize - fc.y) / uSize) * 2.0 - 1.0);
        float r = length(p);
        float rimFade = clamp((BASIN_RADIUS + 0.014 - r) / 0.022, 0.0, 1.0);

        vec4 hit = traceWater(p, uOpCount);
        if (uRawMode == 1) {
          acc += vec4(hit.rgb * hit.a, hit.a);
        } else {
          float t = clamp(r, 0.0, 1.0);
          vec3 bg = vec3(25.0 - t * 11.0, 30.0 - t * 13.0, 36.0 - t * 14.0) / 255.0;
          float a = hit.a * rimFade;
          vec3 col = mix(bg, hit.rgb, a);
          acc += vec4(col, 1.0);
        }
      }

      acc /= float(n);
      if (uRawMode == 1) {
        if (acc.a > 0.001) {
          fragColor = vec4(acc.rgb / acc.a, acc.a);
        } else {
          fragColor = vec4(0.0);
        }
      } else {
        fragColor = vec4(acc.rgb, 1.0);
      }
    }
  `

  const DIP_FRAG_SRC = `#version 300 es
    ${SHARED_TRACE_GLSL}
    uniform sampler2D uPrevFanTex;
    uniform int uDipShape;
    uniform int uDipStyle;
    uniform float uDipDepth;
    uniform float uScanProgress;
    uniform int uSamples;
    out vec4 fragColor;

    void main() {
      vec2 uvPrev = gl_FragCoord.xy / uSize;
      vec4 prevFan = texture(uPrevFanTex, uvPrev);

      vec2 offsets[4] = vec2[4](
        vec2(-0.375, -0.125),
        vec2( 0.125, -0.375),
        vec2( 0.375,  0.125),
        vec2(-0.125,  0.375)
      );
      int n = uSamples >= 4 ? 4 : 1;
      float limit = uScanProgress * uDipDepth;
      vec4 acc = vec4(0.0);

      for (int s = 0; s < 4; s++) {
        if (s >= n) break;
        vec2 off = n == 1 ? vec2(0.0) : offsets[s];
        vec2 fc = gl_FragCoord.xy + off;
        vec2 f = vec2((fc.x / uSize) * 2.0 - 1.0, ((uSize - fc.y) / uSize) * 2.0 - 1.0);

        float dFan = sdfFan(f, uDipShape);
        float prog = dipProgress(f, uDipShape, uDipStyle);
        vec4 sampleRes = prevFan;

        if (dFan <= 0.002 && prog <= limit) {
          vec2 w = mapFanToWater(f, uDipShape, uDipStyle);
          if (length(w) <= BASIN_RADIUS + 0.01) {
            vec4 hit = traceWater(w, uOpCount);
            float srcA = hit.a * 0.96;
            if (srcA > 0.004) {
              float dstA = prevFan.a;
              float outA = srcA + dstA * (1.0 - srcA);
              vec3 outRgb = (hit.rgb * srcA + prevFan.rgb * dstA * (1.0 - srcA)) / max(outA, 1e-5);
              sampleRes = vec4(outRgb, outA);
            }
          }
        }
        acc += vec4(sampleRes.rgb * sampleRes.a, sampleRes.a);
      }

      acc /= float(n);
      if (acc.a > 0.001) {
        fragColor = vec4(acc.rgb / acc.a, acc.a);
      } else {
        fragColor = vec4(0.0);
      }
    }
  `

  function compileShader(type: number, src: string): WebGLShader | null {
    const sh = gl!.createShader(type)
    if (!sh) return null
    gl!.shaderSource(sh, src)
    gl!.compileShader(sh)
    if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl!.getShaderInfoLog(sh))
      gl!.deleteShader(sh)
      return null
    }
    return sh
  }

  function createProgram(vsSrc: string, fsSrc: string): WebGLProgram | null {
    const vs = compileShader(gl!.VERTEX_SHADER, vsSrc)
    const fs = compileShader(gl!.FRAGMENT_SHADER, fsSrc)
    if (!vs || !fs) return null
    const prog = gl!.createProgram()
    if (!prog) return null
    gl!.attachShader(prog, vs)
    gl!.attachShader(prog, fs)
    gl!.linkProgram(prog)
    if (!gl!.getProgramParameter(prog, gl!.LINK_STATUS)) {
      console.error('Program link error:', gl!.getProgramInfoLog(prog))
      gl!.deleteProgram(prog)
      return null
    }
    return prog
  }

  const waterProg = createProgram(VERT_SRC, WATER_FRAG_SRC)
  const dipProg = createProgram(VERT_SRC, DIP_FRAG_SRC)
  if (!waterProg || !dipProg) {
    return { available: false }
  }

  function getUniforms<T extends readonly string[]>(
    prog: WebGLProgram,
    names: T
  ): Record<T[number], WebGLUniformLocation | null> {
    const map = {} as Record<T[number], WebGLUniformLocation | null>
    for (const n of names) {
      map[n as T[number]] = gl!.getUniformLocation(prog, n)
    }
    return map
  }

  const wUni = getUniforms(waterProg, [
    'uSize', 'uOpsTex', 'uOpCount', 'uBaseTex', 'uHasBaseTex',
    'uRoundBounds', 'uFoldBounds', 'uBegoniaBounds',
    'uSamples', 'uRawMode'
  ] as const)

  const dUni = getUniforms(dipProg, [
    'uSize', 'uOpsTex', 'uOpCount', 'uBaseTex', 'uHasBaseTex',
    'uRoundBounds', 'uFoldBounds', 'uBegoniaBounds',
    'uPrevFanTex', 'uDipShape', 'uDipStyle', 'uDipDepth', 'uScanProgress', 'uSamples'
  ] as const)

  const opsData = new Float32Array(MAX_OPS * 2 * 4)
  const opsTex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, opsTex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAX_OPS, 2, 0, gl.RGBA, gl.FLOAT, opsData)

  function createRenderTex(): WebGLTexture | null {
    const tex = gl!.createTexture()
    gl!.bindTexture(gl!.TEXTURE_2D, tex)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, SIZE, SIZE, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
    return tex
  }

  const baseTex = createRenderTex()
  const baseBakeScratchTex = createRenderTex()
  const bakeFbo = gl.createFramebuffer()
  const prevFanTex = createRenderTex()
  const emptyVao = gl.createVertexArray()

  function uploadOps(list: readonly MarblingOp[], count = list.length): void {
    const n = Math.min(MAX_OPS, count)
    for (let i = 0; i < n; i++) {
      const op = list[i]
      const idx0 = i * 4
      const idx1 = (MAX_OPS + i) * 4
      opsData[idx0] = op.r0[0]
      opsData[idx0 + 1] = op.r0[1]
      opsData[idx0 + 2] = op.r0[2]
      opsData[idx0 + 3] = op.r0[3]
      opsData[idx1] = op.r1[0]
      opsData[idx1 + 1] = op.r1[1]
      opsData[idx1 + 2] = op.r1[2]
      opsData[idx1 + 3] = op.r1[3]
    }
    gl!.bindTexture(gl!.TEXTURE_2D, opsTex)
    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, MAX_OPS, 2, gl!.RGBA, gl!.FLOAT, opsData)
  }

  function bindSharedUniforms(u: typeof wUni | typeof dUni, opCount: number, hasBase: boolean): void {
    gl!.uniform1f(u.uSize, SIZE)
    gl!.uniform1i(u.uOpCount, opCount)
    gl!.uniform1i(u.uHasBaseTex, hasBase ? 1 : 0)

    const [rb, fb, bb] = FAN_BOUNDS
    gl!.uniform4f(u.uRoundBounds, rb.yMin, rb.yMax, rb.dMin, rb.dMax)
    gl!.uniform4f(u.uFoldBounds, fb.yMin, fb.yMax, fb.dMin, fb.dMax)
    gl!.uniform4f(u.uBegoniaBounds, bb.yMin, bb.yMax, bb.dMin, bb.dMax)

    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, opsTex)
    gl!.uniform1i(u.uOpsTex, 0)

    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, baseTex)
    gl!.uniform1i(u.uBaseTex, 1)
  }

  function renderWater(list: readonly MarblingOp[], count: number, hasBase: boolean, samples = 4): void {
    uploadOps(list, count)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, SIZE, SIZE)
    gl!.useProgram(waterProg)
    bindSharedUniforms(wUni, count, hasBase)
    gl!.uniform1i(wUni.uSamples, samples)
    gl!.uniform1i(wUni.uRawMode, 0)
    gl!.bindVertexArray(emptyVao)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    waterCtx.clearRect(0, 0, SIZE, SIZE)
    waterCtx.drawImage(glCanvas, 0, 0)
  }

  function bakeOldest(batchList: readonly MarblingOp[], hasBase: boolean): void {
    uploadOps(batchList, batchList.length)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, bakeFbo)
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, baseBakeScratchTex, 0)
    gl!.viewport(0, 0, SIZE, SIZE)
    gl!.useProgram(waterProg)
    bindSharedUniforms(wUni, batchList.length, hasBase)
    gl!.uniform1i(wUni.uSamples, 4)
    gl!.uniform1i(wUni.uRawMode, 1)
    gl!.bindVertexArray(emptyVao)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)

    gl!.bindTexture(gl!.TEXTURE_2D, baseTex)
    gl!.copyTexSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, 0, 0, SIZE, SIZE)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
  }

  function uploadPrevFan(canvas: HTMLCanvasElement): void {
    gl!.bindTexture(gl!.TEXTURE_2D, prevFanTex)
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, true)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, canvas)
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false)
  }

  function renderDipFan(
    sourceOpsCount: number,
    hasBase: boolean,
    shapeId: number,
    styleId: number,
    depthRatio: number,
    scanProgress: number,
    samples = 4
  ): void {
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, SIZE, SIZE)
    gl!.useProgram(dipProg)
    bindSharedUniforms(dUni, sourceOpsCount, hasBase)

    gl!.activeTexture(gl!.TEXTURE2)
    gl!.bindTexture(gl!.TEXTURE_2D, prevFanTex)
    gl!.uniform1i(dUni.uPrevFanTex, 2)

    gl!.uniform1i(dUni.uDipShape, shapeId)
    gl!.uniform1i(dUni.uDipStyle, styleId)
    gl!.uniform1f(dUni.uDipDepth, depthRatio)
    gl!.uniform1f(dUni.uScanProgress, scanProgress)
    gl!.uniform1i(dUni.uSamples, samples)

    gl!.bindVertexArray(emptyVao)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)

    fanLayerCtx.clearRect(0, 0, SIZE, SIZE)
    fanLayerCtx.drawImage(glCanvas, 0, 0)
  }

  return {
    available: true,
    renderWater,
    bakeOldest,
    uploadPrevFan,
    uploadOps,
    renderDipFan
  }
}
