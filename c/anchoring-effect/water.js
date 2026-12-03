// Water background in plain WebGL: light rays, seabed caustics, sea dust.
const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision highp float;
uniform vec2 res; uniform float time, surf, bed, glow, ratio;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float caustic(vec2 uv, float t){
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.; vec2 i = p; float c = 1.;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1. - 3.5 / float(n + 1));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + tt) / .005), p.y / (cos(i.y + tt) / .005)));
  }
  c /= 4.; c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.);
}
void main(){
  vec2 q = gl_FragCoord.xy / res; float y = 1. - q.y; float x = q.x * ratio;
  float wave = .004 * sin(q.x * 18. + time * 1.3) + .003 * sin(q.x * 41. - time * 1.9);
  float s = surf + wave;
  vec3 col;
  if (y < s) {
    float a = y / max(s, .001);
    col = mix(vec3(.025, .03, .05), vec3(.07, .09, .13), a);
    col += vec3(.9, .7, .5) * .05 * smoothstep(.0, 1., a);
  } else {
    float d = clamp((y - s) / max(bed - s, .05), 0., 1.6);
    col = mix(vec3(.10, .40, .48), vec3(.012, .06, .11), pow(clamp(d, 0., 1.), .7));
    col = mix(col, vec3(.004, .02, .04), clamp(d - 1., 0., 1.));
    // light rays from the surface
    vec2 o = vec2(.62 * ratio, s - .35);
    float ang = atan(x - o.x, y - o.y);
    float r = .5 + .5 * sin(ang * 23. + time * .35) * sin(ang * 37. - time * .27 + 1.7);
    r = pow(r, 5.) * (1. - smoothstep(0., 1.05, d)) * .55;
    col += vec3(.55, .85, .9) * r * (.6 + glow * .6);
    // floating caustic patterns
    float c = caustic(vec2(x * 1.4, y * 1.4 + time * .015), time * .35);
    col += vec3(.4, .75, .8) * c * .10 * (1. - smoothstep(.0, .9, d));
    // water surface seen from below
    col += vec3(.75, .95, 1.) * exp(-(y - s) * res.y * .07) * .55;
    col += vec3(.4, .7, .8) * smoothstep(.06, 0., y - s) * .12 * (.5 + .5 * sin(q.x * 60. + time * 2.));
  }
  // sandy floor
  float b = bed + .012 * sin(q.x * 9. + 1.) + .006 * sin(q.x * 27.);
  if (y > b) {
    float n = noise(vec2(x, y) * vec2(90., 160.)) * .5 + noise(vec2(x, y) * 14.) * .5;
    vec3 sand = mix(vec3(.10, .14, .15), vec3(.20, .23, .21), n);
    sand *= 1. - clamp((y - b) * 3.5, 0., .6);
    float c = caustic(vec2(x * 2.2, y * 5.), time * .45);
    sand += vec3(.5, .85, .85) * c * .32 * (.7 + glow * .6);
    col = mix(col, sand, smoothstep(0., .006, y - b));
  }
  // sea dust + vignette
  float g = hash(floor(gl_FragCoord.xy / 2.) + floor(time * 8.));
  col += (g - .5) * .018;
  vec2 v = q - .5; col *= 1. - dot(v, v) * .9;
  gl_FragColor = vec4(col, 1.);
}`;

export function createWater(canvas, maxRatio = 1.5) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const u = { res: U('res'), time: U('time'), surf: U('surf'), bed: U('bed'), glow: U('glow'), ratio: U('ratio') };
  const o = { w: 0, h: 0 };
  o.fit = () => {
    const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, maxRatio);
    o.w = r.width; o.h = r.height;
    canvas.width = Math.max(1, Math.round(r.width * k)); canvas.height = Math.max(1, Math.round(r.height * k));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  o.render = (t, surf, bed, glow = 0) => {
    gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform1f(u.time, t);
    gl.uniform1f(u.surf, surf); gl.uniform1f(u.bed, bed); gl.uniform1f(u.glow, glow);
    gl.uniform1f(u.ratio, canvas.width / canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  o.fit(); addEventListener('resize', o.fit);
  return o;
}
