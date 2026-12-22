// Z — the picture. A square seen from straight above with the sun low, in three passes:
//   1  a mask: everybody's shadow in red, chalk lines in green, merged with MAX so that
//      overlapping shadows do not get darker, exactly as on a real pavement
//   2  ground, chalk and the pasted portrait, darkened where the mask says shadow
//   3  the people
// Plain WebGL2, no library.
const FLOATS = 13;
const SUN = [0.857, 0.515]; // direction the shadows fall, page axes
const REACH = 3.3; // shadow length in shoulder widths

const HEAD = `#version 300 es
precision highp float;`;

const VS_COMMON = `${HEAD}
layout(location=0) in vec2 c;
layout(location=1) in vec4 a;    // x, y, angle, shoulder width in px
layout(location=2) in vec3 cloth;
layout(location=3) in vec3 hair;
layout(location=4) in vec3 b;    // stride, long hair, visibility
uniform vec2 view; uniform vec2 sun;
vec4 clip(vec2 p){ return vec4(p.x/view.x*2.-1., 1.-p.y/view.y*2., 0., 1.); }`;

const VS_SHADOW = `${VS_COMMON}
out vec2 q; out float st; out float turn; out float lg; out float unit;
void main(){
  vec2 across = vec2(-sun.y, sun.x);
  float s = mix(-.3, ${REACH.toFixed(1)}+.35, c.x*.5+.5), v = c.y*.75;
  q = vec2(s*3.7/${REACH.toFixed(1)}, v);
  st = b.x; lg = b.y; unit = 1./a.w;
  turn = abs(dot(vec2(cos(a.z), sin(a.z)), sun)); // 1 facing the sun: full shoulders
  gl_Position = b.z < .5 ? vec4(2.,2.,2.,1.) : clip(a.xy + (sun*s + across*v)*a.w);
}`;

const FS_SHADOW = `${HEAD}
in vec2 q; in float st; in float turn; in float lg; in float unit; out vec4 o;
float cap(vec2 p, vec2 a, vec2 b, float r, float r2){ vec2 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-mix(r,r2,h); }
float join(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
void main(){
  // q.x runs up the body from the feet (0) to the crown (3.7), q.y across it
  float side = 1.-turn, open = .12*turn + abs(st)*.44*side;
  float legs = min(cap(q, vec2(0.,open), vec2(1.75,.1), .075, .15), cap(q, vec2(0.,-open), vec2(1.75,-.1), .075, .15));
  float hip = mix(.15,.2,turn), sh = mix(.17,.33,turn);
  float trunk = cap(q, vec2(1.75,0.), vec2(2.35,0.), hip+.03, hip);
  trunk = join(trunk, cap(q, vec2(2.78,-sh+.14), vec2(2.78,sh-.14), .15, .15), .5);
  float swing = st*.42*side;
  float arms = min(cap(q, vec2(2.76, sh*.95), vec2(1.62, sh*1.12+swing), .085, .06), cap(q, vec2(2.76,-sh*.95), vec2(1.62,-sh*1.12+swing), .085, .06));
  float head = length((q-vec2(3.4,0.))*vec2(.84,1.))-.205;
  if(lg>.5) head = join(head, length((q-vec2(3.12,0.))*vec2(.62,1.))-.21, .12);
  float d = join(join(legs,trunk,.18), join(cap(q, vec2(2.8,0.), vec2(3.25,0.), .1, .09), head, .1), .16);
  d = min(d, arms);
  // the further up the body, the softer its edge on the ground
  float soft = unit*(.8 + clamp(q.x,0.,3.7)*.45) + .012*clamp(q.x,0.,3.7);
  o = vec4(1.-smoothstep(-soft, soft, d), 0., 0., 1.);
}`;

const VS_LINE = `${HEAD}
layout(location=0) in vec2 c;
layout(location=1) in vec4 e; layout(location=2) in vec2 w; // x1 y1 x2 y2, half width, opacity
uniform vec2 view; out float v; out float al; out float hw;
void main(){
  vec2 d = e.zw-e.xy; float l = max(length(d),.001); d/=l; vec2 n = vec2(-d.y,d.x);
  hw = w.x; al = w.y; v = c.y*(hw+1.5);
  vec2 p = mix(e.xy,e.zw,c.x*.5+.5) + n*v;
  gl_Position = vec4(p.x/view.x*2.-1., 1.-p.y/view.y*2., 0., 1.);
}`;
const FS_LINE = `${HEAD}
in float v; in float al; in float hw; out vec4 o;
void main(){ o = vec4(0., al*(1.-smoothstep(hw-.75,hw+.75,abs(v))), 0., 1.); }`;

