import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

/* ───────── assets ───────── */
const A = {
  logo:'assets/logo.png',
  compass:'assets/compass.webp', daher:'assets/daher.webp', homelands:'assets/homelands.webp',
  feather:'assets/feather.webp', horn:'assets/horn.webp', sabaho:'assets/sabaho.webp'
};
const PIECES = [
  {k:'compass',  ds:.17, o:'Memory panel', t:'The Compass',      ar:'البوصلة',      tag:'Relief panel · hand-carved', d:'For the person who reached out a hand and led the way out of the dark.'},
  {k:'daher',    ds:.30, o:'Family sign', t:'The Family Bell',  ar:'جرس العيلة',   tag:'Entrance sign · live edge',  d:'A name at the door and a bell to ring. The simplest idea often carries the most.'},
  {k:'homelands',ds:.24, o:'Family tree or map', t:'Two Homelands',    ar:'شجرة العيلة',  tag:'Family tree · wall piece',   d:'A family tree told as two maps, one for each place the family calls home.'},
  {k:'feather',  ds:.34, o:'Sculpture or desk piece', t:'The Poet’s Quill', ar:'ريشة الشاعر',  tag:'Sculpture · tribute',        d:'A carved feather for a poet, his name written into the grain beside it.'},
  {k:'horn',     ds:.42, o:'Sculpture or desk piece', t:'The Horn',         ar:'منحوتة',        tag:'Sculpture · personalised',   d:'Shaped by hand into one clean curve and set on a base that carries a name.'},
  {k:'sabaho',   ds:.32, o:'Sculpture or desk piece', t:'Sabaho',           ar:'صباحو',         tag:'Desk piece · engraved',      d:'Good morning, in wood. A word, a name and room for a single flower.'}
];
const root = document.documentElement, body = document.body;
root.style.setProperty('--logo', `url("${A.logo}")`);

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v,a=0,b=1) => Math.min(b,Math.max(a,v));
const lerp = (a,b,t) => a+(b-a)*t;
const sstep = (a,b,v) => { const t=clamp((v-a)/(b-a)); return t*t*(3-2*t); };
const eio = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* captions */
const capsEl = $('#caps');
capsEl.innerHTML = PIECES.map((p,i)=>`<article class="cap" data-i="${i}"><span class="tag">${p.tag}</span><h3>${p.t}<span lang="ar">${p.ar}</span></h3><p>${p.d}</p><a href="#order" data-piece="${i}">Order one like it</a></article>`).join('');
const capEls = $$('.cap');

/* ───────── helpers: noise + wood ───────── */
function makeNoise(seed){
  let s = (seed*2654435761)>>>0;
  const r = () => (s = (Math.imul(s,1664525)+1013904223)>>>0, s/4294967296);
  const perm = Array.from({length:256},(_,i)=>i);
  for(let i=255;i>0;i--){ const j=(r()*(i+1))|0; [perm[i],perm[j]]=[perm[j],perm[i]]; }
  const p = new Uint8Array(512); for(let i=0;i<512;i++) p[i]=perm[i&255];
  const g = new Float32Array(256); for(let i=0;i<256;i++) g[i]=r();
  return (x,y)=>{
    const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, X=xi&255, Y=yi&255;
    const a=g[p[X+p[Y]]], b=g[p[X+1+p[Y]]], c=g[p[X+p[Y+1]]], d=g[p[X+1+p[Y+1]]];
    const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
    return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
  };
}
function woodCanvas(w,h,o){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const ctx=c.getContext('2d'), img=ctx.createImageData(w,h), d=img.data, n=makeNoise(o.seed||1);
  const [r1,g1,b1]=o.light, [r2,g2,b2]=o.dark, asp=w/h, rings=o.rings||8, warp=o.warp||2;
  for(let y=0;y<h;y++){ const v=y/h;
    for(let x=0;x<w;x++){ const u=x/w*asp;
      const wp = n(u*1.1,v*2.0) + n(u*2.9+9,v*5.1)*.45 + n(u*7+3,v*13)*.12;
      let t = .5+.5*Math.sin((v*rings + wp*warp)*6.2832); t = Math.pow(t,2.4);
      const fib = n(u*9+3, v*210), mid = n(u*2.2+11, v*46), pore = n(u*52, v*560), big = n(u*.7+20, v*.9+4);
      const k = clamp(t*.34 + fib*.26 + mid*.24 + (pore>.76?.2:0) - .06);
      const sh = .86 + big*.30;
      const i=(y*w+x)*4;
      d[i]=(r1+(r2-r1)*k)*sh; d[i+1]=(g1+(g2-g1)*k)*sh; d[i+2]=(b1+(b2-b1)*k)*sh; d[i+3]=255;
    }
  }
  ctx.putImageData(img,0,0); return c;
}
const loadImg = src => new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; });
const tint = (img,w,h,color) => { const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d');
  x.drawImage(img,0,0,w,h); x.globalCompositeOperation='source-in'; x.fillStyle=color; x.fillRect(0,0,w,h); return c; };

/* ───────── boot ───────── */
const barfill = $('#barfill'); const setBar = v => barfill.style.transform=`scaleX(${v})`;
let gl;
try { gl = await boot(); } catch(e){ console.error(e); fallback(); }

function fallback(){
  body.classList.add('nogl','ready'); body.classList.remove('lock'); $('#intro').classList.add('gone');
  capEls.forEach(c=>c.classList.add('on'));
}

