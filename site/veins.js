// A crawl as a tree of veins that feeds the artery: every page a knot, every first link to it a vein, in the order in which they were really read.
import * as THREE from "./three/three.module.min.js";

const some = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
/** Lays the pages out to the left of `root` as a crown: whoever has more pages behind it gets more room. */
export function layout(pages, root) {
  const kids = pages.map(() => []),
    weight = pages.map(() => 1),
    at = pages.map(() => new THREE.Vector3()),
    depth = pages.map(() => 0),
    way = pages.map(() => new THREE.Vector3(-1, 0, 0));
  pages.forEach(([, p], i) => {
    if (i) kids[Math.max(0, p)].push(i);
  });
  for (let i = pages.length - 1; i > 0; i--) weight[Math.max(0, pages[i][1])] += weight[i];
  (function put(i, from, to, d, over) {
    const a = (from + to) / 2,
      r = [0, 9.5, 20, 28][Math.min(3, d)] * (0.86 + 0.34 * some(i, 1));
    depth[i] = d;
    at[i].set(root.x - r * Math.cos(a) * 1.3, root.y + r * Math.sin(a) * 0.62 + d * 0.3, root.z + (d ? (some(i, 2) - 0.5) * 15 : 0));
    if (d) way[i].copy(at[i]).sub(at[over]).normalize();
    // the heavy ones do not stand beside each other
    const order = [...kids[i]].sort((x, y) => some(x, 5) - some(y, 5)),
      all = order.reduce((n, k) => n + Math.sqrt(weight[k]) + 0.5, 0);
    let x = from;
    for (const k of order) {
      const w = ((Math.sqrt(weight[k]) + 0.5) / all) * (to - from);
      put(k, x, x + w, d + 1, i);
      x += w;
    }
  })(0, -0.98, 1.44, 0, 0);
  return { at, depth, weight, way };
}