const VS_FULL = `${HEAD}
layout(location=0) in vec2 c; out vec2 uv; void main(){ uv=c*.5+.5; gl_Position=vec4(c,0.,1.); }`;
const FS_GROUND = `${HEAD}
in vec2 uv; out vec4 o;
uniform sampler2D mask, photo; uniform vec2 view;
uniform vec3 ground, shade, paper;
uniform vec4 pos; uniform vec2 rot; uniform float has, aspect;
void main(){
  vec4 m = texture(mask, uv);
  vec3 lit = mix(ground, vec3(1.), m.g), dark = mix(shade, shade*1.1+.08, m.g);
  vec2 p = vec2(uv.x, 1.-uv.y)*view - pos.xy;
  p = vec2(p.x*rot.x + p.y*rot.y, -p.x*rot.y + p.y*rot.x);
  vec2 e = abs(p)-pos.zw; float d = max(e.x,e.y);
  float on = has*(1.-smoothstep(-.6,.6,d));
  if(on > 0.){
    float rim = pos.z*.045;
    vec2 t = p/(pos.z*2.)*.98 + vec2(.5, 0.);
    t.y = (p.y+pos.w)/(pos.z*2.)*.98*aspect - .055;
    vec4 ph = texture(photo, t);
    if(t.x<0.||t.x>1.||t.y<0.||t.y>1.) ph = vec4(0.);
    vec3 pic = paper*(1.-ph.a) + ph.rgb;
    pic = mix(pic, vec3(1.,.985,.97), smoothstep(-rim-.6,-rim+.6,d));
    lit = mix(lit, pic, on); dark = mix(dark, pic*vec3(.52,.47,.55), on);
  }
  o = vec4(mix(lit, dark, m.r), 1.);
}`;

