// Sara's living light: it rises from the lower edge of a dark glass panel. Its colours follow the hour (`data-day` on <html>, main.tsx):
// gold in the morning, teal and blue after noon, coral in the evening, blue at night.
// idle = a low glow that breathes, listening = an arch that rises with the voice, thinking = the light gathers and runs along
// the edge, speaking = a row of hills that run outwards from the middle. One small WebGL shader, written for Sara (docs/DECISIONS.md, 10 Dec evening).
import { useEffect, useRef } from 'react'
import type { partOfDay } from '../core/time'

export type LightMode = 'idle' | 'listening' | 'thinking' | 'speaking'

/** Five colours along the edge, how far the bright line turns to `white`, and that white. */
const LOOK: Record<ReturnType<typeof partOfDay>, { hue: number[][]; pale: number; white: number[] }> = {
  morning: { hue: [[1, .84, .46], [1, .68, .36], [1, .80, .48], [1, .64, .42], [1, .86, .56]], pale: .46, white: [1, .95, .80] },
  afternoon: { hue: [[.16, .80, .84], [.20, .72, .98], [.34, .90, .78], [.24, .78, 1], [.24, .86, .80]], pale: .44, white: [.86, 1, 1] },
  evening: { hue: [[1, .66, .34], [1, .38, .36], [1, .48, .34], [.96, .34, .50], [1, .58, .30]], pale: .34, white: [1, .86, .78] },
  night: { hue: [[.34, .52, 1], [.46, .64, 1], [.26, .46, .92], [.52, .72, 1], [.34, .54, 1]], pale: .36, white: [.84, .91, 1] },
}
/** The voice screen's light (`aurora`): several hues side by side, like an aurora, still in the colours of the hour. */
const AURORA: typeof LOOK = {
  morning: { hue: [[1, .80, .40], [1, .55, .60], [.45, .90, .72], [1, .66, .40], [.55, .74, 1]], pale: .24, white: [1, .95, .82] },
  afternoon: { hue: [[.16, .80, .84], [.56, .46, 1], [.32, .90, .60], [.24, .60, 1], [.30, .92, .95]], pale: .22, white: [.86, 1, 1] },
  evening: { hue: [[1, .52, .34], [.95, .32, .62], [1, .68, .30], [.62, .40, 1], [1, .44, .52]], pale: .20, white: [1, .88, .80] },
  night: { hue: [[.34, .52, 1], [.64, .44, 1], [.24, .80, .86], [.42, .40, .96], [.44, .76, 1]], pale: .22, white: [.86, .92, 1] },
}

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime, uLevel, uIdle, uListen, uThink, uSpeak, uPx, uLift, uPale, uAur; uniform vec3 uHue[5], uWhite;

float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
float noise(float x){ float i = floor(x), f = x - i; return mix(hash(vec2(i, 7.)), hash(vec2(i + 1., 7.)), f*f*f*(f*(f*6.-15.)+10.)); }

// The colours along the edge, from one corner to the other. They drift slowly, so the middle is never the same twice.
vec3 hue(float x){
  float k = fract(x)*5.;
  vec3 c = mix(uHue[0], uHue[1], smoothstep(0.,1.,k));
  c = mix(c, uHue[2], smoothstep(1.,2.,k));
  c = mix(c, uHue[3], smoothstep(2.,3.,k));
  c = mix(c, uHue[4], smoothstep(3.,4.,k));
  return mix(c, uHue[0], smoothstep(4.,5.,k));
}