export function veins({ pages, took }, root, U, OUT) {
  const { at, depth, weight, way } = layout(pages, root),
    n = pages.length - 1,
    g = new THREE.InstancedBufferGeometry(),
    strip = new THREE.PlaneGeometry(1, 2, 44, 1),
    group = new THREE.Group();
  const put = {
      aFrom: new Float32Array(n * 3),
      aOne: new Float32Array(n * 3),
      aTwo: new Float32Array(n * 3),
      aTo: new Float32Array(n * 3),
      aMore: new Float32Array(n * 4),
      aNear: new Float32Array(n),
    },
    v = new THREE.Vector3();
  // (a site of four hundred pages gets no thicker veins than one of ninety, and its knots no more light together)
  const part = 90 / pages.length,
    heaviest = Math.max(...weight.filter((_, i) => depth[i] === 1)),
    letters = pages.map((p) => p[3]).sort((a, b) => a - b)[Math.floor(pages.length * 0.9)],
    light = Math.min(1, (120 / pages.length) ** 0.75).toFixed(2);
  const wide = (i) => (i ? 0.028 + 0.105 * Math.sqrt(Math.max(0.16, (weight[i] - 0.8) * part)) : 0.9);
  for (let i = 1; i <= n; i++) {
    const p = Math.max(0, pages[i][1]),
      a = at[p],
      b = at[i],
      j = i - 1,
      long = a.distanceTo(b);
    a.toArray(put.aFrom, j * 3);
    b.toArray(put.aTo, j * 3);
    v.copy(a)
      .addScaledVector(way[p], long * (0.34 + 0.2 * some(i, 3)))
      .toArray(put.aOne, j * 3); // leaves the way its parent came
    v.copy(b)
      .addScaledVector(way[i], -long * 0.3)
      .add(new THREE.Vector3(0, (some(i, 4) - 0.5) * long * 0.3, (some(i, 6) - 0.5) * long * 0.4))
      .toArray(put.aTwo, j * 3);
    put.aMore.set(
      [
        depth[i] === 1 ? 0.95 * (weight[i] / heaviest) ** 0.2 : Math.min(wide(p) * 0.62, wide(i) * 3),
        wide(i) * 0.55,
        depth[i] === 1 && i < 10 ? 0 : Math.max(0, pages[i][2] / took - 0.06),
        pages[i][2] / took,
      ],
      j * 4,
    ); // (the first ones come out of the vessel with the camera, so it never stands there with an open end; their knots light when they were read)
    put.aNear[j] = depth[i] === 1 ? 1 : 0.45; // (how thin it begins: those that leave the artery itself are its root and begin whole)
  }
  g.index = strip.index;
  g.setAttribute("position", strip.attributes.position);
  g.setAttribute("uv", strip.attributes.uv);
  for (const [name, a] of Object.entries(put)) g.setAttribute(name, new THREE.InstancedBufferAttribute(a, a.length / n));
  g.instanceCount = n;
  const add = (m, order) => {
    m.frustumCulled = false;
    m.renderOrder = order;
    group.add(m);
  };
  const far = `float far=smoothstep(36.,58.,-vZ);`;
  add(
    new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        // (a vein narrows into its knot, and comes out of its parent's as thin: no end is ever seen)
        uniforms: U,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        vertexShader: `attribute vec3 aFrom,aOne,aTwo,aTo; attribute vec4 aMore; attribute float aNear; uniform float uGrow,uTime; varying float vS,vL,vG,vI,vZ,vW,vA; float sq(float x){ return x*x; }
      vec3 way(float t){ float o=1.-t, s=aMore.w*61.; vec3 p=o*o*o*aFrom+3.*o*o*t*aOne+3.*o*t*t*aTwo+t*t*t*aTo; float b=4.*t*o*(.25+.75*t); return p+b*vec3(sin(t*11.+s)*.18,sin(t*8.+s*1.7)*.42+sin(t*21.+s)*.13,cos(t*9.+s*2.3)*.6); }
      void main(){ float g=clamp((uGrow-aMore.z)/max(.0001,aMore.w-aMore.z),0.,1.), t=uv.x*g; vec3 p=way(t), d=way(t+.01)-way(t-.01); float beat=.5+.5*sin(t*distance(aFrom,aTo)*1.1+uTime*4.+aMore.w*40.);
        vec4 m=viewMatrix*vec4(p,1.); vec2 k=normalize((mat3(viewMatrix)*d).xy+.00001); vW=mix(aMore.x,aMore.y,pow(t,.55))*(1.+.10*beat)*mix(.34,1.,sqrt(1.-sq(smoothstep(.86,1.,uv.x))))*mix(aNear,1.,smoothstep(0.,.12,uv.x)); m.xy+=vec2(-k.y,k.x)*position.y*vW; vS=position.y; vL=t*distance(aFrom,aTo); vG=g; vI=aMore.w; vZ=m.z; vA=mix(smoothstep(0.,.09,uv.x),1.,step(aNear,.99)); gl_Position=projectionMatrix*m; }`, // (those of the root come out of the vessel's skin: they have no edge there)
        fragmentShader: `uniform float uTime,uNet; varying float vS,vL,vG,vI,vZ,vW,vA; float sq(float x){ return x*x; } void main(){ float s=clamp(vS,-1.,1.), n=sqrt(max(0.,1.-s*s)); ${far} float w1=fract(vL*.085+uTime*.62+vI*7.), w2=fract(vL*.05+uTime*.38+vI*13.); float beat=exp(-sq((w1-.5)*15.))+.6*exp(-sq((w2-.5)*24.));
      vec3 c=mix(vec3(.022,.0005,.002),vec3(.30,.005,.012),pow(n,2.1))+vec3(.50,.02,.026)*pow(1.-n,2.)*.55+vec3(1.,.62,.60)*pow(max(0.,1.-abs(s+.45)*3.4),3.)*.30+vec3(1.5,.13,.12)*beat*n;
      c=mix(c,vec3(.010,.004,.009),far*.86); float a=smoothstep(1.,.80,abs(s))*uNet*step(.001,vG)*mix(1.,.55,far)*vA; gl_FragColor=vec4(c,a); ${OUT} }`,
      }),
    ),
    3,
  );
  const knots = new THREE.BufferGeometry().setFromPoints(at),
    read = new Float32Array(pages.length * 2);
  pages.forEach((p, i) =>
    read.set([i ? p[2] / took : 0, i ? 1.9 + 3.4 * Math.min(1.3, Math.sqrt(p[3] / letters)) + (depth[i] === 1 ? 2.2 : 0) : 0], i * 2),
  );
  knots.setAttribute("aRead", new THREE.BufferAttribute(read, 2));
  add(
    new THREE.Points(
      knots,
      new THREE.ShaderMaterial({
        uniforms: U,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec2 aRead; uniform float uGrow,uSize; varying float vOn,vZ; float sq(float x){ return x*x; } void main(){ vOn=(uGrow-aRead.x)*11.; vec4 m=viewMatrix*vec4(position,1.); vZ=m.z; gl_Position=projectionMatrix*m; float pop=smoothstep(0.,.2,vOn)*(1.+2.2*exp(-sq((vOn-.3)*3.6))); gl_PointSize=uSize*aRead.y*pop*22./-m.z; }`,
        fragmentShader: `uniform float uNet; varying float vOn,vZ; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); if(d>1.||vOn<=0.) discard; ${far} float hot=exp(-max(0.,vOn-.2)*1.6), core=smoothstep(.30,.20,d), halo=pow(1.-d,3.); vec3 c=mix(vec3(.30,.72,.95),vec3(1.4,.10,.10),hot); gl_FragColor=vec4((vec3(.80,.96,1.)*core*mix(${light},1.1,${light})+c*halo*.55*${light})*uNet*mix(1.,.25,far),1.); ${OUT} }`,
      }),
    ),
    5,
  );
  return { group, at, depth };
}