async function boot(){
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
  if(!renderer.getContext()) throw new Error('no webgl');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const BG = 0x0e0906;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, .044);
  const camera = new THREE.PerspectiveCamera(40, 1, .05, 120);
  setBar(.12);

  /* load */
  const [logoImg, ...pImgs] = await Promise.all([loadImg(A.logo), ...PIECES.flatMap(p=>[loadImg(A[p.k]), loadImg(`assets/${p.k}_d.png`), loadImg(`assets/${p.k}_n.webp`)])]);
  setBar(.4);
  await Promise.race([
    Promise.all([document.fonts.load('700 60px "Aref Ruqaa"','خلي'), document.fonts.load('400 60px "Allura"','Ab'), document.fonts.load('300 40px "Fraunces"','Ab')]).catch(()=>{}),
    new Promise(r=>setTimeout(r,2500))
  ]);
  await new Promise(r=>setTimeout(r,30));

  /* environment (soft studio: warm lamp, warm side, cool rim) */
  {
    const es = new THREE.Scene(); es.background = new THREE.Color(0x0b0705);
    const glow = (hex,k,pos,size) => { const m=new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({color:new THREE.Color(hex).multiplyScalar(k)})); m.position.set(...pos); es.add(m); };
    glow(0xffc88a,9,[3,6,3],[5,.2,5]); glow(0xff9a52,3.2,[-7,1,2],[.2,6,6]); glow(0x7089ad,1.6,[6,0,-5],[.2,7,7]);
    glow(0x4a2c16,1.2,[0,-6,0],[14,.2,14]); glow(0xffd9a8,2.2,[0,2,8],[6,3,.2]);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es,.035).texture; pm.dispose();
  }

  /* wood textures */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (cv,color=true) => { const t=new THREE.CanvasTexture(cv); if(color) t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping; t.anisotropy=Math.min(8,maxAniso); return t; };
  const cvWalnut = woodCanvas(768,768,{seed:7, light:[124,76,43], dark:[40,21,11], rings:4.5, warp:2.4});
  setBar(.55); await new Promise(r=>setTimeout(r,16));
  const cvPlank  = woodCanvas(512,512,{seed:23,light:[92,56,31], dark:[30,16,9], rings:6, warp:1.4});
  const cvSlab   = woodCanvas(1024,648,{seed:41,light:[134,84,46], dark:[46,24,12], rings:3.4, warp:2.8});
  setBar(.75); await new Promise(r=>setTimeout(r,16));
  const tWalnut = tex(cvWalnut), tWalnutB = tex(cvWalnut,false), tPlank = tex(cvPlank), tPlankB = tex(cvPlank,false);
  const NOFOG={fog:false};
  const woodMat = (map,bump,extra={}) => new THREE.MeshPhysicalMaterial({map, bumpMap:bump, bumpScale:1.0, roughness:.56, metalness:0, clearcoat:.3, clearcoatRoughness:.45, envMapIntensity:.75, ...extra});
  try{ root.style.setProperty('--woodimg', `url(${cvSlab.toDataURL('image/jpeg',.8)})`); }catch(e){}

  /* geometry helpers */
  const planarUV = (geo,x0,x1,y0,y1) => { const p=geo.attributes.position, uv=geo.attributes.uv;
    for(let i=0;i<p.count;i++) uv.setXY(i,(p.getX(i)-x0)/(x1-x0),(p.getY(i)-y0)/(y1-y0)); uv.needsUpdate=true; return geo; };
  const roundRect = (w,h,r) => { const s=new THREE.Shape(), x=-w/2, y=-h/2;
    s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s; };

  /* ───── hero slab with burned-in logo ───── */
  const SW=3.1, SH=1.96;
  const slab = new THREE.Group(); scene.add(slab);
  const slabC = document.createElement('canvas'); slabC.width=1024; slabC.height=648; const sctx=slabC.getContext('2d');
  const slabB = document.createElement('canvas'); slabB.width=1024; slabB.height=648; const bctx=slabB.getContext('2d');
  const LW = 590, LH = LW*760/1260, LX=(1024-LW)/2, LY=(648-LH)/2-6;
  const burnC = document.createElement('canvas'); burnC.width=1024; burnC.height=648;
  { const x=burnC.getContext('2d'); const tl=tint(logoImg,LW,LH,'rgba(24,10,3,.93)');
    x.shadowColor='rgba(30,12,3,.85)'; x.shadowBlur=14; x.drawImage(tl,LX,LY); x.shadowBlur=4; x.drawImage(tl,LX,LY); }
  const bumpLogo = document.createElement('canvas'); bumpLogo.width=1024; bumpLogo.height=648;
  { const x=bumpLogo.getContext('2d'); const tl=tint(logoImg,LW,LH,'#000'); x.shadowColor='#000'; x.shadowBlur=5; x.drawImage(tl,LX,LY); x.drawImage(tl,LX,LY); }
  const tSlab = tex(slabC), tSlabB = tex(slabB,false);
  let lastEngrave=-1;
  function engrave(p){
    if(Math.abs(p-lastEngrave)<.002) return; lastEngrave=p;
    const cw = Math.max(1,Math.round((LX-30 + (LW+60)*p)));
    sctx.globalAlpha=1; sctx.drawImage(cvSlab,0,0);
    if(p>0) sctx.drawImage(burnC,0,0,cw,648,0,0,cw,648);
    bctx.globalAlpha=1; bctx.fillStyle='#bdbdbd'; bctx.fillRect(0,0,1024,648);
    bctx.globalAlpha=.42; bctx.drawImage(cvSlab,0,0); bctx.globalAlpha=1;
    if(p>0) bctx.drawImage(bumpLogo,0,0,cw,648,0,0,cw,648);
    tSlab.needsUpdate=true; tSlabB.needsUpdate=true;
  }
  {
    // live-edge outline
    const n=makeNoise(5), pts=[], N=64, k=5.2;
    for(let i=0;i<N;i++){ const a=i/N*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
      const x=Math.sign(c)*Math.pow(Math.abs(c),2/k)*SW/2, y=Math.sign(s)*Math.pow(Math.abs(s),2/k)*SH/2;
      const edge = Math.abs(s)>.55 ? 1 : .25;
      pts.push(new THREE.Vector2(x + (n(i*.33,2)-.5)*.05*edge, y + (n(i*.27,9)-.5)*.11*edge)); }
    const curve = new THREE.SplineCurve([...pts,pts[0]]);
    const shape = new THREE.Shape(curve.getPoints(260));
    const geo = new THREE.ExtrudeGeometry(shape,{depth:.2,bevelEnabled:true,bevelThickness:.045,bevelSize:.045,bevelSegments:8,curveSegments:8});
    geo.translate(0,0,-.1); planarUV(geo,-SW/2,SW/2,-SH/2,SH/2);
    const mFace = woodMat(tSlab,tSlabB,{bumpScale:2.2, clearcoat:.18, ...NOFOG});
    const mSide = woodMat(tWalnut,tWalnutB,{color:0x8a7566, roughness:.75, clearcoat:.1, ...NOFOG});
    slab.add(new THREE.Mesh(geo,[mFace,mSide]));
  }
  engrave(reduce?1:0);

  /* laser bar + sparks (intro) */
  const dot = (()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'); const g=x.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.25,'rgba(255,220,170,.75)'); g.addColorStop(1,'rgba(255,160,80,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
  const laser = new THREE.Sprite(new THREE.SpriteMaterial({map:dot,color:0xffb070,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));
  laser.scale.set(.16,1.5,1); laser.visible=false; scene.add(laser);
  const SP=90, spPos=new Float32Array(SP*3), spVel=new Float32Array(SP*3), spLife=new Float32Array(SP);
  const spGeo=new THREE.BufferGeometry(); spGeo.setAttribute('position',new THREE.BufferAttribute(spPos,3));
  const sparks=new THREE.Points(spGeo,new THREE.PointsMaterial({map:dot,size:.045,color:0xffa050,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));
  sparks.frustumCulled=false; sparks.visible=false; scene.add(sparks);
  for(let i=0;i<SP;i++) spPos[i*3+1]=-99;

  /* ───── heart keepsake box ───── */
  const HEART_Z = -15;
  const heart = new THREE.Group(); heart.position.set(0,0,HEART_Z); scene.add(heart);
  const heartShape = () => { const s=new THREE.Shape();
    s.moveTo(0,-.96); s.bezierCurveTo(-.34,-.62,-1.06,-.16,-1.06,.38); s.bezierCurveTo(-1.06,.80,-.74,1.0,-.5,1.0);
    s.bezierCurveTo(-.24,1.0,-.03,.84,0,.62); s.bezierCurveTo(.03,.84,.24,1.0,.5,1.0); s.bezierCurveTo(.74,1.0,1.06,.80,1.06,.38);
    s.bezierCurveTo(1.06,-.16,.34,-.62,0,-.96); return s; };
  const HB=[-1.12,1.12,-1.02,1.06], HD=.13, HBV=.05, HT=HD/2+HBV;
  const heartGeo = () => { const g=new THREE.ExtrudeGeometry(heartShape(),{depth:HD,bevelEnabled:true,bevelThickness:HBV,bevelSize:HBV,bevelSegments:8,curveSegments:56}); g.translate(0,0,-HD/2); return planarUV(g,...HB); };
  const faceGeo = () => planarUV(new THREE.ShapeGeometry(heartShape(),56),...HB);
  const mHeart = woodMat(tWalnut,tWalnutB,{bumpScale:1.2, ...NOFOG});
  const mHeartSide = woodMat(tWalnut,tWalnutB,{color:0x9c8676, roughness:.7, clearcoat:.15, ...NOFOG});
  // engraved face textures
  const FW=768, FH=Math.round(768*(HB[3]-HB[2])/(HB[1]-HB[0]));
  function faceTex(draw){
    const ink=document.createElement('canvas'); ink.width=FW; ink.height=FH; const ix=ink.getContext('2d'); draw(ix);
    const c=document.createElement('canvas'); c.width=FW; c.height=FH; const x=c.getContext('2d');
    x.drawImage(cvWalnut,0,0,FW,FH);
    const burn=tint(ink,FW,FH,'rgba(22,9,3,.92)'); x.shadowColor='rgba(26,10,3,.8)'; x.shadowBlur=9; x.drawImage(burn,0,0); x.shadowBlur=0; x.drawImage(burn,0,0);
    const b=document.createElement('canvas'); b.width=FW; b.height=FH; const bx=b.getContext('2d');
    bx.fillStyle='#bdbdbd'; bx.fillRect(0,0,FW,FH); bx.globalAlpha=.42; bx.drawImage(cvWalnut,0,0,FW,FH); bx.globalAlpha=1;
    const blk=tint(ink,FW,FH,'#000'); bx.shadowColor='#000'; bx.shadowBlur=4; bx.drawImage(blk,0,0); bx.drawImage(blk,0,0);
    return woodMat(tex(c),tex(b,false),{bumpScale:2.4, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2, ...NOFOG});
  }
  const mOuter = faceTex(x=>{ const w=300,h=w*760/1260; x.drawImage(logoImg,(FW-w)/2,FH*.40-h/2,w,h); });
  const mLidIn = faceTex(x=>{ x.save(); x.translate(FW/2,FH*.43); x.rotate(-.16); x.fillStyle='#000'; x.textAlign='center'; x.textBaseline='middle'; x.direction='rtl';
    x.font='700 92px "Aref Ruqaa", serif'; x.fillText('خلّي لكل ذكرى',-6,-54); x.fillText('فكرة',-30,58); x.restore(); });
  const mBaseIn = faceTex(x=>{ // engraved cedar
    x.fillStyle='#000'; x.save(); x.translate(FW/2,FH*.44);
    x.beginPath(); x.moveTo(-13,150); x.lineTo(-9,-150); x.lineTo(9,-150); x.lineTo(13,150); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-60,160); x.quadraticCurveTo(0,138,60,160); x.lineTo(60,168); x.lineTo(-60,168); x.closePath(); x.fill();
    const tiers=[[108,172,26],[58,150,24],[10,124,22],[-36,96,20],[-78,68,18],[-116,42,15]];
    for(const [y,hw,th] of tiers){ x.beginPath(); x.moveTo(-hw,y+th*.25);
      x.bezierCurveTo(-hw*.6,y-th*.9,-hw*.2,y-th*1.1,0,y-th*1.25); x.bezierCurveTo(hw*.2,y-th*1.1,hw*.6,y-th*.9,hw,y+th*.25);
      const sc=5; for(let i=0;i<sc;i++){ const xa=hw-(2*hw)*(i/sc), xb=hw-(2*hw)*((i+1)/sc); x.quadraticCurveTo((xa+xb)/2,y+th*.25-th*.85,xb,y+th*.25); }
      x.closePath(); x.fill(); }
    x.beginPath(); x.moveTo(0,-176); x.lineTo(-20,-132); x.lineTo(20,-132); x.closePath(); x.fill();
    x.restore();
    x.font='400 22px "Poppins", sans-serif'; x.textAlign='center'; x.fillText('M A D E   B Y   H A N D', FW/2, FH*.44+222);
  });
  const mMagnet = new THREE.MeshStandardMaterial({color:0xd9d9d9, metalness:1, roughness:.22, envMapIntensity:1.5, fog:false});
  const magGeo = new THREE.CylinderGeometry(.045,.045,.014,28); magGeo.rotateX(Math.PI/2);
  const MAG = [[-.66,.58],[.66,.58],[0,-.66]];
  function half(inner,outer){
    const g=new THREE.Group(); g.add(new THREE.Mesh(heartGeo(),[mHeart,mHeartSide]));
    const fi=new THREE.Mesh(faceGeo(),inner); fi.position.z=HT+.0015; g.add(fi);
    if(outer){ const fo=new THREE.Mesh(faceGeo(),outer); fo.rotation.y=Math.PI; fo.position.z=-HT-.0015; g.add(fo); }
    for(const [x,y] of MAG){ const m=new THREE.Mesh(magGeo,mMagnet); m.position.set(x,y,HT+.004); g.add(m); }
    return g;
  }
  const base = half(mBaseIn,null), lid = half(mLidIn,mOuter);
  heart.add(base,lid);

  /* ───── gallery: mounted pieces in depth ───── */
  const G0 = -27; let GSTEP = 9;
  const gal = new THREE.Group(); scene.add(gal);
  const boards = [];
  const lampMat = new THREE.SpriteMaterial({map:dot,color:0xffb26b,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.3});
  // every piece is a real relief mesh: the photo is wrapped over geometry displaced by its depth map,
  // cut to the piece's outline, with stacked back layers for thickness
  const lite = Math.min(innerWidth,innerHeight)<700;
  const imgTex = (im,srgb) => { const t=new THREE.Texture(im); if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=Math.min(8,maxAniso); t.needsUpdate=true; return t; };
  PIECES.forEach((p,i)=>{
    const img=pImgs[i*3], ar=img.width/img.height, S=1.9;
    const w = ar>=1 ? S : S*ar, h = ar>=1 ? S/ar : S;
    const tC=imgTex(img,true), tD=imgTex(pImgs[i*3+1],false), tN=imgTex(pImgs[i*3+2],false);
    const g = new THREE.Group(), obj = new THREE.Group(), inner = new THREE.Group(); g.add(obj); obj.add(inner); inner.position.z=-p.ds*.4;
    const seg = lite?130:190, sx=Math.round(seg*(ar>=1?1:ar)), sy=Math.round(seg*(ar>=1?1/ar:1));
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w,h,sx,sy), new THREE.MeshStandardMaterial({map:tC, alphaTest:.5, alphaToCoverage:true,
      color:0x9c9c9c, displacementMap:tD, displacementScale:p.ds, normalMap:tN, normalScale:new THREE.Vector2(1.3,1.3), roughness:.6, metalness:0, envMapIntensity:.3,
      emissive:0xffffff, emissiveMap:tC, emissiveIntensity:.44}));
    front.frustumCulled=false; inner.add(front);
    const bgeo=new THREE.PlaneGeometry(w,h), bmat=new THREE.MeshBasicMaterial({map:tC, color:0x2e1b0e, alphaTest:.5, alphaToCoverage:true});
    for(let k=1;k<=9;k++){ const m=new THREE.Mesh(bgeo,bmat); m.position.z=-k*.011; inner.add(m); }
    const lamp=new THREE.Sprite(lampMat); lamp.scale.set(3.2,3.2,1); lamp.position.set(0,.2,-1.3); g.add(lamp);
    gal.add(g);
    boards.push({g,obj,w,h,side:i%2?1:-1,z:0,x0:0,r0:0,pose:null});
  });

  /* workbench + standing planks for depth */
  {
    const len=110, geo=new THREE.BoxGeometry(3.4,.16,len);
    const tb=tPlank.clone(); tb.repeat.set(1,15); tb.rotation=Math.PI/2; tb.needsUpdate=true;
    var benchMat=new THREE.MeshPhysicalMaterial({map:tb,color:0x8d7b6e,roughness:.5,clearcoat:.55,clearcoatRoughness:.28,envMapIntensity:.7,transparent:true});
    const bench=new THREE.Mesh(geo,benchMat);
    bench.position.set(0,-2.3,G0-len/2+5.5); scene.add(bench);
    const rnd=makeNoise(99), pg=new THREE.BoxGeometry(1.5,9,.14), pm=woodMat(tPlank,tPlankB,{roughness:.8,clearcoat:.05,color:0x9a8878});
    for(let i=0;i<34;i++){ const m=new THREE.Mesh(pg,pm), s=i%2?1:-1;
      m.position.set(s*(3.1+rnd(i,1)*2.4), .6+rnd(i,2)*1.2, 2-i*3.2-rnd(i,3)*2);
      m.rotation.set(0, s*(-.5-rnd(i,4)*.5), (rnd(i,5)-.5)*.08); scene.add(m); }
  }

  /* dust */
  {
    const N=700, pos=new Float32Array(N*3), r=makeNoise(3);
    for(let i=0;i<N;i++){ pos[i*3]=(r(i,.5)-.5)*11; pos[i*3+1]=(r(i,7.5)-.5)*7; pos[i*3+2]=10-r(i,13.5)*112; }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    var dust=new THREE.Points(g,new THREE.PointsMaterial({map:dot,size:.05,color:0xffc890,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.55}));
    dust.frustumCulled=false; scene.add(dust);
  }

  /* lights */
  const key = new THREE.PointLight(0xffc48a, 34, 0, 2); scene.add(key);
  const touch = new THREE.PointLight(0xffe2bd, 14, 0, 2); scene.add(touch);
  scene.add(new THREE.HemisphereLight(0x6b5a4a,0x120b07,.32));

  /* ───── layout / poses ───── */
  let W=1,H=1,portrait=false, tanH=1;
  const P_hero={pos:new THREE.Vector3(), look:new THREE.Vector3()};
  let heartD=6, heartDc=4, heartLookY=0, heartSpread=0;
  let M={craftTop:0,craftEnd:0,worksTop:0,worksEnd:0,vh:1};
  const fit=(w,h,fw,fh)=>Math.max(h/(2*tanH*fh), w/(2*tanH*camera.aspect*fw));
  function layout(){
    W=canvas.clientWidth; H=canvas.clientHeight; portrait=W/H<.8;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1, portrait?2:1.75));
    renderer.setSize(W,H,false);
    camera.aspect=W/H; camera.fov=portrait?46:38; camera.updateProjectionMatrix();
    tanH=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    // hero: slab in the upper part, copy below
    const wide=W>=900 && !portrait;
    const dh=fit(SW,SH,portrait?.84:wide?.42:.5,portrait?.34:wide?.6:.42), vH=2*dh*tanH;
    const hx = wide ? -vH*camera.aspect*.22 : 0, hy = wide ? 0 : -vH*(portrait?.15:.2);
    P_hero.pos.set(hx,hy,dh); P_hero.look.set(hx,hy,0);
    // heart
    heartD = portrait ? fit(2.3,4.5,.8,.6) : fit(4.9,2.3,.7,.62);
    heartDc = portrait ? fit(2.3,2.2,.74,.4) : fit(2.3,2.2,.3,.46);
    const hv=2*heartD*tanH; heartLookY = portrait ? -hv*.09 : -hv*.02;
    // boards
    const bd = b => portrait ? fit(b.w+.2,b.h+.2,.84,.42) : fit(b.w+.2,b.h+.2,.4,.66);
    GSTEP = Math.max(...boards.map(bd)) + 2.8;
    boards.forEach((b,i)=>{
      b.z = G0 - i*GSTEP;
      const x = b.side*(portrait?.16:1.35); b.x0=x; b.r0=-b.side*(portrait?.1:.2);
      b.g.position.set(x,0,b.z); b.g.rotation.y = b.r0;
      const d = bd(b), v=2*d*tanH;
      const cy = portrait ? -v*.075 : 0, cx = portrait ? x*.4 : 0;
      b.pose={pos:new THREE.Vector3(cx,cy,b.z+d), look:new THREE.Vector3(portrait?x*.7:x*.12,cy,b.z)};
    });
    const craft=$('#craft'), works=$('#works'); M.vh=innerHeight;
    works.style.height = ((PIECES.length-1)*92+100)+'vh';
    M.craftTop=craft.offsetTop; M.craftEnd=craft.offsetTop+craft.offsetHeight-M.vh;
    M.worksTop=works.offsetTop; M.worksEnd=works.offsetTop+works.offsetHeight-M.vh;
  }
  layout();
  let rT; addEventListener('resize',()=>{ clearTimeout(rT); rT=setTimeout(layout,120); });
  addEventListener('orientationchange',()=>setTimeout(layout,300));

  /* pointer */
  const ptr={x:0,y:0,tx:0,ty:0};
  addEventListener('pointermove',e=>{ ptr.tx=e.clientX/innerWidth*2-1; ptr.ty=-(e.clientY/innerHeight*2-1); },{passive:true});
  addEventListener('deviceorientation',e=>{ if(e.gamma==null) return; ptr.tx=clamp(e.gamma/28,-1,1); ptr.ty=clamp((e.beta-45)/28,-1,1); },{passive:true});

  /* ───── frame ───── */
  const beats=$$('.beat').map(el=>({el,a:+el.dataset.a,b:+el.dataset.b}));
  const scrim=$('#scrim'), chap=$('#chap'), count=$('#count'), cnum=$('#cnum'), ctrack=$('#ctrack'), nav=$('#nav'), intro=$('#intro');
  const pos=new THREE.Vector3(), look=new THREE.Vector3(), tmpA=new THREE.Vector3(), tmpB=new THREE.Vector3();
  const heartLook=new THREE.Vector3();
  const heartPose=(ang,outPos,outLook)=>{ outLook.set(0,heartLookY,HEART_Z); const d=lerp(heartDc,heartD,heartSpread), ly=heartLookY*(.35+.65*heartSpread); outLook.y=ly; outPos.set(Math.sin(ang)*d,ly+.15,HEART_Z+Math.cos(ang)*d); };
  const ORB=.3;
  let sy=scrollY, activeCap=-1, introT=0, introOn=!reduce, started=false, last=performance.now(), tSec=0, roll=0;
  const INTRO_LEN=4.9;

  let introDone=false;
  function endIntro(){
    if(introDone) return; introDone=true; introOn=false; engrave(1); laser.visible=false; sparks.visible=false;
    intro.classList.add('see','out'); setTimeout(()=>intro.classList.add('gone'),700);
    body.classList.remove('lock'); body.classList.add('ready');
  }
  $('#skip').addEventListener('click',endIntro);

  function frame(now){
    requestAnimationFrame(frame);
    const dt=Math.min(.05,(now-last)/1000); last=now; tSec+=dt;
    sy += (scrollY-sy)*Math.min(1,dt*7.5);
    if(Math.abs(scrollY-sy)<.3) sy=scrollY;
    nav.classList.toggle('scrolled', sy>M.vh*.5);
    if(!introOn && sy>M.worksEnd+M.vh*1.15) return;           // covered by solid sections
    ptr.x+=(ptr.tx-ptr.x)*.06; ptr.y+=(ptr.ty-ptr.y)*.06;
    const swayX=Math.sin(tSec*.42)*.5, swayY=Math.cos(tSec*.33)*.5;
    const px=ptr.x+swayX*.35, py=ptr.y+swayY*.35;

    heartSpread=sstep(.1,.62,clamp((sy-M.craftTop)/(M.craftEnd-M.craftTop)));
    const heroP=clamp(sy/M.craftTop), craftP=clamp((sy-M.craftTop)/(M.craftEnd-M.craftTop)),
          transP=clamp((sy-M.craftEnd)/(M.worksTop-M.craftEnd)), worksP=clamp((sy-M.worksTop)/(M.worksEnd-M.worksTop));
    let targetRoll=0, gi=-1, gfr=0;

    /* camera path */
    if(sy<M.craftTop){
      const e=eio(heroP); heartPose(-ORB,tmpA,tmpB);
      pos.lerpVectors(P_hero.pos,tmpA,e); look.lerpVectors(P_hero.look,tmpB,e);
      pos.y -= Math.sin(e*Math.PI)*.9;                         // dip under the slab on the way through
    } else if(sy<M.craftEnd){
      heartPose(lerp(-ORB,ORB,craftP),pos,look);
    } else if(sy<M.worksTop){
      const e=eio(transP); heartPose(ORB,tmpA,tmpB);
      pos.lerpVectors(tmpA,boards[0].pose.pos,e); look.lerpVectors(tmpB,boards[0].pose.look,e);
      targetRoll=Math.sin(e*Math.PI)*-.06;
    } else {
      const f=Math.min(boards.length-1,worksP*(boards.length-1)/.93), i=Math.min(boards.length-2,Math.floor(f)), s=sstep(.26,.8,f-i); gi=i; gfr=f-i;
      pos.lerpVectors(boards[i].pose.pos,boards[i+1].pose.pos,s); look.lerpVectors(boards[i].pose.look,boards[i+1].pose.look,s);
      pos.y += Math.sin(s*Math.PI)*.12; targetRoll=Math.sin(s*Math.PI)*.05*(i%2?1:-1);
    }

    gal.visible = heroP>.4;
    for(let j=0;j<boards.length;j++){ const b=boards[j], L = gi<0?0 : j<gi?1 : j===gi?sstep(.2,.58,gfr) : 0;
      const sc = gi<0 ? (j===0?sstep(.02,.7,transP):0) : j<=gi?1 : j===gi+1?sstep(.12,.6,gfr) : 0; b.g.visible=sc>.002; b.g.scale.setScalar(Math.max(.002,sc));
      b.g.position.x = b.x0 + b.side*L*(portrait?2.3:2.8); b.g.position.z = b.z - L*.5; b.g.rotation.y = b.r0 - b.side*L*1.2;
      b.obj.rotation.y = Math.sin(tSec*.6+j*1.7)*.34 + px*.2; b.obj.rotation.x = Math.sin(tSec*.43+j)*.07 - py*.1; b.obj.position.y = Math.sin(tSec*.8+j*2.1)*.03; }
    benchMat.opacity=sstep(.55,1,craftP+transP);
    /* slab */
    const sOut=heroP*heroP;
    slab.visible=heroP<.98;
    slab.position.set(0, sOut*5.2, 0);
    slab.rotation.set(-py*.12 - sOut*1.1 + Math.sin(tSec*.6)*.015, px*.2, Math.sin(tSec*.45)*.012);

    /* heart */
    const open=sstep(.1,.7,craftP), lift=sstep(0,.3,open), flip=sstep(.18,1,open), spread=sstep(.25,1,open);
    const approach=1-eio(heroP);
    heart.visible = heroP>.05 && transP<.98;
    heart.position.set(0, heartLookY*0 - eio(transP)*6.5 + Math.sin(tSec*.7)*.03, HEART_Z);
    heart.rotation.set(-.1 + py*.08 + transP*1.2, approach*-2.4 + px*.14*(1-open*.5), 0);
    const off = portrait ? 1.1 : 1.2;
    lid.position.set(portrait?0:-off*spread, portrait?off*spread:0, HT + lift*.9*(1-sstep(.6,1,open)) );
    lid.rotation.set(0, Math.PI*(1-flip), portrait?0:.07*spread);
    base.position.set(portrait?0:off*spread, portrait?-off*spread:0, -HT + HT*2*sstep(.6,1,open)*0);
    base.rotation.z = portrait?0:-.07*spread;

    /* intro override */
    if(introOn){
      if(started) introT+=dt;
      const sweep=clamp((introT-.55)/2.35), es=sweep*sweep*(3-2*sweep);
      engrave(es);
      const lx0=-(LW/1024)*SW/2-.09, lx1=(LW/1024)*SW/2+.09, bx=lerp(lx0,lx1,es), by=(6/648)*SH;
      const burning=sweep>0&&sweep<1;
      laser.visible=burning; laser.position.set(bx,by,.17); laser.material.opacity=.75+Math.sin(tSec*40)*.2;
      sparks.visible=introT<3.6;
      for(let i=0;i<SP;i++){ spLife[i]-=dt;
        if(spLife[i]<=0 && burning && Math.random()<.5){ spLife[i]=.35+Math.random()*.5; spPos[i*3]=bx; spPos[i*3+1]=by+(Math.random()-.5)*1.1; spPos[i*3+2]=.17;
          spVel[i*3]=(Math.random()-.75)*1.2; spVel[i*3+1]=Math.random()*1.3; spVel[i*3+2]=.4+Math.random()*1.3; }
        if(spLife[i]>0){ spVel[i*3+1]-=3.2*dt; spPos[i*3]+=spVel[i*3]*dt; spPos[i*3+1]+=spVel[i*3+1]*dt; spPos[i*3+2]+=spVel[i*3+2]*dt; } else spPos[i*3+1]=-99; }
      spGeo.attributes.position.needsUpdate=true;
      const md=portrait?2.1:1.35;
      tmpA.set(bx*.7-.1,by-.4,md); tmpB.set(bx+.06,by-.02,0);
      const pull=eio(clamp((introT-2.75)/2.1));
      pos.lerpVectors(tmpA,P_hero.pos,pull); look.lerpVectors(tmpB,P_hero.look,pull);
      targetRoll=.13*(1-pull);
      slab.rotation.set(0,0,0); slab.position.set(0,0,0);
      if(burning){ touch.position.set(bx,by,.5); touch.intensity=6; touch.color.set(0xff8a3c); }
      if(introT>3.9 && !body.classList.contains('ready')){ body.classList.add('ready'); intro.classList.add('out'); }
      if(introT>INTRO_LEN) endIntro();
    }
    if(!introOn || !(introT>.55 && introT<2.9)){
      touch.color.set(0xffe2bd); touch.intensity=portrait?9:7;
      tmpA.copy(pos).sub(look).normalize();
      touch.position.copy(look).addScaledVector(tmpA,1.9); touch.position.x+=px*1.8; touch.position.y+=py*1.3+.2;
    }
    key.position.copy(look); tmpA.copy(pos).sub(look).normalize(); key.position.addScaledVector(tmpA,3.4); key.position.x+=2.2; key.position.y+=2.6;

    /* camera */
    camera.position.copy(pos);
    if(!introOn){ camera.position.x+=px*.16; camera.position.y+=py*.1; }
    camera.lookAt(look);
    roll+=(targetRoll-roll)*.08; camera.rotateZ(roll);
    dust.position.y=Math.sin(tSec*.12)*.5; dust.rotation.z=Math.sin(tSec*.05)*.02;

    /* DOM sync */
    const inCraft = sy>M.craftTop-M.vh*.35 && sy<M.craftEnd+M.vh*.4;
    chap.style.opacity = inCraft ? .9*sstep(0,.08,craftP+heroP-.95)*(1-transP*2) : 0;
    for(const b of beats){ const o = (heroP<.92?0:1)*sstep(b.a,b.a+.06,craftP)*(1-sstep(b.b-.06,b.b,craftP))*(1-transP*3);
      b.el.style.opacity=o; b.el.style.transform=`translateY(${(1-o)*24}px)`; }
    const inWorks = transP>.75 && sy<M.worksEnd+M.vh*.5;
    const idx = inWorks ? Math.round(Math.min(boards.length-1,worksP*(boards.length-1)/.93)) : -1;
    if(idx!==activeCap){ activeCap=idx; capEls.forEach((c,i)=>c.classList.toggle('on',i===idx));
      if(idx>=0){ cnum.textContent=String(idx+1).padStart(2,'0'); capsEl.classList.toggle('L',boards[idx].side>0); capsEl.classList.toggle('R',boards[idx].side<0); } }
    scrim.style.opacity = sstep(.8,1,heroP);
    count.style.opacity = inWorks?1:0; ctrack.style.transform=`scaleX(${worksP})`;

    renderer.render(scene,camera);
  }
  setBar(1);
  renderer.compile(scene,camera);
  requestAnimationFrame(t=>{ last=t; frame(t); });
  // start: reveal scene, run intro
  setTimeout(()=>{
    intro.classList.add('see'); started=true;
    if(!introOn) endIntro();
  }, 450);
  window.__ns={ skip:endIntro, M, layout, at:t=>{ introT=t; started=false; } };
  return true;
}

