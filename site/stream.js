// The frozen bloodstream: a vessel in which every cell is a page. In front of the blade it is wet and red, behind it ice, and what comes out is data in rows.
import * as THREE from "./three/three.module.min.js";
import { plates } from "./plates.js";
import { veins } from "./veins.js";

const RADIUS = 1.66,
  END = 2.4,
  LONGEST = 0.75,
  ROWS = 7,
  DEPTH = 2,
  COLS = 200,
  LINE = 256,
  TAGGED = 7;
/** The vessel's middle line, the same in GLSL and in here: from far up on the left to close by on the right, and straight on at both ends. In front of 0 it goes as far to the left as the
 *  window is wide (uFrom); where the veins run together it begins at 0, and thin. On the way there it goes out from the left, along half its length: no end of it is ever seen. */
const PATH = /* glsl */ `
uniform float uNet,uFrom;
vec3 C(float t){ float l=clamp(t,0.,1.), e=l*l*(3.-2.*l); return vec3(mix(-19.,14.5,t), mix(5.4,1.15,e)+.55*sin(t*6.6+.4), mix(-21.,2.2,e)); }
float tail(float t){ float n=smoothstep(0.,.24,uNet), a=mix(uFrom-.7,-.07,n); return smoothstep(a,a+mix(.7,.07,n),t); }
float slim(float t){ return mix(1.,mix(.5,1.,smoothstep(0.,.085,t)),uNet)*mix(.45,1.,tail(t)); }
void frameAt(float t, out vec3 T, out vec3 N, out vec3 B){ T=normalize(C(t+.002)-C(t-.002)); B=normalize(cross(T,vec3(0.,1.,0.))); N=cross(B,T); }
`;
/** From x towards a goal like a door with a good closer: `firm` says how fast, it begins without a jerk. A goal that moves itself, at `pace`, is not run after but gone along with: beside it, and
 *  not behind it. Gives the new place and how fast it moves. */
const glide = (x, goal, speed, firm, dt, pace = 0) => {
  const d = x - goal + pace * dt,
    e = Math.exp(-firm * dt),
    t = (speed - pace + firm * d) * dt;
  return [goal + (d + t) * e, (speed - pace - firm * t) * e + pace];
};
const rise01 = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
export function pathAt(t, v = new THREE.Vector3()) {
  const l = Math.min(Math.max(t, 0), 1),
    e = l * l * (3 - 2 * l),
    m = (a, b, k) => a + (b - a) * k;
  return v.set(m(-19, 14.5, t), m(5.4, 1.15, e) + 0.55 * Math.sin(t * 6.6 + 0.4), m(-21, 2.2, e));
}
const NOISE = /* glsl */ `
float sq(float x){ return x*x; } // (pow of a negative number is nothing on some graphics cards)
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
// the same around a tube: after m steps in y it begins anew, so there is no seam
float vr(vec2 p,float m){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mod(i.y,m),b=mod(i.y+1.,m); return mix(mix(h1(vec2(i.x,a)),h1(vec2(i.x+1.,a)),f.x),mix(h1(vec2(i.x,b)),h1(vec2(i.x+1.,b)),f.x),f.y); }
float fbr(vec2 p,float m){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vr(p,m); p=p*2.+vec2(17.1,0.); m*=2.; a*=.5; } return s; }
// broken into pieces: how near the next joint is, and two numbers of the piece's own
vec3 shards(vec2 p,float m){ vec2 i=floor(p),f=fract(p),c=vec2(0.); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),l=vec2(i.x+g.x,mod(i.y+g.y,m)),o=vec2(h1(l),h1(l+7.7)); float d=length(g+o-f); if(d<a){b=a;a=d;c=l;}else if(d<b)b=d; } return vec3(b-a,h1(c+3.1),h1(c+9.7)); }
`;
const FOG = /* glsl */ `uniform float uClear; vec3 fogged(vec3 c, float z){ return mix(c, vec3(.004,.006,.011), 1.-exp(-pow(max(0.,z-9.)*.034*(1.-.72*uClear),1.5))); }`;
const TURN = /* glsl */ `mat3 turn(vec3 a,float g){ float s=sin(g),c=cos(g),o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }`;
const OUT = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

