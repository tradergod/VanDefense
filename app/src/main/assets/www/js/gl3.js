/* 3D 화면 엔진 (WebGL2, 외부 라이브러리 없음) : 그림자, 전조등, 안개, 젖은 길, 빛 번짐, 유화 마무리 */
(function (G) {
'use strict';
const R = G.R = { W:1280, ok:false, lv:0, oil:1, draws:0, tris:0 }, X = G.X = {}; let gl, cv;
/* 화질 단계 : 세로 해상도, 계단 줄이기, 불빛 수, 유화 마무리, 빗줄기, 전조등 그림자, 정밀한 망자를 쓰는 거리(m), 작은 장식을 그리는 거리(m), 보스 모형 */
const QL = R.QL = [{ n:'최고', h:900, ms:4, li:8, oil:1, rain:1500, hs:1, lod:24, far:60, big:0 }, { n:'높음', h:720, ms:2, li:8, oil:0, rain:900, hs:1, lod:13, far:40, big:1 }, { n:'보통', h:560, ms:2, li:6, oil:0, rain:500, hs:1, lod:13, far:30, big:1 }, { n:'낮음', h:480, ms:0, li:4, oil:0, rain:300, hs:0, lod:8, far:20, big:1 }]; R.q = QL[0];
R.level = i => { R.lv = Math.max(0, Math.min(QL.length - 1, i | 0)); R.q = QL[R.lv]; R.resize(); };
/* ---------- 행렬 (열 우선) ---------- */
const mul = X.mul = (a, b, o = new Float32Array(16)) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
X.persp = (f, as, n, z) => { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / as; o[5] = t; o[10] = (z + n) / (n - z); o[11] = -1; o[14] = 2 * z * n / (n - z); return o; };
X.ortho = (w, h, n, z) => { const o = new Float32Array(16); o[0] = 1 / w; o[5] = 1 / h; o[10] = 2 / (n - z); o[14] = (z + n) / (n - z); o[15] = 1; return o; };
const nrm = X.nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, crs = X.crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = X.dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
X.look = (e, t, u = [0, 1, 0]) => { const f = nrm([t[0] - e[0], t[1] - e[1], t[2] - e[2]]), s = nrm(crs(f, u)), v = crs(s, f); return new Float32Array([s[0], v[0], -f[0], 0, s[1], v[1], -f[1], 0, s[2], v[2], -f[2], 0, -dot(s, e), -dot(v, e), dot(f, e), 1]); };
/* 자리, 요(y축), 피치(z축), 롤(x축), 크기 */
X.trs = (x, y, z, ry = 0, rz = 0, rx = 0, s = 1, sy = s) => { const a = Math.cos(ry), b = Math.sin(ry), c = Math.cos(rz), d = Math.sin(rz), e = Math.cos(rx), f = Math.sin(rx); return new Float32Array([a * c * s, d * s, -b * c * s, 0, (-a * d * e + b * f) * sy, c * e * sy, (b * d * e + a * f) * sy, 0, (a * d * f + b * e) * s, -c * f * s, (-b * d * f + a * e) * s, 0, x, y, z, 1]); };
/* ---------- 셰이더 ---------- */
const FRAME = `layout(std140) uniform F{ mat4 VP,SV,HV; vec4 cam,sun,sunc,skyc,gndc,fog,fog2,hp,hd,hc,misc; vec4 L[16]; };`;
const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM; layout(location=4) in vec2 aU; layout(location=5) in vec4 aB; layout(location=6) in vec4 aW;
uniform mat4 uM; uniform vec4 uQ;
#ifdef DEPTH
uniform mat4 uVP;
#else
out vec3 vP,vN,vR; out vec4 vC; out vec4 vM; out vec2 vU; flat out int vT;
#endif
#ifdef SKIN
uniform vec4 uB[60];
#endif
#ifdef TUBE
uniform vec4 uTP[6]; uniform vec4 uTC;
vec4 cr(float t){ float q=clamp(t,0.,.9999)*5.; int i=int(q); q-=float(i); vec4 a=uTP[max(i-1,0)],b=uTP[i],c=uTP[min(i+1,5)],d=uTP[min(i+2,5)]; return b+.5*q*(c-a+q*(2.*a-5.*b+4.*c-d+q*(3.*(b-c)+d-a))); }
#endif
void main(){
 vec3 p=aP*uQ.w+uQ.xyz, n=aN.xyz;
#ifdef TUBE
 vec4 c=cr(aP.x), c2=cr(aP.x+.01), c0=cr(aP.x-.01); vec3 t=normalize(c2.xyz-c0.xyz+1e-5), s=normalize(cross(t,vec3(.13,.31,.94))), u=cross(s,t); n=s*aP.y+u*aP.z; p=c.xyz+n*max(c.w,.002);
#endif
#ifdef SKIN
 vec3 q=vec3(0),m=vec3(0); for(int i=0;i<4;i++){ int b=int(aB[i])*3; float w=aW[i]; if(w>0.){ vec4 h=vec4(p,1.); q+=w*vec3(dot(uB[b],h),dot(uB[b+1],h),dot(uB[b+2],h)); m+=w*vec3(dot(uB[b].xyz,n),dot(uB[b+1].xyz,n),dot(uB[b+2].xyz,n)); } } vec3 rest=p; p=q; n=m;
#endif
 vec4 w=uM*vec4(p,1.);
#ifdef DEPTH
 gl_Position=uVP*w;
#else
 vP=w.xyz; vN=mat3(uM)*n; vC=aC; vM=aM; vT=int(aM.z*255.+.5); vU=aU;
 #ifdef SKIN
 vR=rest;
 #else
 vR=p;
 #endif
 #ifdef TUBE
 vR=vec3(aP.x*9.,aP.yz); vC=vec4(uTC.rgb,1.); vM=vec4(0.,.8,0.,uTC.a); vT=4;
 #endif
 gl_Position=VP*w;
#endif
}`;
const FS = `
in vec3 vP,vN,vR; in vec4 vC; in vec4 vM; in vec2 vU; flat in int vT; out vec4 o;
uniform mediump sampler2D uDet,uGnd,uSgn; uniform mediump sampler2DShadow uS1,uS2; uniform vec4 uTint,uFx; /* uFx: 번쩍임, 사라짐, 안개 배율, 빛 배율 */
float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float sh(mediump sampler2DShadow s,vec4 c,float px,float bias){ vec3 q=c.xyz/c.w*.5+.5; if(q.x<.002||q.x>.998||q.y<.002||q.y>.998||q.z>1.) return 1.; q.z-=bias; float r=0.; r+=texture(s,q+vec3(-.6,-.4,0)*px); r+=texture(s,q+vec3(.6,-.6,0)*px); r+=texture(s,q+vec3(-.4,.7,0)*px); r+=texture(s,q+vec3(.7,.5,0)*px); return r*.25; }
vec4 tri(vec3 p,vec3 n,float s){ vec3 a=abs(n); a=pow(a,vec3(3.)); a/=a.x+a.y+a.z; return texture(uDet,p.zy*s)*a.x+texture(uDet,p.xz*s)*a.y+texture(uDet,p.xy*s)*a.z; }
void main(){
 int ty=vT; vec3 N=normalize(vN), V=cam.xyz-vP; float D=length(V); V/=D; float t=cam.w; vec3 A=vC.rgb*vC.rgb; float ao=vC.a, gl=vM.y, wet=misc.x; vec3 E=vec3(0);

#ifdef CUT
 if(uFx.y>0.){ float q=texture(uDet,vR.xy*.6+vR.z*.37).g; if(q<uFx.y*1.05) discard; E+=vec3(1.6,.5,.12)*smoothstep(.09,0.,q-uFx.y*1.05)*step(.01,uFx.y); }
#endif
 float up=clamp(N.y,0.,1.);
 if(ty==3){ /* 길 */
  vec3 g=texture(uGnd,vP.xz*.115).rgb; vec4 d=texture(uDet,vP.xz*.045), d2=texture(uDet,vP.xz*.31); float cr=dot(g,vec3(.34)); vec3 as=mix(vec3(.115,.118,.125),g*g*1.6,.55)*(.65+.7*d2.r); float wr=smoothstep(.28,.62,d.g+d2.g*.35), v=vU.y, u=vU.x, aw=fwidth(v)+.012;
  float ln=smoothstep(.09+aw,.09,abs(abs(v)-5.85)); float ds=smoothstep(.08+aw,.08,abs(abs(v)-1.72))*smoothstep(.5,.46,abs(fract(u/7.)-.5)*1.95+.0); if(vM.w<.5){ as=mix(as,vec3(.52,.5,.44),(ln+ds)*wr*.8); as=mix(as,vec3(.6,.38,.06),smoothstep(.07+aw,.07,abs(abs(v+5.35)-.0))*wr*.75); }
  float pd=smoothstep(.50,.40,d.a+cr*.10+(1.-up))*wet; vec2 rp=vec2(0); if(misc.y>0.){ for(int i=0;i<2;i++){ vec2 q=vP.xz*(1.7+float(i)*.9)+float(i)*7.3, c=floor(q), f=fract(q)-.5; float h=hs(c), k=fract(t*1.5+h), r=length(f); rp+=f/(r+.01)*sin((r-k*.5)*42.)*smoothstep(.09,0.,abs(r-k*.5))*(1.-k); } }
  A=as*mix(1.,.42,pd); gl=mix(.46+.3*wet*d2.g,.985,pd); vec2 nn=(texture(uDet,vP.xz*.6).rg-.5)*.42*(1.-pd)+(vec2(cr)-texture(uGnd,vP.xz*.115+vec2(.004)).rg)*1.4*(1.-pd)+rp*.14*pd*smoothstep(38.,8.,D); N=normalize(N+vec3(nn.x,0,nn.y)); ao*=mix(.55+.75*cr,1.,pd);
 } else if(ty==1){ /* 건물 겉면 */
  vec2 c=floor(vU), f=fract(vU), w=fwidth(vU)+.001; float sd=floor(vM.w*255.+.5), h=hs(c+sd), h2=hs(c*1.7+sd+3.); vec4 d=tri(vP,N,.13); float far=clamp(max(w.x,w.y)*1.4-.35,0.,1.);
  float wx=smoothstep(.13-w.x,.13+w.x,f.x)*smoothstep(.87+w.x,.87-w.x,f.x), wy=smoothstep(.26-w.y,.26+w.y,f.y)*smoothstep(.84+w.y,.84-w.y,f.y), win=wx*wy; float mu=smoothstep(.02+w.x,.02,abs(f.x-.5)); win*=1.-mu*.8; float lit=step(.875,h)*step(.5,sd>250.?0.:1.); vec3 lc=h2<.55?vec3(1.,.58,.22):h2<.8?vec3(.55,.85,1.):vec3(1.,.28,.35); float fl=h2>.9?step(.3,sin(t*9.+h*40.)*sin(t*3.1+h*17.)+.6):1.;
  A*=.55+.9*d.r; A*=1.-.45*smoothstep(.35,.0,f.y)*(1.-wy)*wx*d.g*1.5; float br=step(.72,h2)*step(h,.5); A=mix(A,mix(vec3(.012,.016,.022),vec3(.004),br),win*(1.-far*.4)); gl=mix(.25,br>.5?.2:.93,win); float cu=.55+.45*step(f.y,.45+.3*h2)+.25*sin(f.x*30.); E+=lc*lc*lit*fl*mix(win*cu,.33,far)*1.5; N=normalize(N+(d.rgb-.5)*.25*(1.-win)); ao*=mix(1.,.8,win);
 } else if(ty==2){ vec4 s=texture(uSgn,vU); A=s.rgb*s.rgb*.55; float k=vM.x*4.; if(vM.w>.6) k*=.35+.65*step(-.4,sin(t*13.+vM.w*90.)*sin(t*2.3+vM.w*50.)); E+=s.rgb*s.rgb*k; gl=.6;
 } else if(ty==9){ vec2 q=vP.xz*.09; vec2 n1=texture(uDet,q+t*.012).rg+texture(uDet,q*2.3-t*.017).rg-1.; N=normalize(vec3(n1.x*.5,1.,n1.y*.5)); A=vec3(.006,.014,.018); gl=.97;
 } else { float sc=ty==4||ty==5||ty==6?.21:.55; if(ty==8) sc=.42; if(vC.a<0.) sc=1.; vec4 d=tri(vR,N,sc*uTint.a), d2=tri(vR,N,sc*uTint.a*3.7);
  A*=.5+.72*d.r+.34*d2.r; N=normalize(N+(d2.rgb-.5)*.42+(d.gbr-.5)*.30); gl=clamp(gl*(.6+.8*d2.g),0.,.97);
  if(ty==8){ /* 칠이 벗겨진 쇠 */ float lo=smoothstep(1.5,.35,vR.y)*.17, r=smoothstep(.70,.80,d.g*.62+d2.g*.42+lo); A=mix(A,vec3(.10,.034,.013)*(.5+d2.r),r*.88); float st=smoothstep(.58,.75,texture(uDet,vec2((vR.x+vR.z)*.9,vR.y*.07)).g+lo*.5); A=mix(A,A*vec3(.5,.34,.2),st*.6); gl=mix(gl,.2,r); }
  if(ty==4){ vec4 d3=tri(vR,N,uTint.a*.075); float ck=smoothstep(.05,.0,abs(d3.b-.5+.10*(d2.g-.5)))*smoothstep(.40,.68,d3.a+vM.w*.18), pu=.55+.45*sin(t*2.2+vR.y*.55+d.a*5.); E+=vec3(2.2,.25,.04)*ck*pu*vM.w*uFx.w*1.5; }
  if(ty==5){ float q=.55+.45*sin(t*3.1+vR.y*1.3+vR.x); E+=A*(1.1+1.6*q)*(.5+d.r)*uFx.w; }
  if(ty==6){ float vn=smoothstep(.08,.0,abs(d.b-.5)); A*=1.-.5*vn; float bk=clamp(dot(-N,sun.xyz)*.5+.6,0.,1.); A*=.35+.9*d.a; E+=A*bk*(.55+.2*sin(t*1.3))*(.4+1.2*smoothstep(26.,6.,vR.y))*uFx.w; ao=1.; }
 }
 if(vM.x>0.&&ty!=2) E+=A*vM.x*5.*uFx.w; A*=uTint.rgb;
 if(wet>0.&&ty!=3&&ty!=9){ gl=mix(gl,max(gl,.8),wet*(.35+.5*up)); A*=1.-.22*wet*up; }
 /* 빛 */
 float ro=1.-gl; ro=max(ro*ro,.018); float NV=max(dot(N,V),.02); vec3 F0=vec3(.045)+A*.12*gl; vec3 C=vec3(0);
 #define SPEC(l) float NL=max(dot(N,l),0.); vec3 H=normalize(l+V); float nh=max(dot(N,H),0.), a2=ro*ro+.0006, dn=nh*nh*(a2-1.)+1.; vec3 sp=(F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.))*min(a2/(3.14*dn*dn)*.25/(NV*.5+.3),24.);
 { vec3 l=sun.xyz; SPEC(l) float s=NL>0.?sh(uS1,SV*vec4(vP+N*.06,1.),misc.z,.0011):0.; C+=(A*(NL*.85+.15*max(dot(N,l)*.5+.5,0.)*ao)+sp*NL)*sunc.rgb*s+A*sunc.rgb*.06*ao; }
 { vec3 l=hp.xyz-vP; float d=length(l); l/=d; float c=dot(-l,hd.xyz); if(c>hp.w&&d<hc.w){ SPEC(l) float k=smoothstep(hp.w,hd.w,c)*pow(1.-d/hc.w,1.3)/(1.+d*d*.0022); float s=fog2.z>.5?1.:sh(uS2,HV*vec4(vP+N*.05,1.),misc.w,.0009); C+=(A*(ty==3?.42+NL*.6:NL*.85+.15)+sp*NL)*hc.rgb*k*s; } }
 for(int i=0;i<8;i++){ vec4 p=L[i*2]; if(p.w<=0.) continue; vec3 l=p.xyz-vP; float d=length(l); if(d>p.w) continue; l/=d; SPEC(l) float k=1.-d/p.w; k=k*k/(1.+d*d*.06); C+=(A*(NL*.8+.2*ao)+sp*NL)*L[i*2+1].rgb*k; }
 vec3 am=mix(gndc.rgb,skyc.rgb,N.y*.5+.5)*ao; C+=A*am; vec3 r=reflect(-V,N); float fr=pow(1.-NV,5.); vec3 sk=mix(fog.rgb*1.5,skyc.rgb*1.3,clamp(r.y*1.6,0.,1.)); C+=sk*(F0+(1.-F0)*fr)*gl*gl*ao*1.1;
 if(ty!=3) C+=skyc.rgb*pow(1.-NV,3.)*.75*ao*(.4+A*3.); /* 가장자리 빛 */
 C+=E; C=C*(1.+uFx.x*1.6)+vec3(1.5,1.1,.7)*uFx.x*(.05+pow(1.-NV,2.5));
 float hgt=exp(-max(vP.y,0.)*fog2.x), f=1.-exp(-D*fog.w*uFx.z*(.35+.9*hgt)); vec3 fc=fog.rgb*(1.+fog2.y*pow(max(dot(-V,hd.xyz),0.),6.)); o=vec4(mix(C,fc,f),1.);
}`;
const SKYF = `in vec2 v; out vec4 o; uniform mat4 uI; uniform mediump sampler2D uDet; uniform vec4 uSky; float hs(float p){ return fract(sin(p*127.1)*43758.5); }
void main(){ vec4 a=uI*vec4(v,1.,1.); vec3 d=normalize(a.xyz/a.w-cam.xyz); float t=cam.w, h=max(d.y,0.); vec2 q=d.xz/(h+.13); float c=texture(uDet,q*.035+t*.0016).a*.6+texture(uDet,q*.09-t*.0024).r*.3+texture(uDet,q*.24+t*.004).g*.16; c=smoothstep(.42,.72,c); vec3 z=mix(fog.rgb*1.25,skyc.rgb*.34,smoothstep(.0,.5,h)); z=mix(z,fog.rgb*.5,c*.75); z+=vec3(.55,.06,.045)*uSky.x*exp(-h*9.)*(.6+.4*c); z+=sunc.rgb*c*uSky.y*(.25+.75*texture(uDet,q*.05).g);
 /* 노을 : 지지 않는 해, 붉게 타는 구름 */ if(uSky.z>0.){ float s=max(dot(d,sun.xyz),0.), k=exp(-h*3.2); vec3 w=vec3(1.,.36,.07); z=mix(z,vec3(.050,.036,.105),smoothstep(.10,.55,h)*.85); z+=w*uSky.z*(.05*k+.42*pow(s,5.)*k+.55*pow(s,40.)); float r=texture(uDet,q*.055+vec2(t*.0021,.3)).r*.6+texture(uDet,q*.17-t*.003).g*.4; float cl=smoothstep(.40,.66,r); z=mix(z,vec3(.075,.030,.070)+vec3(1.25,.27,.05)*(.10+.9*pow(s,3.))*uSky.z*(1.-smoothstep(.40,.60,r)*.62),cl*.8*smoothstep(.02,.16,h)); z+=vec3(3.4,1.9,.75)*uSky.z*smoothstep(.9978,.9986,s)*(1.-.8*cl); }
 /* 먼 도시의 윤곽 */ float an=atan(d.z,d.x)*38.; for(int i=0;i<2;i++){ float k=float(i), u=an*(1.+k*.6)+k*9., b=floor(u), H=.035+.10*pow(hs(b+k*31.),2.)+.03*hs(floor(u*.21)+k); if(d.y<H&&d.y>-.1){ vec3 w=mix(fog.rgb*(.82-.22*k),fog.rgb,.35); vec2 g=vec2(fract(u)*5.,d.y*150.); float l=step(.93,hs(dot(floor(g),vec2(7.1,113.))+b))*step(.25,fract(g.y))*step(.2,fract(g.x)); z=w+vec3(1.,.5,.22)*l*.5; } }
 z=mix(z,fog.rgb,smoothstep(.05,-.02,d.y)); o=vec4(z,1.); }`;
const QV = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aU; layout(location=2) in vec4 aC; out vec4 u; out vec4 c; out float dd; void main(){ u=aU; c=aC; dd=distance(aP,cam.xyz); gl_Position=VP*vec4(aP,1.); }`;
const QF = `in vec4 u; in vec4 c; in float dd; out vec4 o; uniform mediump sampler2D uDet,uGly; /* u: uv, 종류, 더하기 */
void main(){ vec2 p=clamp(u.xy*2.-1.,-1.,1.); float r=length(p), a=0.; vec3 C=c.rgb; int k=int(u.z+.5); float t=cam.w;
 if(k==0){ a=exp(-r*r*4.5)-.011; a+=.6*exp(-r*r*34.); } else if(k==1){ vec4 n=texture(uDet,u.xy*.42+c.a*.13+C.r*.7); a=smoothstep(1.,.15,r+(n.g-.5)*1.15)*.9; C*=.7+.65*n.r; } else if(k==2){ a=smoothstep(1.,0.,abs(p.y))*smoothstep(1.,.3,abs(p.x)); } else if(k==3){ a=smoothstep(.075,.0,abs(r-.9)); } else if(k==4){ a=smoothstep(1.,.0,abs(p.y)); a=a*a+smoothstep(.35,0.,abs(p.y)); }
 else if(k==5){ if(r>1.) discard; float g=u.w; a=.20+.6*smoothstep(.86,1.,r)+.5*step(r,g)*smoothstep(g-.35,g,r)+.12*step(.5,fract((p.x+p.y)*4.-t*1.2)); o=vec4(C*c.a*a,c.a*a*.45); return; }
 else if(k==6){ float g=u.w, e=abs(p.y); a=.16+.75*smoothstep(.88,1.,e)+.35*step(e,g)+.14*step(.5,fract(u.x*14.+abs(p.y)*1.5-t*2.)); o=vec4(C*c.a*a,c.a*a*.45); return; }
 else if(k==7){ vec4 g=texture(uGly,u.xy); o=vec4(C*g.r,g.a)*c.a; return; } else if(k==8){ float w=mix(.10,1.,u.x); a=smoothstep(w,0.,abs(p.y))*pow(max(0.,1.-u.x),1.7)*smoothstep(0.,.03,u.x)*(.6+.7*texture(uDet,vec2(u.x*.7-t*.05,u.y*.5)).g); }
 else if(k==9){ float an=atan(p.y,p.x); a=smoothstep(.07,0.,abs(r-.86))*step(.25,fract(an*.6366+t*.4))+smoothstep(.06,0.,abs(r-.55))*.6+smoothstep(.05,0.,min(abs(p.x),abs(p.y)))*step(.62,r)*step(r,1.); } else if(k==10){ a=smoothstep(1.,.2,r)*.85; } else if(k==11){ a=(1.-u.y)*(1.-u.y)*smoothstep(1.,.2,abs(p.x)); }
 a*=c.a; float fk=exp(-dd*fog.w*.5); a*=mix(.35,1.,fk); o=vec4(C*a,a*(1.-u.w)); }`;
const RV = `uniform vec4 uR; out float a; float h(float p){ return fract(sin(p*91.7)*47453.5); } void main(){ int q=gl_VertexID/6, k=gl_VertexID%6; float i=float(q); vec3 b=vec3(34.,17.,34.), p=vec3(h(i),h(i+.37),h(i+.71)); p.y=fract(p.y-cam.w*(1.35+h(i)*.4)); vec3 v=vec3(uR.x,-1.,uR.y); p.xz+=v.xz*(1.-p.y)*.5; vec3 o=cam.xyz+vec3(uR.z,0.,uR.w)*13.; p=(fract(p-o/b+.5)-.5)*b+o; vec3 d=normalize(v)*(.55+.5*h(i+.2)); vec3 s=normalize(cross(d,cam.xyz-p))*.0085*(1.+distance(p,cam.xyz)*.055); vec2 c=vec2(k==0||k==3||k==5?0.:1.,k==0||k==1||k==3?0.:1.); if(k==3) c=vec2(1.,0.); if(k==4) c=vec2(1.,1.); if(k==5) c=vec2(0.,1.); if(k==2) c=vec2(0.,1.); p+=d*c.y+s*(c.x*2.-1.); a=(1.-c.y*.8)*step(0.,p.y); gl_Position=VP*vec4(p,1.); }`;
const RF = `in float a; out vec4 o; void main(){ o=vec4((skyc.rgb*.9+fog.rgb*.8+sunc.rgb*.18)*a*.26,0.); }`;
const PV = `out vec2 v; void main(){ v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,1.,1.); }`;
const DOWN = `in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec4 uP; void main(){ vec2 u=v*.5+.5, h=uP.xy; vec3 c=texture(uT,u).rgb*4.; c+=texture(uT,u+h).rgb+texture(uT,u-h).rgb+texture(uT,u+vec2(h.x,-h.y)).rgb+texture(uT,u+vec2(-h.x,h.y)).rgb; c/=8.; if(uP.z>0.){ float l=max(c.r,max(c.g,c.b)); c=min(c,vec3(9.))*smoothstep(uP.z,uP.z*2.2,l); } o=vec4(c,1.); }`;
const UP = `in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec4 uP; void main(){ vec2 u=v*.5+.5, h=uP.xy; vec3 c=vec3(0); c+=texture(uT,u+vec2(-h.x*2.,0)).rgb+texture(uT,u+vec2(h.x*2.,0)).rgb+texture(uT,u+vec2(0,h.y*2.)).rgb+texture(uT,u-vec2(0,h.y*2.)).rgb; c+=2.*(texture(uT,u+h).rgb+texture(uT,u-h).rgb+texture(uT,u+vec2(h.x,-h.y)).rgb+texture(uT,u+vec2(-h.x,h.y)).rgb); o=vec4(c/12.*uP.z,1.); }`;
const COMP = `in vec2 v; out vec4 o; uniform sampler2D uT,uL; uniform mediump sampler2D uDet; uniform vec4 uP,uG,uW; /* uP: 1/크기, 유화, 시간  uG: 색, 붉은 경고  uW: 번쩍, 물방울, 늘어짐, 어둠 */
vec3 tm(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=v*.5+.5; vec2 px=uP.xy; if(uW.z>0.){ vec2 d=u-.5; u-=d*dot(d,d)*uW.z*.35; }
 vec3 c; if(uP.z>0.){ /* 네 방향 중 가장 고른 쪽의 평균 : 붓자국 */ vec3 bm=vec3(0); float bv=1e9; for(int k=0;k<4;k++){ vec2 s=vec2(k==0||k==2?-1.:1.,k<2?-1.:1.); vec3 m=vec3(0), q=vec3(0); for(int j=0;j<3;j++) for(int i=0;i<3;i++){ vec3 a=min(texture(uT,u+s*vec2(float(i),float(j))*px*uP.z).rgb,vec3(6.)); m+=a; q+=a*a; } m/=9.; q=abs(q/9.-m*m)/(m*m+.02); float vv=q.r+q.g+q.b; if(vv<bv){ bv=vv; bm=m; } } c=bm; } else c=texture(uT,u).rgb;
 if(uW.z>.01){ c=mix(c,(texture(uT,mix(u,vec2(.5),.012*uW.z)).rgb+texture(uT,mix(u,vec2(.5),.026*uW.z)).rgb+texture(uT,mix(u,vec2(.5),.042*uW.z)).rgb)/3.,smoothstep(.12,.6,length(u-.5))*min(1.,uW.z)); }
 c+=texture(uL,u).rgb*.85; c*=uG.rgb; c+=vec3(.75,.85,1.)*uW.x*.10; c=tm(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c=mix(c,c*c*(3.-2.*c),.28);
 float bt=texture(uDet,v*vec2(uP.y/uP.x,1.)*1.1).r-.5; c*=1.+bt*.13; float vg=dot(v,v); c*=1.-.21*vg; c=mix(c,vec3(.45,.01,.005)*(.3+l),uG.a*smoothstep(.25,1.5,vg)); c*=1.-uW.w; o=vec4(pow(c,vec3(.4545)),1.); }`;
const prog = (v, f, d = '') => { const p = gl.createProgram(), H = '#version 300 es\n' + d + 'precision highp float; precision highp int;\n' + FRAME; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, H + s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const o = { p, u:{} }; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name, k = a.replace('[0]', ''); o.u[k] = gl.getUniformLocation(p, a); } const b = gl.getUniformBlockIndex(p, 'F'); if (b !== 4294967295) gl.uniformBlockBinding(p, b, 0); gl.useProgram(p); for (const [k, i] of [['uDet', 0], ['uGnd', 1], ['uSgn', 2], ['uS1', 3], ['uS2', 4], ['uGly', 5], ['uT', 6], ['uL', 7]]) if (o.u[k]) gl.uniform1i(o.u[k], i); return o; };
/* ---------- 그림판 ---------- */
let PR = {}, tgq = null, cf = 0, ubo, FR = new Float32Array(16 * 3 + 4 * 11 + 64), tex = {}, sh1, sh2, tg = null, hdr = false, qv, qb, tubeM, S1 = 1536, S2 = 1024;
const bind = (i, t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); };
const mkTex = R.mkTex = (src, o = {}) => { const t = gl.createTexture(); bind(8, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre); if (src.data && src.width) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
/* 붓자국, 얼룩, 갈라진 금, 큰 얼룩 : 이어 붙는 무늬 한 장 */
function detail() {
  const N = 256, D = new Uint8ClampedArray(N * N * 4), H = new Float32Array(65536); let s = 7; for (let i = 0; i < 65536; i++) { s = (s * 1664525 + 1013904223) | 0; H[i] = (s >>> 0) / 4294967296; } const g = (x, y, p, k) => H[(((x % p + p) % p) * 73 + ((y % p + p) % p) * 149 + k * 911) & 65535];
  const n = (x, y, p, k) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = g(i, j, p, k), b = g(i + 1, j, p, k), c = g(i, j + 1, p, k), d = g(i + 1, j + 1, p, k); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const f = (x, y, p, k, o) => { let q = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { q += a * n(x * p, y * p, p, k + i); t += a; p *= 2; a *= .55; } return q / t; }, st = (q, a, b) => Math.max(0, Math.min(1, (q - a) / (b - a)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, i = (y * N + x) * 4, w = f(u, v, 4, 3, 3); const an = n(u * 3, v * 3, 3, 50), br = an < .5 ? n(u * 64 + w * 6, v * 9 + w * 3, 1024, 20) : n(u * 9 + w * 3, v * 64 + w * 6, 1024, 21); D[i] = 255 * st(.62 * br + .55 * f(u, v, 8, 30, 4), .2, .95); D[i + 1] = 255 * st(f(u, v, 8, 60, 5), .22, .78); D[i + 2] = 255 * st(f(u + w * .08, v + w * .08, 5, 90, 4), .22, .78); D[i + 3] = 255 * st(f(u, v, 3, 120, 4), .22, .78); } return { data:D, width:N, height:N };
}
function shadowT(n) { const t = gl.createTexture(), f = gl.createFramebuffer(); bind(8, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t, f, n }; }
const colT = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); bind(8, t); gl.texStorage2D(gl.TEXTURE_2D, 1, cf, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
function targets(w, h) {
  if (tg) { [tg.c, ...tg.b].forEach(q => { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); }); gl.deleteFramebuffer(tg.f); gl.deleteRenderbuffer(tg.rc); gl.deleteRenderbuffer(tg.rd); }
  const f = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer(), fm = cf, ms = Math.min(R.q.ms, gl.getInternalformatParameter(gl.RENDERBUFFER, fm, gl.SAMPLES)[0] || 0); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fm, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
  const b = []; let a = w, c = h; for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); c = Math.max(2, c >> 1); b.push(colT(a, c)); } tg = { w, h, f, rc, rd, c:colT(w, h), b };
}
R.resize = () => { if (!gl) return; let iw = innerWidth, ih = innerHeight; if (G.bm && iw < ih) [iw, ih] = [ih, iw]; /* 세로로 든 채 속도를 재도 가로 화면만큼 그린다 */ const q = R.q.h, H = Math.min(Math.max(ih * (devicePixelRatio || 1), 720), G.M && G.M.s && G.M.s.set.q === 0 ? Math.min(q, 640) : q), h = Math.max(240, Math.round(H)), w = Math.round(h * iw / Math.max(1, ih)); R.W = Math.max(960, Math.min(1720, 720 * iw / Math.max(1, ih))); if (cv.width !== w || cv.height !== h || tgq !== R.q) { tgq = R.q; cv.width = w; cv.height = h; targets(w, h); } };
/* ---------- 모형 ---------- */
R.vao = (vb, ib, fmt) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); const A = (l, n, t, z, s, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, z, s, o); }; if (fmt === 'skin') { A(0, 3, gl.SHORT, false, 28, 0); A(1, 4, gl.BYTE, true, 28, 8); A(2, 4, gl.UNSIGNED_BYTE, true, 28, 12); A(3, 4, gl.UNSIGNED_BYTE, true, 28, 16); A(5, 4, gl.UNSIGNED_BYTE, false, 28, 20); A(6, 4, gl.UNSIGNED_BYTE, true, 28, 24); } else { A(0, 3, gl.FLOAT, false, 32, 0); A(1, 4, gl.BYTE, true, 32, 12); A(2, 4, gl.UNSIGNED_BYTE, true, 32, 16); A(3, 4, gl.UNSIGNED_BYTE, true, 32, 20); A(4, 2, gl.FLOAT, false, 32, 24); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); return v; };
const buf = (k, d) => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(k, b); gl.bufferData(k, d, gl.STATIC_DRAW); return b; };
/* {v: ArrayBuffer(32바이트씩), i: Uint16/32Array} */
R.mesh = (v, i) => { const vb = buf(gl.ARRAY_BUFFER, v), ib = buf(gl.ELEMENT_ARRAY_BUFFER, i); return { vao:R.vao(vb, ib, 'st'), vb, ib, n:i.length, t:i.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, q:[0, 0, 0, 1] }; };
R.drop = m => { if (!m) return; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); };
const MD = R.models = {};
R.model = async nm => { if (MD[nm]) return MD[nm]; const r = await fetch('art3d/' + nm + '.bin'); if (!r.ok) throw Error('모형을 불러오지 못했습니다: ' + nm); const a = await r.arrayBuffer(), n = new DataView(a).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))), o = 4 + n; return MD[nm] = { bones:J.bones, lods:J.lods.map(l => { const vb = buf(gl.ARRAY_BUFFER, new Uint8Array(a, o + l.v, l.n * 28)), ib = buf(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(a, o + l.x, l.i * (l.wide ? 4 : 2))); return { vao:R.vao(vb, ib, 'skin'), vb, ib, n:l.i, t:l.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, q:[...l.lo, l.sc], skin:1 }; }) }; };
R.dropModel = nm => { const m = MD[nm]; if (m) { m.lods.forEach(R.drop); delete MD[nm]; } };
/* 그릴 것 : {m 모형, M 행렬, B 뼈, T 촉수, tint, fx, cast} */
let Q = []; const T1 = [1, 1, 1, 1], F1 = [0, 0, 1, 1]; R.add = d => { Q.push(d); return d; };
/* ---------- 네모 묶음 : 빛, 연기, 표식, 숫자 ---------- */
const QM = 3000, qd = new Float32Array(QM * 44); let qn = 0, qn2 = 0; const qt = new Float32Array(600 * 44);
const put = (top, a, b, c, d, u, k, w, col, al) => { const D = top ? qt : qd; let n = top ? qn2 : qn; if (n >= (top ? 600 : QM)) return; if (top) qn2++; else qn++; n *= 44; const P = [a, b, c, d]; for (let i = 0; i < 4; i++) { const p = P[i], q = n + i * 11; D[q] = p[0]; D[q + 1] = p[1]; D[q + 2] = p[2]; D[q + 3] = u[i * 2]; D[q + 4] = u[i * 2 + 1]; D[q + 5] = k; D[q + 6] = w; D[q + 7] = col[0]; D[q + 8] = col[1]; D[q + 9] = col[2]; D[q + 10] = al; } }, U0 = [0, 0, 1, 0, 1, 1, 0, 1];
R.cam = { e:[0, 0, 0], r:[1, 0, 0], u:[0, 1, 0], f:[0, 0, -1] };
/* 늘 카메라를 보는 네모 */
R.bill = (k, p, w, h, rot, col, al, add, top, uv) => { const C = R.cam, c = Math.cos(rot || 0), s = Math.sin(rot || 0), x = [0, 1, 2].map(i => (C.r[i] * c + C.u[i] * s) * w * .5), y = [0, 1, 2].map(i => (C.u[i] * c - C.r[i] * s) * h * .5), q = (a, b) => [p[0] + x[0] * a + y[0] * b, p[1] + x[1] * a + y[1] * b, p[2] + x[2] * a + y[2] * b]; put(top, q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), uv || U0, k, add, col, al); };
/* 바닥에 깔린 네모 */
R.flat = (k, x, y, z, w, d, ry, col, al, g) => { const c = Math.cos(ry || 0) * .5, s = Math.sin(ry || 0) * .5, q = (a, b) => [x + a * w * c + b * d * s, y, z - a * w * s + b * d * c]; put(0, q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), U0, k, g, col, al); };
/* 두 점을 잇는 빛줄기 */
R.line = (k, a, b, w, col, al, add = 1, top) => { const C = R.cam.e, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [C[0] - a[0], C[1] - a[1], C[2] - a[2]], s = nrm(crs(d, v)), h = Math.max(w * .5, k === 4 ? .005 * Math.hypot(...v) : 0), g = Math.max(w * .5, k === 4 ? .005 * Math.hypot(C[0] - b[0], C[1] - b[1], C[2] - b[2]) : 0); put(top, [a[0] - s[0] * h, a[1] - s[1] * h, a[2] - s[2] * h], [b[0] - s[0] * g, b[1] - s[1] * g, b[2] - s[2] * g], [b[0] + s[0] * g, b[1] + s[1] * g, b[2] + s[2] * g], [a[0] + s[0] * h, a[1] + s[1] * h, a[2] + s[2] * h], U0, k, add, col, al); };
/* ---------- 한 화면 ---------- */
R.lights = []; R.light = (x, y, z, r, c, k = 1) => { if (r > 0 && k > 0) R.lights.push([x, y, z, r, c[0] * k, c[1] * k, c[2] * k]); };
const I16 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const inv4 = m => { const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, M, n, p, q] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, H = i * n - j * M, I = i * p - k * M, J = i * q - l * M, K = j * p - k * n, L = j * q - l * n, N = k * q - l * p; let t = A * N - B * L + C * K + D * J - E * I + F * H; t = 1 / t; o[0] = (f * N - g * L + h * K) * t; o[1] = (c * L - b * N - d * K) * t; o[2] = (n * F - p * E + q * D) * t; o[3] = (k * E - j * F - l * D) * t; o[4] = (g * J - e * N - h * I) * t; o[5] = (a * N - c * J + d * I) * t; o[6] = (p * C - M * F - q * B) * t; o[7] = (i * F - k * C + l * B) * t; o[8] = (e * L - f * J + h * H) * t; o[9] = (b * J - a * L - d * H) * t; o[10] = (M * E - n * C + q * A) * t; o[11] = (j * C - i * E - l * A) * t; o[12] = (f * I - e * K - g * H) * t; o[13] = (a * K - b * I + c * H) * t; o[14] = (n * B - M * D - p * A) * t; o[15] = (i * D - j * B + k * A) * t; return o; };
let last = null; const one = (P, d, depth) => { const m = d.m, u = P.u; gl.uniformMatrix4fv(u.uM, false, d.M || I16); gl.uniform4fv(u.uQ, m.q); if (d.B) gl.uniform4fv(u.uB, d.B); if (d.T) { gl.uniform4fv(u.uTP, d.T); if (!depth) gl.uniform4fv(u.uTC, d.tc); } if (!depth) { gl.uniform4fv(u.uTint, d.tint || T1); gl.uniform4fv(u.uFx, d.fx || F1); } if (last !== m) { gl.bindVertexArray(m.vao); last = m; } const a = m.g1 !== undefined && depth ? m.g0 : 0, n = (m.g1 !== undefined && (depth || d.far) ? m.g1 : m.n) - a; if (n <= 0) return; gl.drawElements(gl.TRIANGLES, n, m.t, a * (m.t === gl.UNSIGNED_INT ? 4 : 2)); R.draws++; R.tris += n / 3; if (R.log) R.log(depth, d, m, n); };
const kind = d => d.T ? 2 : d.B ? 1 : 0, visible = (V, d) => { if (!d.c) return true; const [x, y, z, r] = d.c; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { if (i === 2 && s < 0) continue; const a = V[3] + s * V[i], b = V[7] + s * V[4 + i], c = V[11] + s * V[8 + i], e = V[15] + s * V[12 + i]; if (a * x + b * y + c * z + e < -r * Math.hypot(a, b, c)) return false; } return true; };
/* 녹아 사라지는 것만 따로 : 구멍을 뚫는 셰이더는 폰에서 가려진 면을 미리 거르지 못해 느리다 */
const pass = (VP, depth) => { for (let j = 0; j < (depth ? 3 : 6); j++) { const k = j % 3, cut = j > 2; let P = null; for (const d of Q) { if (kind(d) !== k || !depth && (d.fx && d.fx[1] > 0 || false) !== cut || depth && d.cast === 0 || !visible(VP, d)) continue; if (!P) { P = PR[(depth ? 'd' : cut ? 'c' : 'm') + k]; gl.useProgram(P.p); last = null; if (depth) gl.uniformMatrix4fv(P.u.uVP, false, VP); } if (depth && d.lo) { const m = d.m; d.m = d.lo; one(P, d, 1); d.m = m; } else one(P, d, depth); } } };
/* e: {eye, at, fov, focus, sun, sunc, sky, gnd, fog, fogD, fogH, head{p,d,c,r,a}, wet, rain, wind, flash, red, tint, warp, dark, glow, noTop} */
R.frame = (e, t) => {
  R.draws = 0; R.tris = 0; const as = cv.width / cv.height, V = X.look(e.eye, e.at), P = X.persp(e.fov, as, .3, 900), VP = mul(P, V); R.VP = VP;
  const sd = nrm(e.sun), f = e.focus, tx = 76 / S1, fx = [f[0], 0, f[2]], SVw = X.look([fx[0] + sd[0] * 70, sd[1] * 70, fx[2] + sd[2] * 70], fx, [0, 1, .01]); SVw[12] = Math.round(SVw[12] / tx) * tx; SVw[13] = Math.round(SVw[13] / tx) * tx; const SV = mul(X.ortho(38, 38, 1, 190), SVw), h = e.head, HV = mul(X.persp(Math.acos(h.a) * 2 + .06, 1, .6, h.r), X.look(h.p, [h.p[0] + h.d[0], h.p[1] + h.d[1], h.p[2] + h.d[2]]));
  /* 화면에 가장 큰 영향을 주는 불빛 여덟 개 */
  const LL = R.lights.map(l => { const d = Math.hypot(l[0] - f[0], l[1] - f[1], l[2] - f[2]); return [l, (l[4] + l[5] + l[6]) * l[3] / (8 + d * d * .06)]; }).sort((a, b) => b[1] - a[1]).slice(0, R.q.li);
  FR.fill(0); FR.set(VP, 0); FR.set(SV, 16); FR.set(HV, 32); let o = 48; const w4 = (...a) => { FR.set(a, o); o += 4; }; w4(...e.eye, t); w4(...sd, e.flash); w4(...e.sunc, 0); w4(...e.sky, 0); w4(...e.gnd, 0); w4(...e.fog, e.fogD); w4(e.fogH, .9, R.q.hs ? 0 : 1, 0); w4(...h.p, h.a); w4(...h.d, Math.min(.999, h.a + .11)); w4(...h.c, h.r); w4(e.wet, e.rain, 1 / S1, 1 / S2); LL.forEach(([l]) => { w4(l[0], l[1], l[2], l[3]); w4(l[4], l[5], l[6], 0); });
  gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, FR); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
  /* 가까운 것부터 : 뒤에 가려질 점을 칠하지 않는다 */ for (const d of Q) d.z = d.c ? Math.hypot(d.c[0] - e.eye[0], d.c[1] - e.eye[1], d.c[2] - e.eye[2]) - d.c[3] : 1e3; Q.sort((a, b) => a.z - b.z);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); bind(3, null); bind(4, null);
  for (const [s, M] of [[sh1, SV], [sh2, HV]]) { if (s === sh2 && !R.q.hs) continue; gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.n, s.n); gl.clear(gl.DEPTH_BUFFER_BIT); pass(M, 1); } gl.disable(gl.POLYGON_OFFSET_FILL);
  bind(0, tex.det); bind(1, tex.gnd || tex.det); bind(2, tex.sgn || tex.det); bind(3, sh1.t); bind(4, sh2.t); bind(5, tex.gly || tex.det);
  gl.bindFramebuffer(gl.FRAMEBUFFER, tg.f); gl.viewport(0, 0, tg.w, tg.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); pass(VP, 0);
  /* 하늘 */ gl.bindVertexArray(null); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.useProgram(PR.sky.p); gl.uniformMatrix4fv(PR.sky.u.uI, false, inv4(VP)); gl.uniform4f(PR.sky.u.uSky, e.glow || 0, e.flash, e.dusk || 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (e.rain > 0) { gl.useProgram(PR.rain.p); const q = R.cam.f; gl.uniform4f(PR.rain.u.uR, e.wind[0], e.wind[1], q[0], q[2]); gl.drawArrays(gl.TRIANGLES, 0, 6 * Math.round(e.rain * R.q.rain)); }
  gl.useProgram(PR.q.p); gl.bindVertexArray(qv); for (const [D, n, tp] of [[qd, qn, 0], [qt, qn2, 1]]) if (n) { if (tp) gl.disable(gl.DEPTH_TEST); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, n * 44), gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); }
  gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tg.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.c.f); gl.blitFramebuffer(0, 0, tg.w, tg.h, 0, 0, tg.w, tg.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  /* 빛 번짐 */ const B = tg.b, dr = (p, s, d, x, y, z) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.useProgram(p.p); bind(6, s.t); gl.uniform4f(p.u.uP, x, y, z, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }; let s = tg.c; B.forEach((d, i) => { dr(PR.dn, s, d, 1 / s.w, 1 / s.h, i ? 0 : hdr ? .85 : .7); s = d; }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 4; i > 0; i--) dr(PR.up, B[i], B[i - 1], .5 / B[i].w, .5 / B[i].h, .8); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); const C = PR.cp; gl.useProgram(C.p); bind(6, tg.c.t); bind(7, B[0].t); gl.uniform4f(C.u.uP, 1 / tg.w, 1 / tg.h, R.oil && R.q.oil ? Math.max(1, tg.h / 760) : 0, t); gl.uniform4f(C.u.uG, ...e.tint, e.red); gl.uniform4f(C.u.uW, e.flash, 0, e.warp || 0, e.dark || 0); gl.drawArrays(gl.TRIANGLES, 0, 3); bind(6, null); bind(7, null);
  Q = []; qn = qn2 = 0; R.lights.length = 0; R.nl = LL.length;
};
/* 카메라를 먼저 정해야 빛줄기의 방향이 맞는다 */
R.view = (e, a) => { const f = nrm([a[0] - e[0], a[1] - e[1], a[2] - e[2]]), r = nrm(crs(f, [0, 1, 0])); R.cam = { e, f, r, u:crs(r, f) }; };
/* 3D 자리 → 화면 (720 높이 기준) */
R.proj = p => { const M = R.VP; if (!M) return null; const w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15]; if (w < .1) return null; return [(M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w * R.W / 2 + R.W / 2, 360 - (M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w * 360, w]; };
/* 그리기가 정말 끝날 때까지 기다린다 (속도 재기에만) */
const px1 = new Uint8Array(4); R.sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); };
R.gpu = () => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); };
R.setTex = (k, t) => { if (tex[k] && tex[k] !== tex.det) gl.deleteTexture(tex[k]); tex[k] = t; };
R.tube = () => tubeM;
R.init = c => {
  cv = c; gl = R.gl = c.getContext('webgl2', { antialias:false, alpha:false, powerPreference:'high-performance' }); if (!gl) return false; hdr = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); R.hdr = hdr; cf = hdr ? gl.R11F_G11F_B10F : gl.RGBA8; /* 점마다 4바이트 : 16비트 넷(8바이트)의 절반 */ if (Math.min(screen.width, screen.height) < 500) { S1 = 1024; S2 = 768; }
  const DF = 'void main(){}'; ['', '#define SKIN\n', '#define TUBE\n'].forEach((d, i) => { PR['m' + i] = prog(VS, FS, d); PR['c' + i] = prog(VS, FS, d + '#define CUT\n'); PR['d' + i] = prog(VS, DF, d + '#define DEPTH\n'); }); PR.sky = prog(PV, SKYF); PR.q = prog(QV, QF); PR.rain = prog(RV, RF); PR.dn = prog(PV, DOWN); PR.up = prog(PV, UP); PR.cp = prog(PV, COMP);
  ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, FR.byteLength, gl.DYNAMIC_DRAW); tex.det = mkTex(detail()); sh1 = shadowT(S1); sh2 = shadowT(S2);
  qv = gl.createVertexArray(); gl.bindVertexArray(qv); qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); [[0, 3, 0], [1, 4, 12], [2, 4, 28]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o); }); const I = new Uint16Array(QM * 6); for (let i = 0; i < QM; i++) I.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null);
  { const n = 30, k = 8, D = new ArrayBuffer((n + 1) * k * 32), F = new Float32Array(D), J = []; for (let i = 0; i <= n; i++) for (let j = 0; j < k; j++) { const a = j / k * 6.2832, o = (i * k + j) * 8; F[o] = i / n; F[o + 1] = Math.cos(a); F[o + 2] = Math.sin(a); if (i < n) { const a0 = i * k + j, b = i * k + (j + 1) % k; J.push(a0, a0 + k, b, b, a0 + k, b + k); } } tubeM = R.mesh(D, new Uint16Array(J)); }
  R.resize(); R.ok = true; return true;
};
/* ---------- 원래 엔진과 이름을 맞춘 것 ---------- */
const img = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('그림을 불러오지 못했습니다: ' + s)); i.src = s; });
R.loadGround = async id => R.setTex('gnd', mkTex(await img('art/ground_' + id + '.webp')));
})(window.G);
