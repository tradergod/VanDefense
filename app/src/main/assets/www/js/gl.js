/* WebGL2 렌더러 : 배경 셰이더 + 스프라이트 배처 + 날씨 */
(function (G) {
'use strict';
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; uv.y=1.-uv.y; gl_Position=vec4(p,0.,1.); }`;
const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15; }`;
const BG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uA,uB,uG; uniform float uW,uT,uS,uMode,uMix,uWet,uFlash,uHit,uHurt; uniform vec3 uTint,uFog,uGlow; uniform vec4 uXA,uXB; uniform vec2 uVan; uniform vec2 uSway;
${NOISE}
vec3 bossTex(sampler2D s, vec4 x, vec2 p, float amp){
  vec2 q=(p-x.xy)/x.z; vec2 c=vec2(x.w,.36*768.); vec2 d=q-c; float m=exp(-dot(d/vec2(430.,300.),d/vec2(430.,300.)));
  float br=sin(uT*1.25)*.016+uHurt*.03; q-=d*m*br; q+=uSway*(.35+m*1.3);
  vec2 w=vec2(ns(q*.007+vec2(uT*.35,0.))-.5, ns(q*.007+vec2(9.,uT*.3))-.5); q+=w*m*(20.+uHurt*34.)*amp;
  vec3 k=texture(s,q/vec2(1344.,768.)).rgb; float l=dot(k,vec3(.3,.5,.2));
  float hot=smoothstep(.12,.5,k.r-max(k.g*.75,k.b)); k+=k*hot*m*(.35+.35*sin(uT*2.4)); k+=m*uHit*.35*k; return k; }
void main(){
  vec2 p=vec2(uv.x*uW,uv.y*720.); vec3 c; float u=(p.x+uS*.07)/1344.+uSway.x*.0006;
  if(uMode<.5){ float y=p.y+uSway.y*.5; c=texture(uA,vec2(u,clamp(y/560.+.02,0.,1.))).rgb*uTint; float cl=fbm(vec2(p.x*.003+uT*.03,p.y*.006)); c=mix(c,uFog*1.5,smoothstep(300.,450.,p.y)*(.38+.35*cl)); }
  else { c=bossTex(uA,uXA,p,1.); if(uMix>0.){ float n=fbm(p*.012)*.8+length((p-vec2(uXB.x+uXB.w*uXB.z,280.))/900.)*.5; float e=uMix*1.5-.1; float k=smoothstep(e,e-.06,n); vec3 b=bossTex(uB,uXB,p,1.); c=mix(c,b,k); c+=uGlow*2.2*smoothstep(.09,0.,abs(n-e))*step(.001,uMix)*step(uMix,.999); } c*=mix(vec3(1.),uTint,.35); }
  float y0=uMode<.5?436.:474., y1=uMode<.5?462.:556.;
  if(p.y>y0){ float d=(p.y-150.)/430.; vec2 w=vec2((p.x-uW*.5)/d+uS,1075./d); vec3 g=texture(uG,w/520.).rgb; float big=fbm(w*.0035); g*=(.42+.55*big)*uTint*1.15;
    g*=1.-.45*smoothstep(462.,440.,p.y); float dash=smoothstep(5.,3.,abs(p.y-523.))+smoothstep(6.,4.,abs(p.y-573.)); g+=vec3(.30,.26,.17)*dash*step(.5,fract(w.x/190.))*(.35+.4*big);
    if(uWet>.5){ float pd=smoothstep(.46,.66,fbm(w*.006+3.)); vec2 r=vec2(ns(vec2(p.x*.05,p.y*.3+uT*3.))-.5,0.)*.02; vec3 rf=uMode<.5?texture(uA,vec2(u,clamp((880.-p.y)/560.,0.,1.))+r).rgb*uTint:texture(uA,vec2(clamp((p.x-uXA.x)/uXA.z/1344.,0.,1.),clamp((760.-p.y)/768.,0.,1.))+r).rgb; g=mix(g,rf*.95,pd*.6+.1); }
    vec2 hd=(p-uVan)*vec2(1.,3.6); float a=hd.x>0.?exp(-abs(hd.y)/(30.+hd.x*.34))*exp(-hd.x/520.)*smoothstep(0.,40.,hd.x):0.; g+=g*vec3(2.6,2.1,1.35)*a+vec3(.10,.08,.04)*a;
    g=mix(uFog,g,smoothstep(430.,520.,p.y)*.6+.4); float k=smoothstep(y0,y1,p.y); c=mix(c,g,uMode<.5?k:k*.88); }
  c+=uFlash*vec3(.55,.62,.75)*(1.-uv.y*.6); o=vec4(c,1.); }`;
/* 큰 맵 바닥 : 칸 지도(길, 물, 광장)를 부드럽게 늘려 칠한다 */
const WD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uG,uM; uniform float uW,uT,uWet,uFlash,uNight,uCalm; uniform vec3 uTint,uFog,uGlow,uSoil; uniform vec2 uCam,uVan,uDir,uSize;
${NOISE}
void main(){ vec2 p=vec2(uv.x*uW,uv.y*720.), w=p+uCam; float n1=ns(w*.021), n2=ns(w*.0063+9.), big=fbm(w*.0021);
  vec2 j=(vec2(n1,ns(w*.021+40.))-.5)*26.; vec4 m=texture(uM,(w+j)/uSize);
  vec3 rd=texture(uG,vec2(w.x,w.y*1.18)/560.).rgb, lt=texture(uG,vec2(w.y*1.3,w.x)/910.+.37).rgb; float ll=mix(dot(lt,vec3(.35,.5,.15)),.3,uCalm); rd=mix(rd,vec3(dot(rd,vec3(.34,.5,.16)))*vec3(1.06,1.,.92),uCalm);
  vec3 soil=uSoil*(.35+ll*1.7)*(.62+.6*n2)+uSoil*(ns(w*.16)-.5)*.16; float gl=dot(rd,vec3(.34,.5,.16)); vec3 road=mix(rd,vec3(gl),.25)*.45+mix(vec3(.30,.31,.34),uSoil*1.35,.35)*(.62+.45*big)+(ns(w*.35)-.5)*.03; soil*=.82;
  float R=smoothstep(.42,.58,m.r), B=smoothstep(.4,.6,m.b), Wt=smoothstep(.45,.6,m.g);
  vec3 c=mix(soil,road,R); c=mix(c,rd*(.78+.35*n2)*mix(vec3(1.),uSoil*2.2,.35),B*(1.-R)*.85);
  float eg=m.r-.5; c*=1.-.6*smoothstep(.12,.0,abs(eg+.09))*(1.-B); c+=(uSoil*.32+.09)*smoothstep(.07,.0,abs(eg-.07))*(1.-B)*(1.-Wt)*(.6+.4*n1); c*=uTint*1.02;
  if(uWet>.5){ float pd=smoothstep(.55,.72,fbm(w*.0075+3.))*(R*.8+.2); float sp=ns(vec2(w.x*.06,w.y*.32+uT*2.6)); c=mix(c,uFog*1.7+uGlow*.10*smoothstep(.62,.95,sp)+vec3(.10,.13,.17)*sp,pd*.62); }
  if(Wt>.0){ float a=ns(vec2(w.x*.018+uT*.16,w.y*.05-uT*.22)), b=ns(vec2(w.x*.045-uT*.3,w.y*.11+uT*.13)); vec3 q=uFog*(.75+a*.9)*mix(vec3(.75,.95,1.1),vec3(1.),uNight*0.)+uTint*.16*smoothstep(.66,.92,a*.6+b*.5)+uGlow*.05*b; float bank=smoothstep(.62,.45,m.g); q=mix(q,vec3(.03),bank*.7); c=mix(c,q,Wt); }
  /* 불빛 : 전조등과 차 둘레 */
  vec2 d=(p-uVan)*vec2(1.,1.35); float al=dot(d,uDir), ac=abs(d.x*uDir.y-d.y*uDir.x); float hd=al>0.?exp(-ac/(26.+al*.36))*exp(-al/330.)*smoothstep(0.,60.,al):0.; float hal=exp(-dot(d,d)/90000.);
  c*=uNight+(1.-uNight)*hal; c+=c*vec3(2.5,2.05,1.35)*hd*.9+vec3(.055,.044,.022)*hd;
  vec2 e=min(w,uSize-w); c*=smoothstep(0.,170.,min(e.x,e.y)); c+=uFlash*vec3(.34,.40,.48); o=vec4(c,1.); }`;
const WX = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float uW,uT,uS,uK,uRed,uInf,uFlash; uniform vec3 uFog,uGlow;
${NOISE}
float rain(vec2 p,float s,float sl,float sp){ p.x+=p.y*sl; vec2 q=vec2(p.x*s,p.y*s*.055-uT*sp); vec2 i=floor(q); q.y+=h1(vec2(i.x,3.))*9.; i=floor(q); vec2 f=fract(q); float r=h1(i); return step(.72,r)*smoothstep(.5,.0,abs(f.x-.5)*2.4)*smoothstep(0.,.25,f.y)*smoothstep(1.,.3,f.y); }
vec4 leaf(vec2 p,float s,vec2 v,float dn){ vec2 q=(p+v*uT+vec2(uS*.9,0.))*s; vec2 i=floor(q),f=fract(q)-.5; float r=h1(i); if(r<dn) return vec4(0.); float a=uT*(1.+r*3.)+r*40.; f+=vec2(sin(a*.7),cos(a*.5))*.22; f*=mat2(cos(a),-sin(a),sin(a),cos(a)); f.x*=1.+1.6*abs(sin(a*1.3)); float m=smoothstep(.13,.09,length(f*vec2(1.,1.7))+.03*sin(atan(f.y,f.x)*5.)); return vec4(mix(vec3(.85,.35,.08),vec3(.9,.65,.15),fract(r*17.))*(.45+.5*abs(cos(a))),1.)*m; }
float dot2(vec2 p,float s,vec2 v,float dn,float sz){ vec2 q=(p+v*uT+vec2(uS*.8,0.))*s; vec2 i=floor(q),f=fract(q)-.5; float r=h1(i); f+=vec2(sin(uT*.8+r*30.),cos(uT*.6+r*20.))*.25; return step(dn,r)*smoothstep(sz,0.,length(f))*(.5+.5*r); }
void main(){ vec2 p=vec2(uv.x*uW,uv.y*720.); vec4 c=vec4(0.);
  if(uK<1.5){ float r=rain(p,.055,.16,3.2)*.22+rain(p+31.,.032,.2,2.6)*.24; c=vec4(vec3(.62,.75,.9)*r,r*.4); }
  else if(uK<2.5){ float r=rain(p,.05,.75,3.6)*.24+rain(p+31.,.03,.9,3.)*.26; float w=smoothstep(.55,.8,fbm(vec2(p.x*.004+uT*1.3+uS*.002,p.y*.012)))*.14; c=vec4(vec3(.65,.8,.78)*(r+w),r*.4+w); }
  else if(uK<3.5){ float d=dot2(p,.014,vec2(12.,46.),.6,.07)+dot2(p+90.,.02,vec2(-8.,70.),.7,.08); vec2 s=(p-vec2(uW*.62,250.))/vec2(uW,720.); float g=exp(-dot(s,s)*5.)*.16; c=vec4(vec3(1.,.55,.2)*d*.9+vec3(1.,.42,.14)*g,0.); }
  else if(uK<4.5){ float w=fbm(vec2(p.x*.0032+uT*.9+uS*.002,p.y*.011+uT*.05)); float a=smoothstep(.42,.85,w)*.34; float d=dot2(p,.03,vec2(420.,-30.),.72,.10)*.5; c=vec4(vec3(.86,.62,.33)*(a+d),a+d*.6); }
  else if(uK<5.5){ vec4 l=leaf(p,.0125,vec2(60.,-70.),.62); l=l+leaf(p+300.,.0075,vec2(110.,-105.),.72)*(1.-l.a); c=l; }
  else if(uK<6.5){ float a=smoothstep(.3,.85,fbm(vec2(p.x*.0022+uT*.07+uS*.0011,p.y*.0052-uT*.02)))*.5+smoothstep(.4,.9,fbm(vec2(p.x*.004-uT*.05+uS*.002,p.y*.009+5.)))*.22; a*=smoothstep(-100.,500.,p.y)*.85; c=vec4(vec3(.52,.62,.58)*a,a); }
  else { float s=dot2(p,.03,vec2(40.,-95.),.45,.16)*.7+dot2(p+70.,.016,vec2(75.,-150.),.5,.13)*.95+dot2(p+20.,.007,vec2(130.,-230.),.72,.10)*.6; c=vec4(vec3(.92,.96,1.)*s,s*.9); }
  vec2 v=(uv-.5)*vec2(1.05,1.12); float vg=smoothstep(.38,.86,length(v)); c.rgb*=1.-vg*.6; c.a=c.a+(1.-c.a)*vg*.72;
  float ed=smoothstep(.30,.80,length(v)); c.rgb+=vec3(.75,.04,.02)*ed*uRed*.8; 
  if(uInf>0.){ float vn=smoothstep(.12,.0,abs(fbm(p*.008+2.)-.5))*smoothstep(.44-uInf*.05,.74,length(v)); float pl=.75+.25*sin(uT*1.6); c.rgb*=1.-vn*uInf*pl; c.a=c.a+(1.-c.a)*vn*uInf*pl; }
  c.rgb+=uFlash*.10; o=c; }`;
const SV = `#version 300 es
in vec2 p; in vec2 t; in vec4 c; in vec2 e; uniform vec2 uR; uniform vec3 uCam; out vec2 v; out vec4 vc; out vec2 ve; void main(){ v=t; vc=c; ve=e; vec2 q=(p+uCam.xy)/uR*2.-1.; gl_Position=vec4(q.x,-q.y,0.,1.); }`;
const SF = `#version 300 es
precision mediump float; in vec2 v; in vec4 vc; in vec2 ve; uniform sampler2D uTex,uTx2; out vec4 o; void main(){ float two=step(1.5,ve.y); vec4 t=mix(texture(uTex,v),texture(uTx2,v),two); vec4 c=vec4(t.rgb*vc.rgb,t.a)*vc.a; c.rgb=mix(c.rgb,min(vc.rgb,vec3(1.))*c.a,ve.y-two*2.); o=vec4(c.rgb,c.a*(1.-ve.x)); }`;
const R = G.R = { W:1280, H:720, tex:{}, ok:false };
let gl, pb, pw, ps, pd, maskT, quad, vb, vao, buf = new Float32Array(9000 * 40), n = 0, idx;
const MAXQ = 9000;
function prog(v, f, attrs) { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < c; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } p.u = u; return p; }
function setup() {
  pb = prog(VS, BG, ['p']); pw = prog(VS, WX, ['p']); pd = prog(VS, WD, ['p']); ps = prog(SV, SF, ['p', 't', 'c', 'e']);
  quad = gl.createVertexArray(); gl.bindVertexArray(quad); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  vao = gl.createVertexArray(); gl.bindVertexArray(vao); vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [[0, 2, 0], [1, 2, 8], [2, 4, 16], [3, 2, 32]].forEach(([i, s, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 40, o); });
  idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); const ia = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i++) ia.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ia, gl.STATIC_DRAW); gl.bindVertexArray(null);
}
R.init = cv => {
  R.cv = cv; gl = R.gl = cv.getContext('webgl2', { alpha:false, antialias:false, powerPreference:'high-performance' }); if (!gl) return false; setup(); R.ok = true;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R.ok = false; });
  cv.addEventListener('webglcontextrestored', () => { setup(); R.ok = true; const L = Object.keys(R.tex); R.tex = {}; R.atlasT = null; R.sheetT = null; const sh = R.sheetId, mk = R.maskOf; R.sheetId = null; if (sh) R.sheet(sh); if (mk) R.mask(mk); R.loadAtlas().then(() => Promise.all(L.map(k => R.load(k, k.indexOf('ground') >= 0 || k.indexOf('pano') >= 0)))); });
  return true;
};
R.resize = () => { const w = innerWidth, h = innerHeight, asp = Math.min(2.4, Math.max(1.45, w / h)); R.W = Math.round(720 * asp); const q = G.M.s && G.M.s.set.q === 0 ? 540 : [900, 720, 540][R.lv || 0], ph = Math.min(q, Math.round(h * (devicePixelRatio || 1))); R.cv.height = ph; R.cv.width = Math.round(ph * asp); };
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('이미지 없음: ' + src)); i.src = src; });
R.img = img;
function up(src, rep, pre) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const m = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, m); return t; }
R.load = async (k, rep) => { if (R.tex[k]) return; const i = await img('art/' + k + '.webp'); if (!R.tex[k]) R.tex[k] = up(i, rep); };
R.free = keep => { for (const k in R.tex) if (!keep.includes(k)) { gl.deleteTexture(R.tex[k]); delete R.tex[k]; } };
/* 아틀라스 : 그림 + 실행 시 그리는 효과 조각 */
R.loadAtlas = async () => {
  const i = await img('art/atlas.webp'), A = R.A = Object.assign({}, G.ATLAS), S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d', { willReadFrequently:true }); c.drawImage(i, 0, 0);
  const X = 1536, Y = 1536, cell = (nm, cx, cy, w, h, f) => { c.save(); c.translate(X + cx, Y + cy); c.beginPath(); c.rect(0, 0, w, h); c.clip(); f(c, w, h); c.restore(); A[nm] = { x:X + cx + 1, y:Y + cy + 1, w:w - 2, h:h - 2 }; };
  const rad = (stops, k) => (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2 * (k || .97)); stops.forEach(([o, a]) => g.addColorStop(o, a)); c.fillStyle = g; c.fillRect(0, 0, w, h); };
  c.clearRect(X, Y, 512, 512);
  cell('glow', 0, 0, 128, 128, rad([[0, 'rgba(255,255,255,1)'], [.2, 'rgba(255,255,255,.62)'], [.5, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]));
  cell('dot', 128, 0, 32, 32, rad([[0, '#fff'], [.6, '#fff'], [1, 'rgba(255,255,255,0)']]));
  cell('shadow', 160, 0, 96, 48, (c, w, h) => { c.scale(1, .5); rad([[0, 'rgba(0,0,0,.85)'], [.5, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']])(c, 96, 96); });
  cell('smoke', 0, 128, 128, 128, (c, w, h) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 6 + (i * 37 % 30), x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = 16 + i * 7 % 14, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } });
  cell('ring', 128, 128, 128, 128, rad([[0, 'rgba(255,255,255,0)'], [.68, 'rgba(255,255,255,.05)'], [.86, 'rgba(255,255,255,.95)'], [.93, 'rgba(255,255,255,.4)'], [1, 'rgba(255,255,255,0)']]));
  cell('beam', 256, 0, 128, 32, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.38, 'rgba(255,255,255,.25)'); g.addColorStop(.5, '#fff'); g.addColorStop(.62, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  cell('streak', 256, 32, 128, 16, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 8); c.lineTo(w, 3); c.lineTo(w, 13); c.fill(); });
  cell('px', 384, 0, 16, 16, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 16, 16); });
  cell('blade', 256, 64, 96, 96, c => { c.translate(48, 48); c.fillStyle = '#8d8f92'; c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = i % 2 ? 34 : 45; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); const g = c.createRadialGradient(-8, -10, 4, 0, 0, 36); g.addColorStop(0, '#f2efe6'); g.addColorStop(1, '#4c4a4a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 31, 0, 7); c.fill(); c.fillStyle = '#7a1f12'; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); });
  cell('shell', 352, 64, 48, 48, c => { c.translate(24, 24); const g = c.createRadialGradient(-6, -6, 2, 0, 0, 18); g.addColorStop(0, '#d8cdb9'); g.addColorStop(1, '#2a2523'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); });
  cell('mark', 384, 128, 128, 128, c => { c.translate(64, 64); c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.stroke(); c.lineWidth = 9; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(34, 0); c.lineTo(60, 0); c.stroke(); } });
  '0123456789K.'.split('').forEach((ch, i) => cell('d' + ch, i * 42, 264, 42, 56, c => { c.font = '900 50px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.9)'; c.strokeText(ch, 21, 30); c.fillStyle = '#fff'; c.fillText(ch, 21, 30); }));
  R.atlasT = up(c.getImageData(0, 0, S, S), false, true);
};
/* 도시별 건물 묶음 */
R.sheet = async id => { if (R.sheetId === id && R.sheetT) return; const i = await img('art/city_' + id + '.webp'); if (R.sheetT) gl.deleteTexture(R.sheetT); R.sheetT = up(i, false, true); R.sheetId = id; for (const k in R.A) if (R.A[k].t) delete R.A[k]; const S = G.SHEET[id]; for (const k in S) R.A['@' + k] = { ...S[k], t:1 }; };
R.mask = m => { R.maskOf = m; const n = G.GW * G.GH, d = new Uint8Array(n * 4), T = G.TT; for (let i = 0; i < n; i++) { const c = m.g[i]; d[i * 4] = c === T.ROAD || c === T.BRIDGE ? 255 : 0; d[i * 4 + 1] = c === T.WATER ? 255 : 0; d[i * 4 + 2] = c === T.PLAZA ? 255 : 0; d[i * 4 + 3] = 255; } if (maskT) gl.deleteTexture(maskT); maskT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, maskT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, G.GW, G.GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
R.ground = o => { gl.viewport(0, 0, R.cv.width, R.cv.height); gl.disable(gl.BLEND); gl.useProgram(pd); gl.bindVertexArray(quad); const u = pd.u, C = o.city; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.tex[o.g] || null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, maskT); gl.uniform1i(u.uG, 0); gl.uniform1i(u.uM, 1); gl.uniform1f(u.uW, R.W); gl.uniform1f(u.uT, o.t % 3600); gl.uniform1f(u.uWet, C.wet); gl.uniform1f(u.uCalm, C.calm || 0); gl.uniform1f(u.uFlash, o.flash || 0); gl.uniform1f(u.uNight, C.night); gl.uniform3fv(u.uTint, C.tint); gl.uniform3fv(u.uFog, C.fog); gl.uniform3fv(u.uGlow, C.glow); gl.uniform3fv(u.uSoil, C.soil); gl.uniform2f(u.uCam, o.cx, o.cy); gl.uniform2f(u.uVan, o.vx, o.vy); gl.uniform2f(u.uDir, o.dx, o.dy); gl.uniform2f(u.uSize, G.MW, G.MH); gl.drawArrays(gl.TRIANGLES, 0, 3); };
/* 배처 */
R.begin = () => { n = 0; };
const q = (x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1, r, g, b, a, ad, fl) => { if (n >= MAXQ) return; let i = n++ * 40; const P = [x0, y0, u0, v0, x1, y1, u1, v0, x2, y2, u0, v1, x3, y3, u1, v1]; for (let k = 0; k < 16; k += 4) { buf[i++] = P[k]; buf[i++] = P[k + 1]; buf[i++] = P[k + 2]; buf[i++] = P[k + 3]; buf[i++] = r; buf[i++] = g; buf[i++] = b; buf[i++] = a; buf[i++] = ad; buf[i++] = fl; } };
const WH = [1, 1, 1];
/* 중심 기준 회전 스프라이트. ax,ay = 회전축(0..1) */
R.spr = (nm, x, y, w, h, rot, col, a, add, flash, flip, ax, ay) => { const s = R.A[nm]; if (!s) return; col = col || WH; if (a === undefined) a = 1; ax = ax === undefined ? .5 : ax; ay = ay === undefined ? .5 : ay; const c = Math.cos(rot || 0), i = Math.sin(rot || 0), l = -w * ax, t = -h * ay, r = l + w, b = t + h; const S = s.t ? 1024 : 2048; let u0 = s.x / S, u1 = (s.x + s.w) / S; if (flip) [u0, u1] = [u1, u0]; q(x + l * c - t * i, y + l * i + t * c, x + r * c - t * i, y + r * i + t * c, x + l * c - b * i, y + l * i + b * c, x + r * c - b * i, y + r * i + b * c, u0, s.y / S, u1, (s.y + s.h) / S, col[0], col[1], col[2], a, add || 0, (flash || 0) + (s.t ? 2 : 0)); };
/* 발밑 기준, 비틀거리는 띠 스프라이트 */
R.body = (nm, x, y, h, o) => { const s = R.A[nm]; if (!s) return; const w = h * s.w / s.h, N = 7, f = o.flip, col = o.col || WH; let px = 0; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, fx = v => o.lean * h * (1 - v) * (1 - v * .3) + Math.sin(o.ph * 2 + v * 4) * o.sway * h * (.35 + v * .8) * (v > .97 ? .4 : 1), sq = o.sq || 1, X0 = x + fx(a), X1 = x + fx(b), Y0 = y - h * sq * (1 - a), Y1 = y - h * sq * (1 - b); let u0 = s.x / 2048, u1 = (s.x + s.w) / 2048; if (f) [u0, u1] = [u1, u0]; const cut = o.cut || 0; if (1 - b < cut) continue; q(X0 - w / 2, Y0 + cut * h, X0 + w / 2, Y0 + cut * h, X1 - w / 2, Y1 + cut * h, X1 + w / 2, Y1 + cut * h, u0, (s.y + s.h * a) / 2048, u1, (s.y + s.h * b) / 2048, col[0], col[1], col[2], o.a === undefined ? 1 : o.a, 0, o.flash || 0); } };
R.line = (nm, x0, y0, x1, y1, w, col, a, add) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); R.spr(nm, (x0 + x1) / 2, (y0 + y1) / 2, l, w, Math.atan2(dy, dx), col, a, add === undefined ? 1 : add); };
R.flush = (cx, cy) => { if (!n) return; gl.useProgram(ps); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 40); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.atlasT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.sheetT || R.atlasT); gl.uniform1i(ps.u.uTex, 0); gl.uniform1i(ps.u.uTx2, 1); gl.uniform2f(ps.u.uR, R.W, 720); gl.uniform3f(ps.u.uCam, cx || 0, cy || 0, 0); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); n = 0; };
const FXN = { rain:1, storm:2, ember:3, sand:4, leaf:5, fog:6, snow:7 };
R.bg = o => { gl.viewport(0, 0, R.cv.width, R.cv.height); gl.disable(gl.BLEND); gl.useProgram(pb); gl.bindVertexArray(quad); const u = pb.u; [o.a, o.b || o.a, o.g].forEach((k, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, R.tex[k] || null); }); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uG, 2); const C = o.city; gl.uniform1f(u.uW, R.W); gl.uniform1f(u.uT, o.t); gl.uniform1f(u.uS, o.scroll % 4742400); gl.uniform1f(u.uMode, o.boss ? 1 : 0); gl.uniform1f(u.uMix, o.mix || 0); gl.uniform1f(u.uWet, C.wet); gl.uniform1f(u.uFlash, o.flash || 0); gl.uniform1f(u.uHit, o.hit || 0); gl.uniform1f(u.uHurt, o.hurt || 0); gl.uniform3fv(u.uTint, C.tint); gl.uniform3fv(u.uFog, C.fog); gl.uniform3fv(u.uGlow, C.glow); gl.uniform4fv(u.uXA, o.xa || [0, 0, 1, 700]); gl.uniform4fv(u.uXB, o.xb || [0, 0, 1, 700]); gl.uniform2f(u.uVan, o.vx || -999, o.vy || 0); gl.uniform2f(u.uSway, o.sx || 0, o.sy || 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
R.wx = o => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pw); gl.bindVertexArray(quad); const u = pw.u, C = o.city; gl.uniform1f(u.uW, R.W); gl.uniform1f(u.uT, o.t % 3600); gl.uniform1f(u.uS, o.scroll % 100000); gl.uniform1f(u.uK, FXN[C.fx]); gl.uniform1f(u.uRed, o.red || 0); gl.uniform1f(u.uInf, o.inf || 0); gl.uniform1f(u.uFlash, o.flash || 0); gl.uniform3fv(u.uFog, C.fog); gl.uniform3fv(u.uGlow, C.glow); gl.drawArrays(gl.TRIANGLES, 0, 3); };
R.lost = () => gl.isContextLost();
})(window.G);