/* ───────── DOM-only interactions ───────── */
const io = new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }),{threshold:.15});
$$('.reveal').forEach((el,i)=>{ el.style.transitionDelay=(el.classList.contains('step')?(i%4)*90:0)+'ms'; io.observe(el); });

// in-page links (smooth fly-through, safe inside embedded previews)
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{ const t=document.querySelector(a.getAttribute('href')); if(!t) return; e.preventDefault();
  window.scrollTo({top:t.getBoundingClientRect().top+scrollY+(t.id==='craft'?innerHeight*.3:0), behavior:reduce?'auto':'smooth'}); }));

// tilt cards
$$('.step').forEach(el=>{
  el.addEventListener('pointermove',e=>{ const r=el.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
    el.style.transitionDelay='0ms'; el.style.transform=`rotateX(${(.5-y)*14}deg) rotateY(${(x-.5)*16}deg) translateZ(8px)`; el.style.setProperty('--mx',x*100+'%'); el.style.setProperty('--my',y*100+'%'); });
  el.addEventListener('pointerleave',()=>{ el.style.transform=''; });
});

// ───────── order builder ─────────
const WHATSAPP = '';   // Nader's WhatsApp number in international format, digits only (e.g. 9617XXXXXXX). Empty = customer picks the chat.
const plaque=$('#plaque'), ptxt=$('#ptxt'), pin=$('#pin'), note=$('#note');
const isAr = s => /[\u0600-\u06FF]/.test(s);
const O = { type:'', inspired:'', text:'', tone:'Warm natural', size:'', occasion:'', story:'', due:'', ref:false, name:'', phone:'', delivery:'Delivery', area:'' };
const panes=$$('.pane'), progEls=$$('#prog li'), nextB=$('#next'), backB=$('#back'), sumEl=$('#sum');
let step=0;
const fmtDate = v => { if(!v) return ''; const d=new Date(v+'T12:00:00'); return isNaN(d)?v:d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}); };
const rows = () => [
  ['Piece', O.type + (O.inspired?` (like “${O.inspired}”)`:'')], ['Engraving', O.text?`“${O.text}”`:''], ['Wood tone', O.tone], ['Size', O.size],
  ['Occasion', O.occasion], ['Needed by', fmtDate(O.due)], ['Idea', O.story], ['Reference', O.ref?'Photo or sketch to follow in chat':''],
  ['Name', O.name], ['Phone', O.phone], ['Delivery', O.delivery + (O.area?`, ${O.area}`:'')]
].filter(r=>r[1] && r[1].trim());
const message = () => 'Hello Nader, I’d like to order a piece.\n\n' + rows().map(r=>`• ${r[0]}: ${r[1]}`).join('\n') + '\n\nSent from nadersader website';
function render(){
  const v=O.text||'Your Family'; ptxt.textContent=v; ptxt.classList.toggle('ar',isAr(v)); ptxt.lang=isAr(v)?'ar':'en';
  ptxt.style.fontSize = v.length>14 ? `clamp(${isAr(v)?24:28}px,${isAr(v)?4.6:5.4}vw,${isAr(v)?54:62}px)` : '';
  plaque.dataset.tone = O.tone.split(' ')[0].toLowerCase();
  const r=rows(); sumEl.innerHTML = r.length ? r.map(x=>`<div><dt>${x[0]}</dt><dd></dd></div>`).join('') : '<p class="empty">Your choices will appear here as you go.</p>';
  $$('#sum dd').forEach((dd,i)=>dd.textContent=r[i][1]);
  const txt=encodeURIComponent(message());
  $('#sendwa').href = `https://wa.me/${WHATSAPP}?text=${txt}`;
  nextB.disabled = step===0 && !O.type;
}
function go(n){
  step=Math.max(0,Math.min(panes.length-1,n));
  panes.forEach((p,i)=>p.classList.toggle('on',i===step));
  progEls.forEach((li,i)=>{ li.classList.toggle('on',i===step); li.classList.toggle('done',i<step); });
  backB.style.visibility = step?'visible':'hidden'; nextB.style.display = step===panes.length-1?'none':'';
  render();
}
const pick = (wrap,key,cb) => $(wrap).addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
  $$(wrap+' button').forEach(c=>c.setAttribute('aria-pressed',c===b)); O[key]=b.dataset.v||b.textContent.trim(); render(); cb&&cb(); });