const VS_PERSON = `${VS_COMMON}
out vec2 q; out vec3 cl; out vec3 hr; out float st; out float lg; out vec2 sl; out float unit;
void main(){
  q = c*.8; cl=cloth; hr=hair; st=b.x; lg=b.y; unit=1./a.w;
  float k=cos(a.z), s=sin(a.z);
  sl = vec2(-sun.x*k-sun.y*s, sun.x*s-sun.y*k); // towards the sun, in body axes
  gl_Position = b.z < .5 ? vec4(2.,2.,2.,1.) : clip(a.xy + vec2(q.x*k-q.y*s, q.x*s+q.y*k)*a.w);
}`;
const FS_PERSON = `${HEAD}
in vec2 q; in vec3 cl; in vec3 hr; in float st; in float lg; in vec2 sl; in float unit; out vec4 o;
float ell(vec2 p, vec2 r){ float k=length(p/r); return (k-1.)*min(r.x,r.y); }
float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-r; }
float join(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
vec4 acc;
void lay(float d, vec3 c){ float a=1.-smoothstep(-unit*.8,unit*.8,d); acc = vec4(c*a,a) + acc*(1.-a); }
void main(){
  acc=vec4(0.);
  vec3 skin = mix(vec3(.93,.70,.54), vec3(.45,.27,.18), step(.5, fract(hr.r*91.7+cl.g*13.1)));
  vec3 shoe = vec3(.10,.07,.07);
  lay(ell(q-vec2( st*.4+.07, .12), vec2(.18,.07)), shoe);
  lay(ell(q-vec2(-st*.4+.07,-.12), vec2(.18,.07)), shoe);
  // shoulders are a bow, not a bar: they come forward towards the arms
  vec2 b = vec2(q.x - .42*q.y*q.y + .03, q.y);
  vec2 h1=vec2(.17-st*.26,.43), h2=vec2(.17+st*.26,-.43);
  lay(length(q-h1)-.062, skin); lay(length(q-h2)-.062, skin);
  float torso = cap(b, vec2(0.,-.33), vec2(0.,.33), .145);
  float sleeves = min(cap(q, vec2(.03,.4), h1-vec2(.03,0.), .078), cap(q, vec2(.03,-.4), h2-vec2(.03,0.), .078));
  float lit = dot(b, sl);
  vec3 cloth = cl*(.98+.42*clamp(lit,-.4,.3));
  lay(sleeves, cl*.86);
  // the head keeps the sun off one shoulder
  float shade = 1.-smoothstep(-.05,.07, ell(q+sl*.2, vec2(.2,.17)));
  lay(join(torso, sleeves+.03, .05), cloth*(1.-.34*shade));
  float head = ell(q-vec2(.01,0.), vec2(.195,.165));
  lay(ell(q-vec2(.12,0.), vec2(.125,.12)), skin);
  lay(ell(q-vec2(.235,0.), vec2(.035,.026)), skin*.95);
  float hair = lg>.5 ? join(head, ell(q+vec2(.2,0.), vec2(.17,.2)), .16) : head;
  float sheen = 1.+1.1*clamp(dot(q-vec2(-.02,0.), sl),-.18,.2);
  float strands = lg>.5 ? .06*sin(atan(q.y,q.x-.16)*34.)*smoothstep(.02,.004,unit) : 0.;
  lay(hair, hr*(sheen+strands));
  if(lg>.5) lay(cap(q, vec2(.17,.02), vec2(-.06,.02), .004+unit*.2)+.0, mix(hr,skin,.55*smoothstep(.03,.012,unit)));
  o=acc;
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export function createRenderer(canvas, colours) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
    const at = {};
    return { use: () => gl.useProgram(p), u: (n) => (at[n] ??= gl.getUniformLocation(p, n)) };
  };

  const shadow = program(VS_SHADOW, FS_SHADOW);
  const line = program(VS_LINE, FS_LINE);
  const ground = program(VS_FULL, FS_GROUND);
  const person = program(VS_PERSON, FS_PERSON);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const layout = (buffer, stride, parts) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let off = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride * 4, off * 4);
      gl.vertexAttribDivisor(i + 1, 1);
      off += n;
    });
    return vao;
  };
  const people = gl.createBuffer();
  const lines = gl.createBuffer();
  const peopleVao = layout(people, FLOATS, [4, 3, 3, 3]);
  const linesVao = layout(lines, 6, [4, 2]);

  const mask = gl.createTexture();
  const fbo = gl.createFramebuffer();
  const photo = gl.createTexture();
  let aspect = 0.6;
  let hasPhoto = false;
  gl.bindTexture(gl.TEXTURE_2D, photo);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  let W = 0, H = 0, ratio = 1;
  const g = hex(colours.ground), s = hex(colours.shade), p = hex(colours.paper);

  return {
    floats: FLOATS,
    resize(w, h, dpr) {
      W = w; H = h; ratio = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      gl.bindTexture(gl.TEXTURE_2D, mask);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mask, 0);
    },
    setPhoto(img) {
      gl.bindTexture(gl.TEXTURE_2D, photo);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      aspect = img.naturalWidth / img.naturalHeight;
      hasPhoto = true;
    },
    // crowd: Float32Array of n people; ties: Float32Array of m lines; poster in canvas px
    draw(crowd, n, ties, m, poster) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindBuffer(gl.ARRAY_BUFFER, people);
      gl.bufferData(gl.ARRAY_BUFFER, crowd.subarray(0, n * FLOATS), gl.DYNAMIC_DRAW);
      shadow.use();
      gl.uniform2f(shadow.u("view"), W, H);
      gl.uniform2f(shadow.u("sun"), ...SUN);
      gl.bindVertexArray(peopleVao);
      if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      if (m) {
        gl.bindBuffer(gl.ARRAY_BUFFER, lines);
        gl.bufferData(gl.ARRAY_BUFFER, ties.subarray(0, m * 6), gl.DYNAMIC_DRAW);
        line.use();
        gl.uniform2f(line.u("view"), W, H);
        gl.bindVertexArray(linesVao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      ground.use();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, mask);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, photo);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(ground.u("mask"), 0);
      gl.uniform1i(ground.u("photo"), 1);
      gl.uniform2f(ground.u("view"), W, H);
      gl.uniform3f(ground.u("ground"), ...g);
      gl.uniform3f(ground.u("shade"), ...s);
      gl.uniform3f(ground.u("paper"), ...p);
      gl.uniform1f(ground.u("has"), poster ? 1 : 0);
      gl.uniform1f(ground.u("aspect"), hasPhoto ? aspect : 0.6);
      if (poster) {
        gl.uniform4f(ground.u("pos"), poster.x, poster.y, poster.w / 2, poster.h / 2);
        gl.uniform2f(ground.u("rot"), Math.cos(poster.a), Math.sin(poster.a));
      }
      gl.bindVertexArray(peopleVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      person.use();
      gl.uniform2f(person.u("view"), W, H);
      gl.uniform2f(person.u("sun"), ...SUN);
      if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
    },
  };
}
