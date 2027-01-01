// The races: a lane for every reader, a cell in it for every page. A page that has not been read is a dark seed; when the reader is through with it, it turns to ice, or to blood when it was read
// wrong. Whoever has read all pages lets its blood run to the left: how long the red is, is what it has lost. (In the race of the crawlers a cell is a page brought home, in that of the tech stacks a product named.)
// They are drawn in the pixels of the page, so they stand exactly in the boxes the HTML keeps free for them.
import * as THREE from "./three/three.module.min.js";

const MOST = 12;
/** `cells`: how many the largest of the races needs. Which page is right in which lane, and when it is read, comes with `load`. */
export function plates({ cells: n }, { TURN, OUT }) {
  // (small on the screen and thousands of them: a coarser cell than those of the stream)
  const side = [
      [0, 0.17],
      [0.42, 0.2],
      [0.78, 0.33],
      [0.95, 0.24],
      [1, 0],
    ],
    cell = new THREE.LatheGeometry(
      [
        ...side,
        ...side
          .slice(0, -1)
          .reverse()
          .map(([r, y]) => [r, -y]),
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      14,
    );
  const g = new THREE.InstancedBufferGeometry(),
    place = new Float32Array(n * 4),
    told = new Float32Array(n * 2).fill(1e9);
  g.index = cell.index;
  g.setAttribute("position", cell.attributes.position);
  g.setAttribute("normal", cell.attributes.normal);
  for (let i = 0; i < n; i++) place[i * 4 + 3] = Math.random();
  g.setAttribute("aPlace", new THREE.InstancedBufferAttribute(place, 4)); // where it is read, where it comes to rest, its lane, a number of its own
  g.setAttribute("aTold", new THREE.InstancedBufferAttribute(told, 2)); // the second of the race in which it is read, and whether it is right
  g.instanceCount = n; // (all of them in the first lane until a race is loaded: nobody sees them before that)
  const uniforms = {
    uTime: { value: 0 },
    uClock: { value: 0 },
    uPop: { value: 0.2 },
    uSeen: { value: 1 },
    uAcross: { value: 128 },
    uDeep: { value: 4 }, // (how many stand beside each other and how deep: the shape of the box decides, cold.css .field i)
    uOf: { value: 512 },
    uView: { value: new THREE.Vector2(1, 1) },
    uBoxes: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) },
    uRest: { value: new Float32Array(MOST) },
    uFaint: { value: new Float32Array(MOST) }, // (a lane that runs in another class: how far it steps back)
    uMark: { value: -9 },
    uSince: { value: 0 },
    uHand: { value: new THREE.Vector2(-999, -999) },
    uNear: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      vertexShader: `${TURN} attribute vec4 aPlace; attribute vec2 aTold; uniform vec4 uBoxes[${MOST}]; uniform vec2 uView,uHand; uniform float uRest[${MOST}],uFaint[${MOST}],uMark,uSince,uClock,uPop,uTime,uAcross,uDeep,uOf,uNear; varying vec3 vN; varying float vRead,vRight,vFlash,vOn,vNear,vFaint;
      vec2 spot(float k,float deep){ float col=floor((k+.5)/deep); return vec2(col+.5,k-col*deep+.5); }
      void main(){ int row=int(aPlace.z+.5); vec4 b=uBoxes[row]; float deep=uDeep, d=b.z/uAcross, own=aPlace.w; vRight=aTold.y; vFaint=uFaint[row];
        float s=clamp((uClock-aTold.x)/uPop,0.,1.), go=clamp(uRest[row]*1.7-own*.7,0.,1.); go=go*go*(3.-2.*go); vRead=smoothstep(0.,.35,s); vFlash=s*(1.-s)*4.;
        vec2 at=b.xy+mix(spot(aPlace.x,deep),spot(aPlace.y,deep),go)*d; at.y+=sin(go*3.1416)*(own-.5)*b.w*1.5; // (they do not slide in rank and file, they flow)
        vec2 far=(at-uHand)/d; vNear=exp(-dot(far,far)*.055)*uNear;
        vOn=(1.-step(.5,abs(float(gl_InstanceID)-aPlace.z*uOf-uMark)))*smoothstep(0.,.18,uTime-uSince); // the page that is being followed, once in every lane
        float a=own*6.283, tilt=.16+.12*sin(uTime*1.1+a*3.)*(1.-min(vRight,1.)*vRead)+vFlash*1.5+vNear*(.5+.5*sin(uTime*5.+a))+sin(go*3.1416)*4.; // (it turns over as it is read, and under the hand)
        float big=mix(.17,.47,vRead)+vFlash*.38+vNear*.2+vOn*.62;
        mat3 M=turn(vec3(cos(a),sin(a),0.),tilt); vec3 p=M*vec3(position.x,-position.z,position.y)*d*big; vN=M*vec3(normal.x,-normal.z,normal.y);
        vec2 to=(at+vec2(p.x,-p.y))/uView*2.-1.; gl_Position=vec4(to.x,-to.y,-.9-p.z*.0015-(vOn+vFlash+vNear)*.03,1.); }`,
      fragmentShader: `uniform float uSeen; varying vec3 vN; varying float vRead,vRight,vFlash,vOn,vNear,vFaint;
      void main(){ vec3 N=normalize(vN); float d=clamp(N.z,0.,1.), f=pow(1.-d,3.), key=max(dot(N,normalize(vec3(-.5,.75,.45))),0.), s=smoothstep(.80,.97,dot(reflect(vec3(0.,0.,-1.),N),normalize(vec3(-.4,.78,.48))));
        vec3 seed=vec3(.030,.050,.066)*(.5+key)+vec3(.05,.09,.12)*f, raw=mix(vec3(.06,.001,.004),vec3(.86,.014,.030),.22+.78*key)+vec3(1.,.03,.035)*f*.5+vec3(1.,.42,.38)*s*.34, ice=mix(vec3(.020,.060,.090),vec3(.30,.50,.62),.10+.90*key)+vec3(.30,.60,.76)*f*.5+vec3(.7,.9,1.)*s*.35;
        float cold=min(vRight,1.), alone=max(vRight-1.,0.); ice=mix(ice,vec3(.34,.37,.38)+vec3(.62)*key+vec3(.5)*s,alone); // (whiter than ice: what nobody else has found)
        vec3 c=mix(seed,mix(raw,ice,cold),vRead); c+=vFlash*mix(vec3(.9,.10,.10),vec3(.55,.85,1.),cold)*(.35+f); c*=(1.+vOn*.5+vNear*.3)*(1.-vFaint*(1.-vOn*.6)); c+=vOn*vec3(.80,.95,1.)*(f*1.6+s*.8);
        gl_FragColor=vec4(c,uSeen); ${OUT} }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  mesh.visible = false;
  let room = 512;
  return {
    mesh,
    uniforms,
    get across() {
      return uniforms.uAcross.value;
    },
    get deep() {
      return uniforms.uDeep.value;
    },
    /** For every lane and page: where it is read (`slot`), where it comes to rest (`rest`), whether it is right, whether nobody else has it (`alone`), and the second in which it is read (`at`). `places`: room in a lane. */
    load(all, places) {
      const of = all[0].right.length;
      uniforms.uOf.value = of;
      room = places;
      g.instanceCount = all.length * of;
      all.forEach(({ slot, rest, right, alone, at, faint }, p) => {
        uniforms.uFaint.value[p] = faint ?? 0;
        for (let i = 0; i < of; i++) {
          const k = p * of + i;
          place[k * 4] = slot[i];
          place[k * 4 + 1] = rest[i];
          place[k * 4 + 2] = p;
          told[k * 2] = at[i];
          told[k * 2 + 1] = right[i] + (alone?.[i] ?? 0);
        }
      });
      g.attributes.aPlace.needsUpdate = g.attributes.aTold.needsUpdate = true;
    },
    /** Lets one page stand out in every lane; none: -9. */
    mark(page) {
      uniforms.uMark.value = page;
      uniforms.uSince.value = uniforms.uTime.value;
    },
    /** The boxes on the screen, one a reader, in pixels; none: nothing is drawn. */
    put(boxes, w, h) {
      mesh.visible = boxes.length > 0;
      uniforms.uView.value.set(w, h);
      if (boxes[0]?.height) {
        uniforms.uAcross.value = Math.round(Math.sqrt((room * boxes[0].width) / boxes[0].height));
        uniforms.uDeep.value = Math.round(room / uniforms.uAcross.value);
      }
      boxes.forEach((r, i) => uniforms.uBoxes.value[i].set(r.left, r.top, r.width, r.height));
    },
  };
}