pick('#types','type',()=>{ O.inspired=''; setTimeout(()=>go(1),260); });
pick('#tones','tone'); pick('#sizes','size'); pick('#occ','occasion'); pick('#deliv','delivery');
const bind = (id,key,ev='input') => $(id).addEventListener(ev,e=>{ O[key]= e.target.type==='checkbox' ? e.target.checked : e.target.value.trim(); render(); });
bind('#pin','text'); bind('#story','story'); bind('#due','due','change'); bind('#hasref','ref','change'); bind('#cname','name'); bind('#cphone','phone'); bind('#area','area');
const wizEl=$('#wiz'), settle=()=>{ const t=wizEl.getBoundingClientRect().top; if(t<70) window.scrollBy({top:t-84,behavior:'smooth'}); };
nextB.addEventListener('click',()=>{ go(step+1); settle(); }); backB.addEventListener('click',()=>{ go(step-1); settle(); });
progEls.forEach((li,i)=>li.addEventListener('click',()=>{ if(i<=step || O.type) go(i); }));
const needName = e => { if(O.name) return true; e.preventDefault(); const f=$('#cname'); f.classList.add('miss'); f.focus(); note.textContent='Add your name so Nader knows who is asking.'; return false; };
$('#cname').addEventListener('input',e=>e.target.classList.remove('miss'));
$('#sendwa').addEventListener('click',e=>{ if(needName(e)) note.textContent='WhatsApp is opening with your order written out. Just press send.'; });
$('#sendig').addEventListener('click',e=>{ if(!needName(e)) return;
  try{ navigator.clipboard&&navigator.clipboard.writeText(message()).then(()=>{ note.textContent='Order copied. Paste it into the Instagram chat with Nader.'; }).catch(()=>{}); }catch(err){} });