void main(){
  vec2 uv = vec2(gl_FragCoord.x/uRes.x*2. - 1., gl_FragCoord.y/uRes.x); // x: -1..1, y: in widths of the panel
  float x = uv.x, y = uv.y, t = uTime;

  // Where the light stands. Thinking gathers it into a drop that runs from corner to corner.
  float run = sin(t*1.9)*.92;
  float gather = mix(1., exp(-pow((x - run)/.34, 2.)), uThink);

  // How high it reaches.
  float H = uIdle*(.050 + .012*sin(t*1.1)) + uListen*(.120 + uLevel*.150) + uThink*.105
          + uSpeak*(.135 + uLevel*.060);
  H *= uLift*(1. + .25*uAur);
  float arch = pow(max(cos(x*1.5708*.94), 0.), .95);
  float sway = (noise(x*1.7 + t*.45) - .5)*.34 + (noise(x*3.4 - t*.7 + 9.) - .5)*.16;
  sway *= uLift > 1.2 ? .25 : 1.; // in the low bar button it keeps a round arch
  // Listening is one arch, speaking is several hills: also a still picture (reduced motion) tells them apart.
  float hills = .16 + .92*pow(.5 + .5*cos(sqrt(x*x + .02)*9.5 - t*3.4), 1.7);
  hills *= uLift > 1.2 ? .55 : 1.; // in the bar button they stay below the words
  float h = H*mix(mix(arch*(1. + sway), hills, uSpeak), .42 + .58*gather, uThink);

  float d = (y - h)/max(H, .02);
  // The line of light breaks into colours like in a glass edge: red lies outside, blue inside.
  vec3 off = vec3(.17, .03, -.10)*.55;
  vec3 up = max(vec3(d) - off, 0.), down = max(off - vec3(d), 0.);
  vec3 line = exp(-up*up*9.)*exp(-down*down*5.5);

  float drift = x*mix(.36, .85, uAur) + .50 + .05*sin(t*.23) + .07*sin(t*.61 + x);
  vec3 tint = hue(drift);
  vec3 col = line*mix(tint, uWhite, uPale)*1.02;

  // Below the line the panel is full of pale light.
  float under = smoothstep(.25, -.75, d);
  col += under*mix(hue(drift + .13), uWhite, uPale)*.62;

  // Above it tall soft columns fade into the dark.
  float col1 = .35 + .95*noise(x*2.6 + t*.22 + 3.);
  col += hue(drift + .06*sin(t*.4))*exp(-max(y - h, 0.)/(H*1.75*(1. + .6*uAur) + .01))*smoothstep(-.6, .5, d)*(.40 + .24*uListen + .12*uSpeak)*(uLift > 1.2 ? .62 : 1.)*(1. + .5*uAur)*col1;

  // The corners stay calm in the arch; the drop lights only its own place.
  float ends = mix(.62 + .38*smoothstep(1.08, .55, abs(x)), 1., uThink);
  float power = (uIdle*.50 + uListen*(.80 + uLevel*.35) + uThink*1.05 + uSpeak*(.78 + uLevel*.25))*gather*ends;
  col *= power;

  col *= smoothstep(1., .55, gl_FragCoord.y/uRes.y); // gone before the picture ends, so a loud voice shows no cut

  // A thin bright rim right on the lower edge, as on a real pane of glass.
  col += tint*exp(-y*uRes.x/uPx*.9)*.55*power;

  col = 1. - exp(-col*1.35);                        // light that gets very strong turns pale, it never clips
  col += (hash(gl_FragCoord.xy + fract(t)*61.) - .5)/190.; // a grain too fine to see; without it the dark part shows steps
  float a = clamp(max(col.r, max(col.g, col.b)), 0., 1.);
  gl_FragColor = vec4(max(col, 0.), a);
}`

/** Fills its parent's width and lies on its lower edge. `level` (0..1) is read every picture without a new render.
 *  `aurora`: wider and in more hues (the voice screen). */
export function Light({ mode, level, tall = 1.1, quality = 1, lift = 1, aurora = false }: { mode: LightMode; level?: React.RefObject<number>; tall?: number; quality?: number; lift?: number; aurora?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const want = useRef(mode)
  want.current = mode

  useEffect(() => {
    const c = canvas.current!
    const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false })
    if (!gl) { c.dataset.fallback = '1'; return }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); c.dataset.fallback = '1'; return }
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const at = Object.fromEntries(['uRes', 'uTime', 'uLevel', 'uIdle', 'uListen', 'uThink', 'uSpeak', 'uPx', 'uLift', 'uPale', 'uAur'].map(n => [n, gl.getUniformLocation(prog, n)]))
    const set = (n: string, v: number) => gl.uniform1f(at[n], v)
    const hour = document.documentElement.dataset
    let day = ''
    const colours = () => {
      const l = (aurora ? AURORA : LOOK)[(day = hour.day ?? 'evening') as keyof typeof LOOK]
      gl.uniform3fv(gl.getUniformLocation(prog, 'uHue'), l.hue.flat()); gl.uniform3fv(gl.getUniformLocation(prog, 'uWhite'), l.white); set('uPale', l.pale)
    }

    // Everything here is soft, so 1.5 drawn pixels per screen pixel are enough, also on the A36's fine screen.
    const px = Math.min(devicePixelRatio || 1, 1.5) * quality
    const fit = () => { c.width = Math.max(1, Math.round(c.clientWidth * px)); c.height = Math.max(1, Math.round(c.clientHeight * px)); gl.viewport(0, 0, c.width, c.height) }
    const ro = new ResizeObserver(fit)
    ro.observe(c)
    fit()

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const cur = { idle: 1, listening: 0, thinking: 0, speaking: 0, level: 0 }
    const start = performance.now()
    let raf = 0
    const frame = (now: number) => {
      if (hour.day !== day) colours()
      for (const k of ['idle', 'listening', 'thinking', 'speaking'] as const) cur[k] += ((want.current === k ? 1 : 0) - cur[k]) * 0.085
      cur.level += ((level?.current ?? 0) - cur.level) * 0.2
      gl.uniform2f(at.uRes, c.width, c.height)
      set('uTime', calm ? 4 : (now - start) / 1000)
      set('uLevel', cur.level); set('uPx', px); set('uLift', lift); set('uAur', aurora ? 1 : 0)
      set('uIdle', cur.idle); set('uListen', cur.listening); set('uThink', cur.thinking); set('uSpeak', cur.speaking)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); setTimeout(() => { if (!c.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext() }, 1000) }
  }, [level, quality, lift, aurora])

  return <canvas ref={canvas} className="light" style={{ aspectRatio: `1 / ${tall}` }} aria-hidden />
}