/** The font's signs in one texture, sixteen a line. */
function letters(font) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 768;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.font = `700 88px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 32; i < 128; i++) g.fillText(String.fromCharCode(i), ((i - 32) % 16) * 64 + 32, Math.floor((i - 32) / 16) * 128 + 66);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}
/** Rows of text as a texture; what stands between two ~ is said in red. */
function textOf(rows) {
  const data = new Uint8Array(LINE * ROWS * DEPTH * 4);
  for (let r = 0; r < ROWS * DEPTH; r++) {
    const signs = [];
    let red = 0;
    for (const x of rows[(r + Math.floor(r / ROWS) * 4) % rows.length] ?? " ")
      if (x === "~") red = 1 - red;
      else signs.push([x.charCodeAt(0), red]);
    for (const whole = signs.length > 128 ? LINE : signs.length > 64 ? 128 : 64; signs.length !== whole; )
      if (signs.length > whole) signs.pop();
      else signs.push([32, 0]); // a row begins anew without a seam
    for (let i = 0, from = (r * 41) % signs.length; i < LINE; i++) {
      const [c, hot] = signs[(i + from) % signs.length];
      data.set([c > 126 || c < 32 ? 32 : c, hot * 255, 0, 255], (r * LINE + i) * 4);
    }
  }
  const t = new THREE.DataTexture(data, LINE, ROWS * DEPTH);
  t.needsUpdate = true;
  return t;
}

/** One line a view. The camera, what it looks at, degrees; then: where on the vessel the blade is, how dark it is behind the words, whether the crawl is seen, whether the fog is gone,
 *  how much the mouse moves it, where the blade ends below (in heights of the window, so it ends there wherever it goes), how far the head is tilted, where the blade ends
 *  above, and how much of the window text covers from below (there the picture goes dark). Between two views everything goes over evenly. */
export const SHOTS = {
  stream: [1.6, 1.5, 15.4, 0.6, 0.62, 0, 33, 0.55, 0, 0, 0, 1, 1.4, 0, -0.4, 0],
  veins: [-18.5, 7.0, 24, -22.6, 3.6, -21, 36, 0.55, 0, 1, 0.91, 1, 1.4, 0, -0.4, 0],
  cut: [2.6, 2.5, 5.2, -0.4, 0.8, -4.6, 34, 0.47, 0.34, 0, 0, 0.35, 1.4, 0, -0.4, 0],
  open: [-15.07, 3.12, 10.11, -0.91, 4.55, -8.01, 48, 0.5, 0, 0, 0.8, 0, 1.4, 0.12, -0.4, 0],
  hands: [-1.2, 1.7, 14.4, -0.9, -2.2, -0.4, 33, 0.3, 0.72, 0, 0.2, 1, 1.4, 0.03, -0.4, 0],
  swift: [-3.4, 1.9, 13.2, -3.0, -1.95, -1.2, 33, 0.52, 0.34, 0, 0.5, 1, 1.4, 0.05, -0.4, 0],
  plates: [1.6, 1.5, 15.4, 0.6, -2.4, 0, 33, 0.6, 0.72, 0, 0, 1, 1.4, 0, -0.4, 0],
  ice: [12.6, 2.6, 14.2, 8.4, -1.35, 1.2, 30, 0.2, 0, 0, 0, 1, 1.4, 0, -0.4, 0],
};

export function stream(canvas, { rows, font, cells = 2000, still = false, race }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(33, 1, 0.1, 80),
    at = pathAt(SHOTS.stream[7]),
    lean = new THREE.Vector3(0.235, 1, 0).normalize();
  const U = Object.fromEntries(
    Object.entries({
      uTime: 0,
      uDist: 0,
      uCut: SHOTS.stream[7],
      uSlant: 0,
      uAt: at,
      uLean: lean,
      uGlyphs: letters(font),
      uText: textOf(rows),
      uSize: 1,
      uHigh: 1,
      uHurry: 0,
      uClear: 0,
      uNet: 0,
      uFrom: 0,
      uGrow: 0,
      uDark: 0,
      uFoot: 0,
      uEnd: 14,
      uTop: 14,
      uTouch: 0,
      uHeld: 0,
      uFast: 0,
    }).map(([k, value]) => [k, { value }]),
  );
  const material = (o) => new THREE.ShaderMaterial({ uniforms: U, ...o });
  const add = (geometry, o, order) => {
    const m = new THREE.Mesh(geometry, material(o));
    m.frustumCulled = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };

  // ── far behind: a breath of red on the left, of ice on the right ──
  add(
    new THREE.PlaneGeometry(2, 2),
    {
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }`,
      fragmentShader: `varying vec2 v; uniform float uTime; ${NOISE}
      void main(){ vec2 p=v-vec2(.5,.42); float n=fbm(v*vec2(3.2,2.)+vec2(-uTime*.05,uTime*.02)), m=fbm(v*vec2(7.,3.)-uTime*.03);
        float band=exp(-sq((p.y+p.x*.34-.17)*3.4));
        vec3 c=vec3(.0042,.0062,.0115)+band*(smoothstep(.62,.05,v.x)*vec3(.085,.0026,.008)*(.3+n*1.4)+smoothstep(.45,1.,v.x)*vec3(.006,.026,.042)*(.3+m*1.5));
        c*=1.-1.05*dot(p,p); c+=(h1(gl_FragCoord.xy+fract(uTime))-.5)*.0035; gl_FragColor=vec4(max(c,0.),1.); ${OUT} }`,
    },
    -10,
  );

  // ── the vessel: wet skin, then ice. vD: how far behind the blade ──
  const skin = {
      transparent: true,
      depthWrite: false,
      vertexShader: `${PATH} ${NOISE} uniform float uTime,uCut,uSlant; varying vec3 vN,vP; varying vec2 vT; varying float vD,vL;
      void main(){ float t=uv.x<.85?mix(uFrom,1.3,uv.x/.85):mix(1.3,${END.toFixed(2)},(uv.x-.85)/.15), a=(.25-uv.y)*6.2831853; vec3 T,N,B; frameAt(t,T,N,B); vec3 d=cos(a)*N+sin(a)*B; vD=t-uCut-uSlant*cos(a)*${RADIUS}; float wet=1.-smoothstep(-.012,.012,vD);
        float r=${RADIUS}*slim(t)*(1.+wet*(.05*sin(t*46.-uTime*5.)+.03*sin(a*3.+t*30.-uTime*3.))+(1.-wet)*.10*(fbr(vec2(t*64.,uv.y*8.),8.)-.5)*(1.-smoothstep(1.05,1.35,t)));
        vec3 p=C(t)+d*r; vN=normalize(mat3(viewMatrix)*d); vec4 m=viewMatrix*vec4(p,1.); vP=m.xyz; vT=vec2(t,uv.y); vL=tail(t); vL*=vL; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `${NOISE} ${FOG} uniform float uTime,uNet,uFrom; varying vec3 vN,vP; varying vec2 vT; varying float vD,vL;
      void main(){ vec3 V=normalize(-vP), L=normalize(vec3(-.42,.78,.46)), c=vec3(0.); vec2 q=vec2(vT.x*110.,vT.y*11.); float al=0., n=fbr(q,11.), back=FAR, side=vD+(n-.5)*.016, k=smoothstep(-.002,.007,side);
        if(k<.999){ // wet, and it beats
          float n2=fbr(vec2(q.x*.5-uTime*1.6,q.y+uTime*.2),11.); vec3 rough=vec3(n2-.5,vr(vec2(q.x*2.+9.,q.y*2.-uTime),22.)-.5,0.), N=normalize(vN+rough*.5), M=normalize(vN+rough*.10); if(back>.5){ N=-N; M=-M; }
          float f=pow(max(0.,1.-abs(dot(N,V))),2.4); vec3 R=reflect(-V,N); // (the sheen lies on the calm skin, as a thin line: on the rough one it was a smear)
          float s1=pow(max(dot(reflect(-V,M),normalize(vec3(-.35,.8,.5))),0.),110.)*smoothstep(.25,.75,n2), s2=pow(max(dot(R,normalize(vec3(.6,-.35,.7))),0.),24.);
          c=vec3(.62,.008,.022)*f*1.35+vec3(1.,.42,.38)*s1*.9+vec3(.7,.03,.05)*s2*.4; al=clamp(f*.78+s1*.55+s2*.25,0.,1.)*(1.-.5*back);
        }
        if(k>.001){ // ice: broken pieces, each in its own light; light runs through their joints; frost on them. In front of the cut it is clear: one looks through it onto the open vessel
          if(back>.5) q+=V.xy*vec2(5.,1.2); // (what lies deep moves against the skin as one goes past)
          vec3 s=shards(vec2(q.x*.32,q.y*.4545455)+n*.35+V.xy*.30,5.); float joint=1.-smoothstep(0.,.055,s.x), near=exp(-max(0.,side)*110.), pane=mix(1.,smoothstep(.010,.085,side),1.-back), w=fbr(vec2(q.x*.9+11.,q.y),11.), fine=fbr(vec2(q.x*2.6,q.y*3.)+vec2(n,w)*3.2,33.);
          vec3 N=normalize(vN+vec3(s.y-.5,s.z-.5,0.)*.95+vec3(fine-.5)*.55); if(back>.5) N=-N;
          float f=pow(max(0.,1.-abs(dot(N,V))),2.2), lit=.16+.84*max(dot(N,L),0.), s1=pow(max(dot(reflect(-V,N),L),0.),26.), run=.30+.70*exp(-sq((fract(vT.x*2.2-uTime*.16)-.5)*5.));
          float frost=smoothstep(.63-.28*near-.18*f,.84-.16*near,fine), needle=pow(1.-abs(2.*vr(vec2(vT.x*170.+n*3.,vT.y*72.),72.)-1.),6.)*near;
          vec3 ice=vec3(.055,.115,.165)*lit*(.5+s.z)+vec3(.33,.72,.93)*f*(.12+f*1.15)+vec3(.46,.66,.80)*frost*lit+vec3(.70,.90,1.)*(needle*.6+s1*.5)+vec3(.55,.88,1.)*joint*(.24*run+near*.5);
          float ai=clamp(.10+.12*s.z+f*.76+frost*.44+needle*.55+joint*.28+s1*.35,0.,1.)*mix(.14+f*.7,1.,pane); 
          // the far side is the inside of a full body of ice: blue in its depth, with clouds and joints of its own
          vec3 deep=mix(vec3(.005,.017,.030),vec3(.030,.094,.138),w)+vec3(.18,.40,.54)*(joint*(.08+.30*run)+frost*.22)+vec3(.33,.72,.93)*f*.22;
          c=mix(c,back>.5?deep:ice,k); al=mix(al,back>.5?.94:ai,k);
        }
        float edge=exp(-sq(side*230.)); gl_FragColor=vec4(fogged(c+edge*vec3(.70,.93,1.)*.8,-vP.z)*(1.-.9*uNet*smoothstep(.02,.10,vT.x)),max(al,edge*.7)*vL*mix(smoothstep(uFrom,uFrom+.03,vT.x),smoothstep(0.,.03,vT.x),smoothstep(.7,1.,uNet))*(1.-smoothstep(1.7,${(END - 0.05).toFixed(2)},vT.x))); ${OUT} }`,
    },
    tube = new THREE.PlaneGeometry(1, 1, 640, 72);
  add(tube, { ...skin, side: THREE.BackSide, defines: { FAR: "1." } }, 1); // the far wall (gl_FrontFacing says yes to both: three.js turns the winding round for a BackSide)
  add(tube, { ...skin, side: THREE.FrontSide, defines: { FAR: "0." } }, 6);

  // ── the cut itself: the three coats of an artery, and in it the blood, its cells cut through and stopped. Seen only from the cold side ──
  add(
    new THREE.CircleGeometry(1, 96),
    {
      vertexShader: `${PATH} uniform float uCut,uSlant; varying vec2 v; varying float vZ; void main(){ vec3 T,N,B; frameAt(uCut,T,N,B); float h=position.y*${RADIUS}; vec4 m=viewMatrix*vec4(C(uCut+uSlant*h)+N*h-B*position.x*${RADIUS},1.); v=position.xy; vZ=-m.z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `${NOISE} ${FOG} varying vec2 v; varying float vZ;
      void main(){ float p=length(v), a=atan(v.y,v.x), g=fbm(v*4.2+3.), coat=p+(g-.5)*.02;
        vec3 wall=mix(vec3(.26,.008,.018),vec3(.50,.085,.085),smoothstep(.945,.975,coat))*(.55+.75*vn(vec2(a*52.,p*16.+g*4.)))+vec3(.95,.42,.38)*exp(-sq((coat-.872)*95.))*.55;
        vec2 q=v*5.4, i=floor(q), f=fract(q); float A=9.,D=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 e=vec2(x,y); float z=h1(i+e), d=length(e+vec2(z,h1(i+e+7.7))*.8+.1-f); if(d<A){D=A;A=d;id=z;}else if(d<D)D=d; }
        vec3 blood=mix(vec3(.022,.0005,.0015),mix(vec3(.22,.003,.008),vec3(.60,.010,.024),.35+.65*id),smoothstep(.56,.40,A))*(.62+.55*smoothstep(0.,.34,A))+vec3(1.,.10,.10)*exp(-sq((A-.40)*11.))*.22;
        blood+=vec3(.30,.56,.70)*smoothstep(.16,.02,D-A)*smoothstep(.40,.72,g+.25*p)*.55;
        gl_FragColor=vec4(fogged(mix(blood,wall,smoothstep(.845,.862,coat))*(.72+.42*v.y+.12*v.x),vZ),1.); ${OUT} }`,
    },
    2,
  );

  // ── the cells: one page each. They lie along the whole vessel; behind the blade there are none ──
  const half = [],
    steps = 7;
  for (let i = 0; i <= steps; i++) {
    const r = Math.sin(((i / steps) * Math.PI) / 2);
    half.push([r, 0.36 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.3 + 2.0 * r * r - 1.12 * r ** 4)]);
  }
  const cell = new THREE.LatheGeometry(
      [
        ...half.map(([r, y]) => new THREE.Vector2(r, y)),
        ...half
          .slice(0, -1)
          .reverse()
          .map(([r, y]) => new THREE.Vector2(r, -y)),
      ],
      44,
    ),
    many = new THREE.InstancedBufferGeometry();
  many.index = cell.index;
  many.setAttribute("position", cell.attributes.position);
  many.setAttribute("normal", cell.attributes.normal);
  const most = Math.ceil(cells * (1 + LONGEST)),
    seeds = new Float32Array(most * 4),
    spin = new Float32Array(most * 4),
    axis = new THREE.Vector3(); // (a longer vessel holds more of them)
  for (let i = 0; i < most; i++) {
    seeds.set([Math.random(), Math.sqrt(Math.random()), Math.random() * Math.PI * 2, Math.random()], i * 4);
    axis.randomDirection();
    spin.set([axis.x, axis.y, axis.z, Math.random() * 6.28], i * 4);
  }
  for (let i = 0; i < TAGGED; i++) seeds.set([i / TAGGED, 0.92, 2.25, 0.5], i * 4); // these keep to the lower side in front: a line can hang from them
  many.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  many.setAttribute("aSpin", new THREE.InstancedBufferAttribute(spin, 4));
  many.instanceCount = cells;
  add(
    many,
    {
      vertexShader: `${PATH} ${TURN} attribute vec4 aSeed; attribute vec4 aSpin; uniform float uTime,uDist,uCut,uSlant,uHurry; varying vec3 vN,vP; varying float vS,vR,vF;
      void main(){ float r=aSeed.y*.86, u=mix(uFrom,1.,fract(aSeed.x+uDist*(1.-.42*r*r)*.554/(1.-uFrom))), a=aSeed.z+uDist*(aSeed.w-.5)*13., way=slim(u)*${(RADIUS * 0.84).toFixed(3)}, end=uCut+uSlant*cos(a)*r*way;
        float seen=tail(u); vF=(1.-.94*uNet*smoothstep(.02,.10,u))*seen*seen; // (beside the crawl the vessel goes into the dark: there stands text)
        vN=vec3(0.,0.,1.); vP=vec3(0.); vS=0.; vR=0.; if(u>end||seen<.08){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec3 T,N,B; frameAt(u,T,N,B); vec3 o=cos(a)*N+sin(a)*B, at=C(u)+o*r*way;
        float size=mix(.25,.44,aSeed.w)*slim(u)*(1.-smoothstep(end-.009,end-.001,u))*smoothstep(1.1,2.7,distance(cameraPosition,at)); // (they keep away from the eye)
        mat3 M=turn(aSpin.xyz,aSpin.w+uDist*(18.+30.*aSeed.w)+uTime*.6); vec3 p=M*(position*size); p+=T*dot(p,T)*uHurry*1.6;
        vN=normalize(mat3(viewMatrix)*(M*normal)); vec4 m=viewMatrix*vec4(at+p,1.); vP=m.xyz; vS=smoothstep(uCut-.05,uCut,u); vR=dot(o,normalize(cameraPosition-at))*r; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `${FOG} varying vec3 vN,vP; varying float vS,vR,vF;
      void main(){ vec3 N=normalize(vN),V=normalize(-vP); float d=clamp(dot(N,V),0.,1.),f=pow(1.-d,3.); vec3 R=reflect(-V,N);
        float key=max(dot(N,normalize(vec3(-.5,.75,.45))),0.), deep=smoothstep(-.7,.75,vR); float s=smoothstep(.86,.97,dot(R,normalize(vec3(-.4,.78,.48)))), s2=smoothstep(.93,.99,dot(R,normalize(vec3(.7,.25,.65))));
        vec3 c=mix(vec3(.035,.0006,.002),vec3(.66,.010,.022),.16+.84*key)+vec3(1.,.03,.035)*f*.8+vec3(.36,.004,.01)*pow(d,3.)*.35; c*=mix(.16,1.12,deep); c+=(vec3(1.,.80,.76)*s*.9+vec3(1.,.36,.33)*s2*.5)*mix(.2,1.,deep);
        c=mix(c,c*.6+vec3(.40,.66,.82)*(f*.9+s*.6+.03),vS*.42); gl_FragColor=vec4(mix(vec3(.0042,.0062,.0115),fogged(c,-vP.z),vF),1.); ${OUT} }`,
    },
    2,
  );

  // ── behind the blade: rows of data, each sign on a sliver of ice. One layer is in focus, the other far behind it and blurred ──
  const sliver = new THREE.InstancedBufferGeometry(),
    quad = new THREE.PlaneGeometry(1, 1),
    n = ROWS * DEPTH * COLS,
    slot = new Float32Array(n * 3);
  sliver.index = quad.index;
  sliver.setAttribute("position", quad.attributes.position);
  sliver.setAttribute("uv", quad.attributes.uv);
  for (let i = 0; i < n; i++) slot.set([i % COLS, Math.floor(i / COLS) % ROWS, Math.floor(i / COLS / ROWS)], i * 3);
  sliver.setAttribute("aSlot", new THREE.InstancedBufferAttribute(slot, 3));
  sliver.instanceCount = n;
  add(
    sliver,
    {
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      vertexShader: `${PATH} ${TURN} attribute vec3 aSlot; uniform float uTime,uDist,uCut,uSlant; uniform sampler2D uText; varying vec2 v; varying vec3 vP; varying float vK; flat varying float vC,vD,vHot;
      void main(){ float D=uDist*108.*(.74+aSlot.z*.13), q=aSlot.x+fract(D), k=q/72., y=(${((ROWS - 1) / 2).toFixed(1)}-aSlot.y)*.412, t=uCut+uSlant*y+k*.5, tt=min(t,${(END - 0.02).toFixed(2)}); vec3 T,N,B; frameAt(tt,T,N,B);
        float row=aSlot.y+aSlot.z*${ROWS}., id=mod(aSlot.x-floor(D)+${LINE * 4096}.,${LINE}.); vec4 sign=texture2D(uText,vec2((id+.5)/${LINE}.,(row+.5)/${ROWS * DEPTH}.)); vC=floor(sign.r*255.+.5); vHot=step(.5,sign.g);
        float rnd=fract(sin(id*12.9+row*78.2)*43758.5), fall=1.-smoothstep(0.,.15,k), a=rnd*6.283;
        vec3 lane=N*(y+.030*sin(tt*290.+aSlot.y*2.1)+.020*sin(tt*121.))+B*(aSlot.z*1.2-.5), wild=(cos(a)*N+sin(a)*B)*sqrt(fract(rnd*7.3))*${(RADIUS * 0.82).toFixed(3)}; // (not quite straight: it is seen through ice)
        vec3 at=C(tt)+T*(t-tt)*34.+mix(lane,wild,fall*fall); mat3 M=turn(normalize(vec3(rnd-.501,fract(rnd*9.)-.497,fract(rnd*31.)-.503)),fall*fall*7.); // (never an axis of no length: the sign would be gone)
        vec2 s=vec2(.262,.405)*(1.+fall*.3); vec3 p=M*(T*position.x*s.x+N*position.y*s.y); v=uv; vK=k; vD=aSlot.z; vec4 m=viewMatrix*vec4(at+p,1.); vP=m.xyz; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `${FOG} uniform sampler2D uGlyphs; uniform float uHigh; varying vec2 v; varying vec3 vP; varying float vK; flat varying float vC,vD,vHot;
      void main(){ float i=vC-32.; vec2 cell=vec2(mod(i,16.),floor(i/16.)), w=clamp(v,.03,.97); float a=texture2D(uGlyphs,vec2((cell.x+w.x)/16.,1.-(cell.y+1.-w.y)/6.),(1.-vD)*2.6).a; vec2 e=abs(v-.5)*2.; float rim=smoothstep(.84,.98,max(e.x,e.y))*step(.5,i);
        float fresh=1.-smoothstep(.02,.19,vK), dim=mix(.02,1.,vD)*(1.-smoothstep(.885,.955,gl_FragCoord.y/uHigh)), digit=step(47.5,vC)*step(vC,57.5); vec3 tone=mix(mix(vec3(.26,.62,.84),vec3(.90,.98,1.),digit),vec3(1.7,.045,.07),vHot); // (none behind the bar at the top)
        vec3 c=tone*a*(1.5+digit*.9)+vec3(.30,.66,.90)*rim*fresh*.6+vec3(.20,.5,.70)*fresh*.10*step(.5,i);
        gl_FragColor=vec4(fogged(c*dim,-vP.z)*(1.-smoothstep(${((COLS / 72) * 0.8).toFixed(2)},${((COLS / 72) * 0.97).toFixed(2)},vK)),1.); ${OUT} }`,
    },
    4,
  );

  // ── the blade, and what flies off it ──
  add(
    new THREE.PlaneGeometry(1, 1),
    {
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform vec3 uAt,uLean; varying vec2 v; void main(){ v=position.xy*2.; vec3 side=normalize(cross(uLean,normalize(cameraPosition-uAt))); gl_Position=projectionMatrix*viewMatrix*vec4(uAt+uLean*v.y*13.+side*v.x*2.6,1.); }`,
      fragmentShader: `varying vec2 v; uniform float uTime,uEnd,uTop,uTouch,uHeld,uFast; ${NOISE}
      void main(){ float x=v.x*2.6, y=v.y*13., core=exp(-sq(x*58.)), halo=exp(-abs(x)*4.6)*.20, near=exp(-sq(y/2.1)), sh=.72+.28*sin(y*2.3-uTime*3.)*vn(vec2(y*3.,uTime));
        vec3 c=vec3(.86,.97,1.)*core*(.66+near*1.7)*sh+vec3(.24,.60,.88)*halo*(.18+near*.8)+vec3(1.,.05,.06)*exp(-abs(x+.10)*7.)*near*.22*step(x,.0);
        float hand=exp(-sq((y-uTouch)*1.7))*uHeld; c+=vec3(.80,.95,1.)*core*hand*2.4+vec3(.34,.70,.95)*exp(-abs(x)*7.)*hand*.34; // (it glows where it is held)
        float fast=abs(uFast), back=max(0.,-x*sign(uFast)); c+=mix(vec3(.30,.72,1.),vec3(1.,.10,.12),step(0.,uFast))*step(1e-4,back)*exp(-back*mix(9.,1.7,fast))*fast*.30*(.35+near); // (and draws a trail behind it when it goes fast)
        c*=smoothstep(1.,.75,abs(v.y))*smoothstep(1.,.6,abs(v.x)); float fade=min(1.3,(uTop+uEnd)*.22); c*=smoothstep(-uEnd,fade-uEnd,y)*smoothstep(uTop,uTop-fade,y); gl_FragColor=vec4(c,1.); ${OUT} }`,
    },
    12,
  );
  // (under the blade, over all the rest: the dark in which small things can be read)
  const dark = add(
    new THREE.PlaneGeometry(2, 2),
    {
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `void main(){ gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `uniform float uDark,uFoot,uHigh; void main(){ float y=gl_FragCoord.y/uHigh; gl_FragColor=vec4(vec3(.0042,.0062,.0115),max(uDark,.74*step(.004,uFoot)*(1.-smoothstep(uFoot-.10,uFoot+.05,y)))); ${OUT} }`,
    },
    11,
  );
  const bits = 1300,
    bit = new Float32Array(bits * 4).map(Math.random),
    dust = new THREE.BufferGeometry();
  dust.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bits * 3), 3));
  dust.setAttribute("aBit", new THREE.BufferAttribute(bit, 4));
  const spray = new THREE.Points(
    dust,
    material({
      transparent: true,
      depthWrite: false,
      vertexShader: `${PATH} attribute vec4 aBit; uniform float uTime,uCut,uSize; varying float vL,vR; void main(){ vec3 T,N,B; frameAt(uCut,T,N,B); float red=step(aBit.w,.44), l=fract(aBit.x+uTime*mix(.22,.5,aBit.y)), a=aBit.z*6.283;
        vec3 o=C(uCut)+(cos(a)*N+sin(a)*B)*sqrt(aBit.y)*1.7, g=(cos(a)*N+sin(a)*B)*(.8+aBit.w*3.)*l+mix(T*(2.+aBit.z*5.),-T*(.5+aBit.z*1.8),red)*l+vec3(0.,mix(.25,-1.9,red),0.)*l*l; vec4 m=viewMatrix*vec4(o+g,1.); vL=l; vR=red; gl_Position=projectionMatrix*m; gl_PointSize=uSize*mix(9.,22.,aBit.y*aBit.y*red)*mix(.3,1.,aBit.z)*(1.-l*.6)/-m.z*2.2; }`,
      fragmentShader: `varying float vL,vR; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); if(d>1.) discard; float s=smoothstep(.45,.0,length(p-vec2(-.35,-.4))); vec3 c=mix(vec3(.65,.9,1.),vec3(.40,.006,.014)*(1.3-d*.8)+s*vec3(1.,.6,.6),vR); gl_FragColor=vec4(c,(1.-vL)*mix(.75*(1.-d),1.,vR)); ${OUT} }`,
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 8;
  scene.add(spray);

  const tray = race ? plates(race, { TURN, OUT }) : undefined;
  if (tray) scene.add(tray.mesh);
  let net;

  // ── camera, blade, size, time ──
  const look = new THREE.Vector3(),
    want = new THREE.Vector2(),
    have = new THREE.Vector2(),
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    along = new THREE.Vector3(),
    out = new THREE.Vector3(),
    rise = new THREE.Vector3(),
    plane = new THREE.Vector3(),
    ghost = camera.clone();
  let pace = 0.16,
    now = 0.16,
    last = 0,
    frames = 0,
    wide = 1,
    goal = SHOTS.stream,
    shot = [...SHOTS.stream],
    pull = 0,
    pulled = 0,
    rush = 0,
    firm = 3,
    hold = 3,
    loose = 3,
    taken = 0,
    went = 0,
    drift = 0,
    led = false,
    sway = [0, 0],
    finger,
    from = 0,
    since = 0,
    lasts = 0,
    holds = 0,
    swept = () => {},
    each,
    seen = 0,
    spent = 0,
    bad = 0,
    fine = 0,
    falls = 0,
    easy = 0,
    begins = 0,
    grown = 0,
    busy = false,
    quiet = still,
    resting = false,
    lively = 0,
    marked = 0,
    sized = "",
    W = 1,
    H = 1; // (W and H: asked of the canvas in every picture they would have the whole page measured anew)
  document.addEventListener("visibilitychange", () => {
    last = 0;
  });
  function size() {
    const x = canvas.clientWidth,
      y = canvas.clientHeight,
      is = `${x} ${y} ${easy} ${devicePixelRatio} ${resting}`;
    if (is === sized) return;
    sized = is;
    W = x;
    H = y;
    renderer.setDrawingBufferSize(x, y, Math.min(devicePixelRatio, x < 700 ? 1.75 : 1.5) * (resting ? 1 : [1, 0.72, 0.5, 0.5][easy]));
    camera.aspect = x / y;
    wide = y / x > 1.2 ? 1.6 : 1;
    camera.fov = shot[6] * wide;
    camera.updateProjectionMatrix();
    U.uSize.value = y / 90;
    U.uHigh.value = renderer.domElement.height;
    // the vessel goes on to the left until no view sees where it begins; the view of the cut looks furthest that way: from (2.6, 5.2) past (-0.4, -4.6), at the depth of its beginning
    const seenTo =
      26.2 * Math.tan(Math.atan2(3, 9.8) + Math.atan(Math.tan(((SHOTS.cut[6] / 2) * wide * Math.PI) / 180) * camera.aspect)) - 2.6;
    begins = -Math.min(LONGEST, Math.max(0.1, (seenTo + 2.5 - 19) / 33.5));
    U.uFrom.value = begins;
    many.instanceCount = Math.round(cells * (1 - begins) * [1, 0.65, 0.4, 0.4][easy]);
  }
  /** Stands an eye where a view wants it, moved by the mouse. */
  function aim(eye, s, x = 0, y = 0) {
    eye.position.set(s[0] + x * 0.9, s[1] + y * 0.55, s[2]);
    eye.lookAt(look.set(s[3] + x * 0.25, s[4] + y * 0.15, s[5]));
    eye.rotateZ(-s[13]);
    const degrees = s[6] * wide;
    if (Math.abs(eye.fov - degrees) > 0.01 || eye.aspect !== camera.aspect) {
      eye.fov = degrees;
      eye.aspect = camera.aspect;
      eye.updateProjectionMatrix();
    }
    eye.updateMatrixWorld();
    return eye;
  }
  /** The vessel's own directions at a place: along it, up, and out to the side. (As frameAt in the shaders) */
  function bone(t) {
    along.copy(pathAt(t + 0.002, v)).sub(pathAt(t - 0.002, v));
    out.set(-along.z, 0, along.x).normalize();
    rise.crossVectors(out, along).normalize();
  }
  /** A computer that cannot keep up gets fewer points and fewer cells, and in the end a picture that stands. */
  function relief(n) {
    easy = n;
    fine = 0;
    size();
    if (n === 3) {
      quiet = true;
      renderer.setAnimationLoop(null);
    }
  }
  function draw(t) {
    const past = last ? (t - last) / 1000 : 0,
      dt = Math.min(0.05, Math.max(0, past));
    last = t;
    if (!busy && !quiet && !resting) {
      // (counted in time: one that draws a picture a second must not have to draw eighty first)
      seen++;
      spent += past;
      if (spent > 1.2) {
        // (one long wait says nothing, two in a row do)
        const mean = spent / seen;
        bad = mean > 0.3 ? bad + 1 : 0;
        fine = mean < 0.0185 ? fine + 1 : 0;
        if (bad > 1) relief(3);
        else if (!bad && mean > [0.018, 0.026, 0.08][easy]) {
          falls++;
          relief(easy + 1);
        } else if (easy && fine > 4 * 2 ** falls && falls < 3) relief(easy - 1); // (what was heavy may be over: then the picture gets its points back, and each time it waits longer)
        seen = spent = 0;
      }
    }
    now += (pace - now) * Math.min(1, dt * 2.4);
    U.uTime.value += dt;
    U.uDist.value += dt * now;
    U.uHurry.value = Math.max(0, now - 0.2);
    [have.x, sway[0]] = glide(have.x, want.x, sway[0], 4.2, dt);
    [have.y, sway[1]] = glide(have.y, want.y, sway[1], 4.2, dt);
    const s = quiet ? 1 : Math.min(1, dt * 5),
      rested = shot[7];
    for (let i = 0; i < goal.length; i++) shot[i] += (goal[i] - shot[i]) * s;
    if (led) [pulled, pull, went] = [pulled, pull, went].map((x) => x + rested - shot[7]); // (in a hand the blade keeps its place on the vessel, however the one moves at which it would rest)
    if (holds) {
      holds--;
      since = t;
    }
    if (lasts) {
      const k = quiet ? 1 : Math.min(1, (t - since) / lasts);
      pulled = from * (1 - k) ** 4;
      pull = rush = 0;
      if (k === 1) {
        lasts = 0;
        swept();
      }
    } else if (quiet) pulled = pull;
    else if (dt) {
      // (a hand that comes in is answered at once, but gently; it takes the blade along ever more firmly, and after half a second it goes beside the hand. A leap of the hand, out of
      // the window here and in again there, is a new beginning)
      const by = pull - went;
      if (Math.abs(by) > 0.06) [loose, taken, drift] = [Math.min(firm, 5), 0, 0];
      else drift += (by / dt - drift) * 0.8;
      taken += dt;
      const k = Math.min(1, taken / 0.6) ** 3;
      firm = loose + (hold - loose) * k;
      [pulled, rush] = glide(pulled, pull, rush, firm, dt, drift * k * 0.6);
    }
    went = pull;
    U.uCut.value = Math.min(1.08, Math.max(0.03, shot[7] + pulled));
    pathAt(U.uCut.value, at);
    aim(camera, shot, have.x * shot[11], have.y * shot[11]);
    if (finger !== undefined) U.uTouch.value = -ends(finger, -1);
    U.uFast.value += (Math.min(1, Math.max(-1, rush * 0.9)) - U.uFast.value) * Math.min(1, dt * 12);
    U.uHeld.value += ((finger === undefined ? 0 : 1) - U.uHeld.value) * Math.min(1, dt * 6);
    // the vessel is cut the way the blade leans on the screen
    bone(U.uCut.value);
    plane.subVectors(at, camera.position).cross(lean);
    U.uSlant.value = Math.min(0.012, Math.max(-0.012, (-rise.dot(plane) * 0.004) / (along.dot(plane) || 1e-9)));
    U.uDark.value = shot[8];
    U.uNet.value = shot[9];
    U.uGrow.value = Math.max(grown, 0.085 * rise01(0.02, 0.26, shot[9])); // (how far the first veins are out when the clock begins)
    U.uClear.value = shot[10];
    U.uEnd.value = ends(shot[12] * H, -1);
    U.uTop.value = ends(shot[14] * H, 1);
    U.uFoot.value = shot[15];
    dark.visible = shot[8] > 0.004 || shot[15] > 0.004;
    if (net) net.group.visible = shot[9] > 0.001;
    each?.(t);
    if (tray) {
      tray.uniforms.uTime.value = U.uTime.value;
      if (tray.uniforms.uSince.value !== marked) {
        marked = tray.uniforms.uSince.value;
        lively = t + 400;
      }
    } // (another cell stands out now, and takes a moment for it)
    if (resting && t > lively) return;
    renderer.render(scene, camera);
    frames++;
  }
  /** Where the blade stands on the screen, for what is written in HTML: x in pixels at a height y. */
  function bladeAt(y, place = at, eye = camera) {
    const on = (k) => {
      v.copy(place).addScaledVector(lean, k).project(eye);
      return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, v.z];
    };
    const [x0, y0, z0] = on(0),
      [x1, y1, z1] = on(4);
    return z0 > 1 || z1 > 1 ? 1e5 : x0 + ((y - y0) * (x1 - x0)) / (y1 - y0);
  }
  /** The place between a and b at which something begins to be true. */
  const where = (a, b, is) => {
    for (let i = 0; i < 16; i++) {
      const m = (a + b) / 2;
      if (is(m)) b = m;
      else a = m;
    }
    return (a + b) / 2;
  };
  /** The place on the vessel where the blade goes through a point of the screen. */
  const under = (x, y, eye = camera) => where(0.08, 1.06, (t) => bladeAt(y, pathAt(t, w), eye) >= x);
  /** The place on the vessel whose middle stands at a distance x from the left side of the screen. */
  const over = (x, eye) => where(0.04, 1.1, (t) => (pathAt(t, w).project(eye).x * 0.5 + 0.5) * W >= x);
  /** How far the blade has to reach, from where it stands now, to end at a height y of the screen: down (-1) or up (1). */
  const ends = (y, way) =>
    where(
      -13,
      14,
      (k) =>
        (y -
          (0.5 -
            v
              .copy(at)
              .addScaledVector(lean, way * k)
              .project(camera).y *
              0.5) *
            H) *
          way >=
        0,
    );
  /** The upper and the lower edge of the vessel in a view, at a distance x from the left side of the screen: for what grows out of it in HTML. */
  const edges = (name, x) => {
      const t = over(x, aim(ghost, SHOTS[name]));
      bone(t);
      return [1, -1].map(
        (k) =>
          (0.5 -
            pathAt(t, v)
              .addScaledVector(rise, k * RADIUS)
              .project(ghost).y *
              0.5) *
          H,
      );
    },
    lifts = {};
  size();
  // (every shader is made ready first: made at the first picture they would hold it for half a second)
  if (!quiet)
    renderer.compileAsync(scene, camera).finally(() => {
      if (tray) {
        // (and the cells of the race are drawn once where nobody sees them: a graphics card finishes a program only when it first draws with it, and the whole page would stand still for that on the way into the race)
        tray.uniforms.uSeen.value = 0;
        tray.put(
          [{ left: 0, top: 0, width: 128, height: 4 }],
          W,
          H,
        );
        renderer.render(scene, camera);
        tray.put([], W, H);
      }
      last = 0;
      draw(performance.now()); // (the first picture, over that one)
      renderer.setAnimationLoop(draw);
    });
  return {
    size,
    bladeAt,
    under,
    renderer,
    camera,
    tray,
    /** One picture, for those who do not want movement and for computers that cannot keep up. */
    once() {
      draw(performance.now());
    },
    set each(f) {
      each = f;
      if (quiet) draw(performance.now());
    },
    set pace(x) {
      pace = x;
    },
    get pace() {
      return now;
    },
    get frames() {
      return frames;
    },
    get room() {
      return [W, H];
    },
    set busy(x) {
      busy = x;
    },
    /** Nothing moves: a computer that cannot keep up then draws the picture once with all its points, and rests until something moves again. */
    set resting(on) {
      const is = on && easy > 0 && !quiet;
      if (is === resting) return;
      resting = is;
      lively = last + 250;
      size();
    },
    get easy() {
      return easy;
    },
    get quiet() {
      return quiet;
    },
    point(x, y) {
      want.set(x, y);
    },
    /** How far the blade is held away from where it rests, along the vessel, and how close it keeps to that (3: a stroll, 38: beside the hand, 45: in its grip, and at once). */
    follow(x, close = 38) {
      if (lasts) return;
      if (close !== hold) [loose, taken, hold] = [close > 40 ? close : Math.min(Math.max(firm, 5), close), 0, close];
      pull = x;
      led = true;
    },
    get pull() {
      return pull;
    },
    /** A hand comes in anew: it takes the blade gently, however near to it it comes in. */
    greet() {
      [loose, taken, drift] = [Math.min(firm, 5), 0, 0];
    },
    /** The height on the screen at which it is held, if it is. */
    touch(y) {
      finger = y;
    },
    /** Nobody holds it: it goes back to its place, in its own time and not in a hurry. */
    letGo(close = 2.4) {
      if (close !== hold) [loose, taken, hold] = [Math.min(firm, close), 0, close];
      pull = 0;
      led = false;
    },
    /** Puts the blade to a place on the vessel at once. */
    put(t) {
      lasts = 0;
      rush = 0;
      pull = pulled = t - shot[7];
      led = true;
    },
    get rest() {
      return shot[7];
    },
    get cut() {
      return U.uCut.value;
    },
    /** The blade comes in from further down the vessel and stops where it rests. */
    sweep(far, ms, after = 1) {
      led = false;
      from = far;
      lasts = ms;
      holds = after;
      return new Promise((done) => {
        swept = done;
      });
    }, // (`after`: pictures it waits for, the first one takes the longest)
    /** Puts the resting place of a view under a point of the screen, before the camera is there (without `x` it stays); `foot` and `head`: the heights at which the blade ends, also above
     *  or below the vessel. */
    fit(name, x, y, foot, head) {
      const s = SHOTS[name];
      aim(ghost, s);
      if (x !== undefined) s[7] = under(x, y, ghost);
      s[12] = foot === undefined ? 1.4 : foot / H;
      s[14] = head === undefined ? -0.4 : head / H;
      return (h) => bladeAt(h, pathAt(s[7], w), ghost);
    },
    /** Lifts or lowers a view until the middle of the vessel stands at a height y of the screen. */
    level(name, y) {
      const s = SHOTS[name];
      s[4] = where(s[1] - 9, s[1] + 12, (up) => {
        s[4] = up;
        aim(ghost, s);
        return (0.5 - pathAt(over(W / 2, ghost), v).project(ghost).y * 0.5) * H >= y;
      });
    },
    edges,
    /** Lifts a view until the vessel's lower edge, at a distance x from the left side of the screen, stands at a height y. Where it is higher by itself nothing changes. */
    lift(name, x, y) {
      const s = SHOTS[name],
        own = (lifts[name] ??= s[4]),
        low = (up) => {
          s[4] = up;
          return edges(name, x)[1] > y;
        };
      s[4] = low(own) ? where(own - 8, own, low) : own;
    },
    tagged: TAGGED,
    /** Where one of the cells that carry a name is: x and y on the screen, how far along the vessel, and how often it has come round. (The same sum as in the shader of the cells.) */
    cell(i) {
      const r = seeds[i * 4 + 1] * 0.86,
        a = seeds[i * 4 + 2],
        way = seeds[i * 4] + (U.uDist.value * (1 - 0.42 * r * r) * 0.554) / (1 - begins),
        u = begins + (way - Math.floor(way)) * (1 - begins);
      bone(u);
      pathAt(u, v)
        .addScaledVector(rise, Math.cos(a) * r * RADIUS * 0.84)
        .addScaledVector(out, Math.sin(a) * r * RADIUS * 0.84)
        .project(camera);
      return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, u, Math.floor(way)];
    },
    /** Hangs a crawl in front of the artery. `grow` says how much of it has been read, 0 to 1. */
    crawl(data) {
      net = veins(data, pathAt(0.012), U, OUT);
      if (!quiet) renderer.compileAsync(net.group, camera, scene);
      scene.add(net.group);
    },
    grow(k) {
      grown = k;
    },
    /** Where page i of the crawl stands on the screen. */
    spot(i) {
      v.copy(net.at[i]).project(camera);
      return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H];
    },
    /** Moves the camera to one of the SHOTS, or between two of them. */
    shoot(a, b = a, k = 0) {
      goal = SHOTS[a].map((x, i) => x + (SHOTS[b][i] - x) * k);
    },
    text(next) {
      U.uText.value.dispose();
      U.uText.value = textOf(next);
    },
  };
}