// "Order one like it" from the gallery pre-fills the piece
document.addEventListener('click',e=>{ const a=e.target.closest('a[data-piece]'); if(!a) return; const p=PIECES[+a.dataset.piece];
  O.type=p.o; O.inspired=p.t; $$('#types button').forEach(c=>c.setAttribute('aria-pressed',(c.dataset.v||c.textContent.trim())===p.o)); go(1); });
go(0);
const stage=$('#stage');
const tiltTo=(x,y)=>{ plaque.style.setProperty('--ry',(x-.5)*34+'deg'); plaque.style.setProperty('--rx',(.5-y)*24+'deg'); plaque.style.setProperty('--gx',x*100+'%'); plaque.style.setProperty('--gy',y*100+'%'); };
stage.addEventListener('pointermove',e=>{ const r=stage.getBoundingClientRect(); tiltTo((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height); });
stage.addEventListener('pointerleave',()=>{ plaque.style.removeProperty('--rx'); plaque.style.removeProperty('--ry'); });
if(matchMedia('(hover:none)').matches){ // gentle auto-tilt on touch devices
  let a=0; const loop=()=>{ const r=stage.getBoundingClientRect(); if(r.bottom>0&&r.top<innerHeight){ a+=.012; tiltTo(.5+Math.sin(a)*.34,.45+Math.cos(a*.8)*.25); } requestAnimationFrame(loop); }; loop();
}
