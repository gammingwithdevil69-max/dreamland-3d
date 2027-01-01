import * as T from '/vendor/three/three.module.js';
const $=id=>document.getElementById(id), NAMES='Hindu & Shivuu';
const track=(event,properties={})=>{try{window.posthog?.capture?.(event,{game:'dreamland',...properties})}catch{}};
let ren;
try {
  ren = new T.WebGLRenderer({antialias:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:false,stencil:false,preserveDrawingBuffer:false});
} catch (firstError) {
  try { ren = new T.WebGLRenderer({antialias:false,powerPreference:'default',failIfMajorPerformanceCaveat:false,stencil:false,preserveDrawingBuffer:false}); }
  catch (secondError) { throw new Error('3D graphics could not start on this browser. Enable hardware acceleration or open the game in Chrome. ' + (secondError?.message || firstError?.message || 'WebGL unavailable')); }
}
ren.setPixelRatio(Math.min(devicePixelRatio||1,1.15));ren.outputColorSpace=T.SRGBColorSpace;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.08;ren.setSize(innerWidth,innerHeight);ren.domElement.style.cssText='position:fixed;inset:0;z-index:0;touch-action:none';document.body.append(ren.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x1b1148);scene.fog=new T.Fog(0x2a1a5e,60,190);
const cam=new T.PerspectiveCamera(55,innerWidth/innerHeight,.1,400);
addEventListener('resize',()=>{ren.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()});
scene.add(new T.HemisphereLight(0xc9b8ff,0x553355,2.2));const sun=new T.DirectionalLight(0xffc4dd,1.4);sun.position.set(20,30,10);scene.add(sun);
// Dreamy twilight sky, lightweight stars, fireflies and drifting petals.
const skyCanvas=document.createElement('canvas');skyCanvas.width=2;skyCanvas.height=256;
const skyCtx=skyCanvas.getContext('2d'),skyGrad=skyCtx.createLinearGradient(0,0,0,256);
skyGrad.addColorStop(0,'#07041c');skyGrad.addColorStop(.34,'#24144f');skyGrad.addColorStop(.68,'#63366f');skyGrad.addColorStop(1,'#d06a91');
skyCtx.fillStyle=skyGrad;skyCtx.fillRect(0,0,2,256);
const skyTexture=new T.CanvasTexture(skyCanvas);skyTexture.colorSpace=T.SRGBColorSpace;scene.background=skyTexture;scene.fog.color.set(0x5b2f78);
const starPositions=[];for(let i=0;i<260;i++){const a=Math.random()*Math.PI*2,r=65+Math.random()*100;starPositions.push(Math.cos(a)*r,22+Math.random()*65,Math.sin(a)*r-25)}
const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.Float32BufferAttribute(starPositions,3));
const stars=new T.Points(starGeo,new T.PointsMaterial({color:0xffe8f5,size:.48,transparent:true,opacity:.8,depthWrite:false}));
scene.add(stars);
const fireflies=[];for(let i=0;i<16;i++){const f=new T.Mesh(new T.SphereGeometry(.055,6,5),new T.MeshBasicMaterial({color:i%3===0?0xffb7dc:0x9fffe0,transparent:true,opacity:.85}));f.userData={phase:Math.random()*6.28,baseY:1+Math.random()*4,baseX:(Math.random()-.5)*42,baseZ:(Math.random()-.5)*42};scene.add(f);fireflies.push(f)}
const petals=[];for(let i=0;i<6;i++){const p=new T.Mesh(new T.PlaneGeometry(.16,.28),new T.MeshBasicMaterial({color:i%2?0xffa9d1:0xffd7e7,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));p.position.set((Math.random()-.5)*38,3+Math.random()*9,(Math.random()-.5)*38);p.userData={phase:Math.random()*6.28,fall:Math.random()*.7+.35};scene.add(p);petals.push(p)}
const waveRings=[];for(let i=0;i<3;i++){const ring=new T.Mesh(new T.TorusGeometry(33.5+i*1.8,.035,5,96),new T.MeshBasicMaterial({color:0x70dfff,transparent:true,opacity:.22-i*.045}));ring.rotation.x=Math.PI/2;ring.position.y=-.68;scene.add(ring);waveRings.push(ring)}
// Procedural surface textures: generated locally, so no external asset uploads are needed.
function makeSurfaceTexture(base, colors, count, elongated=false) {
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d'); ctx.fillStyle=base; ctx.fillRect(0,0,256,256);
    for(let i=0;i<count;i++){
        ctx.save(); ctx.translate(Math.random()*256,Math.random()*256);
        ctx.rotate(Math.random()*Math.PI);
        ctx.fillStyle=colors[i%colors.length];
        if(elongated) ctx.fillRect(-1,-(8+Math.random()*25),1+Math.random()*2,12+Math.random()*30);
        else { ctx.beginPath(); ctx.ellipse(0,0,1+Math.random()*4,1+Math.random()*3,0,0,Math.PI*2); ctx.fill(); }
        ctx.restore();
    }
    const tex=new T.CanvasTexture(canvas); tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.anisotropy=Math.min(4,ren.capabilities.getMaxAnisotropy());
    return tex;
}
const surfaceTextures = {
    wood: makeSurfaceTexture('#795039',['#a9774f','#5b3928','#c08a5b','#422b22'],520,true),
    bark: makeSurfaceTexture('#54382b',['#8b6044','#2e211c','#b17a52','#3b2921'],700,true),
    leaf: makeSurfaceTexture('#286b4c',['#4a9a61','#174d3b','#72ad65','#2f8054'],1000),
    sand: makeSurfaceTexture('#b98a78',['#d6ad91','#956b61','#e5c1a2','#a8796c'],900),
    stone: makeSurfaceTexture('#55465f',['#85718b','#3d3549','#a08aa0','#6d5a72'],850)
};
const texturedColors = new Map([
    [0x8a5a3c,'wood'],[0x6b3f27,'wood'],[0x4a2c20,'wood'],[0x7a4f35,'bark'],
    [0x8a4a3c,'wood'],[0x70452f,'wood'],[0xa87550,'wood'],[0x2f8a62,'leaf'],
    [0x2d6f60,'leaf'],[0xd9a7a0,'sand'],[0xb98a78,'sand'],[0x3a1c2c,'stone']
]);
const mats=new Map(),M=c=>{if(!mats.has(c)){const tex=surfaceTextures[texturedColors.get(c)];mats.set(c,new T.MeshStandardMaterial({color:0xffffff,roughness:texturedColors.has(c)?.96:.82,map:tex||null,bumpMap:null,metalness:0}));if(!tex)mats.get(c).color.setHex(c)}return mats.get(c)},G=c=>new T.MeshBasicMaterial({color:c});
function add(geo,mat,x,y,z,p=scene){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);p.add(o);return o}
const box=(x,y,z,w,h,d,c,p)=>add(new T.BoxGeometry(w,h,d),M(c),x,y,z,p),ball=(x,y,z,r,mat,p)=>add(new T.SphereGeometry(r,16,12),mat,x,y,z,p),rod=(x,y,z,r,h,c,p)=>add(new T.CylinderGeometry(r,r,h,10),M(c),x,y,z,p);
function label(txt,w,x,y,z,color='#fff'){const c=document.createElement('canvas');c.width=512;c.height=128;const q=c.getContext('2d');q.font='italic bold 56px Georgia';q.textAlign='center';q.shadowColor='#ff4fa3';q.shadowBlur=18;q.fillStyle=color;q.fillText(txt,256,82,500);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return add(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide}),x,y,z)}
// Ocean and the single isolated island
const solidCircles=[];
const sea=add(new T.CircleGeometry(220,64),new T.MeshStandardMaterial({color:0x164b83,metalness:.35,roughness:.28}),0,-1.25,0);sea.rotation.x=-Math.PI/2;
// Keep the island sidewall untextured and use a clean, repeatable sand-only top material.
// The old shared bump-mapped material stretched its UVs across the cylinder and caused visible seams.
const islandSideMaterial=new T.MeshStandardMaterial({color:0xc18b82,roughness:.98});
const island=add(new T.CylinderGeometry(31,33,1.2,96),islandSideMaterial,0,-.6,0);
add(new T.TorusGeometry(31.5,.35,8,100),G(0x6ff3ff),0,-.6,0).rotation.x=Math.PI/2;
const islandSandMaterial=new T.MeshStandardMaterial({color:0xffffff,map:surfaceTextures.sand,roughness:1,metalness:0});
islandSandMaterial.map.repeat.set(2.4,2.4);
const sand=add(new T.CircleGeometry(30.8,96),islandSandMaterial,0,.035,0);sand.rotation.x=-Math.PI/2;
// Separate rectangular promenade slabs: disconnected contours in one ShapeGeometry
// were triangulated as holes, creating the giant purple triangles seen on mobile.
const pathTexture=makeSurfaceTexture('#927c91',['#b49eaa','#817080','#c5a8b5'],360);
function pathSlab(width,length,x,z,repeatX,repeatY){
  const tex=pathTexture.clone();tex.needsUpdate=true;tex.repeat.set(repeatX,repeatY);
  const mat=new T.MeshStandardMaterial({map:tex,color:0xffffff,roughness:1,metalness:0});
  const slab=add(new T.PlaneGeometry(width,length),mat,x,.085,z);slab.rotation.x=-Math.PI/2;slab.renderOrder=1;return slab;
}
pathSlab(3.3,56,0,0,1.5,16);
// Branches to the swing, love house, dance floor and gallery.
pathSlab(13.5,2.8,-8.4,-6,4.5,1);
pathSlab(2.8,16,-14,3.5,1,5.5);
pathSlab(13.5,2.8,8.4,-8,4.5,1);
pathSlab(2.8,20,15,1,1,7);
// A clear wooden approach bridge and spawn deck, no buildings or trees in the ocean
for(let z=30;z<46;z+=.8)box(0,-.02,z,4.4,.2,.7,0x8a5a3c);
box(0,.1,43.2,8,.35,7,0x70452f);box(0,.3,43.2,7.7,.12,6.7,0xa87550);
ball(-40,45,-120,7,G(0xfff6e0));
for(const x of [-3,3]){rod(x,2.6,29,.22,5.2,0x6b3f27);solidCircles.push({x,z:29,r:.55})}
box(0,5,29,7,1.3,.25,0x3a1c2c);label(NAMES,6.4,0,5,29.2,'#ffe3a8');
for(let i=0;i<160;i++){const a=i/160*Math.PI*2;ball(Math.cos(a)*28,3.6-Math.abs(Math.sin(a*10)),Math.sin(a)*28,.09,G(0xffd58a));if(i%16===0)rod(Math.cos(a)*28,1.8,Math.sin(a)*28,.1,3.6,0x4a2c20)}
// Palm trees and bushes stay entirely on the island; trunks are registered for player collision.
for(let i=0;i<14;i++){const a=i/14*Math.PI*2+.22,x=Math.cos(a)*25,z=Math.sin(a)*25;if(Math.abs(x)<7&&z>0)continue;rod(x,2.5,z,.25,5,0x7a4f35);solidCircles.push({x,z,r:.62});for(let k=0;k<7;k++){const leaf=ball(x+Math.cos(k*.9)*1.4,5,z+Math.sin(k*.9)*1.4,1,M(0x2f8a62));leaf.scale.set(1.7,.16,.5);leaf.rotation.set(0,-k*.9,-.25)}ball(x*1.1,.3,z*1.1,1,M(0x2d6f60)).scale.y=.6}
// Warm low-profile promenade lanterns sit beside the walkway, not in the player's path.
for(let z=24;z>-8;z-=8)for(const x of [-4.2,4.2]){
  const base=add(new T.CylinderGeometry(.22,.28,.16,12),M(0x49314f),x,.16,z);
  const post=add(new T.CylinderGeometry(.075,.09,.48,10),M(0x49314f),x,.46,z);
  const glow=add(new T.SphereGeometry(.19,12,10),new T.MeshStandardMaterial({color:0xffd98a,emissive:0xffb84a,emissiveIntensity:1.2,roughness:.35}),x,.79,z);
  glow.scale.y=1.12;
}
for(let i=0;i<48;i++){const t=i/48*Math.PI*2;ball(16*Math.sin(t)**3*.3,.15,10-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*.3,.17,G(0xff8fcb))} 
label('OUR PROMISES ♡',7,0,6.2,10,'#ffe5f5');
// Static swing frame plus a separate top-hinged pivot, so only the seat swings.
const swingFrame=new T.Group();swingFrame.position.set(-14,0,6);scene.add(swingFrame);
for(const x of [-2,2])rod(x,1.38,0,.18,2.76,0x8a4a3c,swingFrame);
box(0,2.76,0,5,.25,.3,0x8a4a3c,swingFrame);
const swing=new T.Group();swing.position.set(-14,2.76,6);scene.add(swing);
const swingSeat=new T.Group();swingSeat.position.y=-1.42;swing.add(swingSeat);
// Compact two-person bench with a clear seat surface and a backrest behind the riders.
box(0,0,0,2.9,.18,.92,0x9a477d,swingSeat);
box(0,.52,.43,2.9,.92,.16,0xff8fbd,swingSeat);
box(0,.12,-.02,2.55,.12,.72,0xffc1dc,swingSeat);
for(const x of [-1.35,1.35]){box(x,.28,0,.14,.48,.88,0xd7a76e,swingSeat);ball(x,.54,0,.1,G(0xffe1a8),swingSeat)}
const swingRopes=[];for(const x of [-1.08,1.08]){const r=rod(x,-.71,0,.045,1.42,0xffd58a,swing);swingRopes.push(r);ball(x,-1.42,0,.075,G(0xffe1a8),swing)}
// Romantic open-air letter pavilion with a raised deck, carved posts, canopy and a glowing letter.
add(new T.BoxGeometry(6.8,.28,5.8),M(0x55304f),-14,.16,-19);
add(new T.BoxGeometry(6.35,.12,5.35),M(0xc58da9),-14,.36,-19);
for(const x of [-2.65,2.65])for(const z of [-2.15,2.15]){
 rod(-14+x,1.95,-19+z,.16,3.15,0x70402f);
 add(new T.TorusGeometry(.2,.045,8,20),G(0xffd58a),-14+x,3.25,-19+z);
}
box(-14,3.58,-19,6.9,.28,5.9,0x56304f);
box(-14,3.76,-19,6.45,.12,5.45,0xffc2dc);
add(new T.TorusGeometry(1.15,.08,10,48),G(0xff8fc8),-14,2.55,-19);
box(-14,1.15,-18.05,1.8,.18,.9,0x9c5c80);
add(new T.PlaneGeometry(1.12,1.3),new T.MeshBasicMaterial({color:0xffe8f4,side:T.DoubleSide}),-14,2.05,-18.05);
const letterHeart=add(new T.OctahedronGeometry(.38,1),new T.MeshStandardMaterial({color:0xff83c4,emissive:0xff3c9e,emissiveIntensity:.9}),-14,2.85,-18.05);letterHeart.rotation.z=Math.PI/4;
label('A Letter For You ♡',5.6,-14,4.25,-19);
for(let i=0;i<10;i++){const a=i*Math.PI/5;ball(-14+Math.cos(a)*3.15,.48,-19+Math.sin(a)*2.65,.075,G(0xff8fc8))}
// A dedicated path leads from the main promenade to the quiet letter pavilion.
pathSlab(2.8,13,-14,-11.5,1,4.5);
// Enclosed gallery pavilion: photos are displayed INSIDE, on the back wall.
box(15,.02,-8.55,12,.18,8.5,0x4a3458);
box(9.05,2.35,-8.55,.32,4.5,8.5,0x6b3a55);
box(20.95,2.35,-8.55,.32,4.5,8.5,0x6b3a55);
box(15,2.35,-12.72,12,4.5,.32,0x6b3a55);
box(15,4.72,-8.55,12.2,.3,8.7,0x3a1c3c);
// Front portal: a clear walk-in entrance to the enclosed photo room.
for(const x of [10.15,19.85]){rod(x,2.05,-4.35,.17,4.1,0x9a6685);add(new T.TorusGeometry(.2,.045,8,20),G(0xffd58a),x,4.15,-4.35)}
box(15,4.12,-4.35,9.9,.22,.28,0x9a6685);
box(15,2.35,-12.52,11.1,4.18,.08,0x3b1a36);
label('Our Gallery ♡',6,15,4.35,-12.38);
const memoryCards=[],galleryCanvases=[],galleryTextures=[];
for(let i=0;i<12;i++){
 const col=i%4,row=Math.floor(i/4),x=11.5+col*2.35,y=1.15+row*1.22;
 box(x,y,-12.29,1.34,1.34,.09,0xffd58a);
 const cv=document.createElement('canvas');cv.width=384;cv.height=384;
 const q=cv.getContext('2d');q.fillStyle='#251238';q.fillRect(0,0,384,384);
 q.fillStyle='#ffe5f4';q.textAlign='center';q.font='bold 34px Georgia';q.fillText('♡ '+(i+1),192,204);
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
 add(new T.PlaneGeometry(1.24,1.24),new T.MeshBasicMaterial({map:tex}),x,y,-12.22);
 galleryCanvases.push(cv);galleryTextures.push(tex);memoryCards.push('');
}
const galleryAtlas=new Image();galleryAtlas.crossOrigin='anonymous';galleryAtlas.onload=()=>{
 const cellW=galleryAtlas.naturalWidth/3,cellH=galleryAtlas.naturalHeight/4;
 if(!cellW||!cellH)return say('Gallery photo sheet could not be read.');
 for(let i=0;i<12;i++){
  const cv=galleryCanvases[i],q=cv.getContext('2d'),sx=(i%3)*cellW,sy=Math.floor(i/3)*cellH;
  q.clearRect(0,0,384,384);q.fillStyle='#251238';q.fillRect(0,0,384,384);
  q.drawImage(galleryAtlas,sx,sy,cellW,cellH,0,0,384,384);
  galleryTextures[i].needsUpdate=true;memoryCards[i]=cv.toDataURL('image/jpeg',.94);
 }
};galleryAtlas.onerror=()=>say('Gallery photos failed to load. Check the photo sheet file.');
galleryAtlas.src='/gallery/newyear-atlas.webp';
const promisesPanel=document.createElement('div');promisesPanel.style.cssText='display:none;position:fixed;inset:0;z-index:21;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;background:#080417df;backdrop-filter:blur(9px)';
promisesPanel.innerHTML='<article style="width:min(460px,100%);max-height:86vh;overflow:auto;padding:26px 22px;border:1px solid #ffc5e4;border-radius:24px;background:linear-gradient(145deg,#2a1242,#552052 58%,#301447);color:#fff4fb;box-shadow:0 0 42px #ff68b866;font-family:Georgia,serif"><div style="text-align:center;font-size:32px">💞</div><h2 style="text-align:center;margin:8px 0;color:#ffb5d9">Our Promises</h2><p style="text-align:center;color:#ead5ef">Hindu & Shivuu · A little promise for every tomorrow</p><ol style="padding-left:24px;line-height:1.75"><li>We promise to listen, understand, and always make time for each other.</li><li>We promise to celebrate tiny wins and turn ordinary days into memories.</li><li>We promise to be each other’s safe place, even on difficult days.</li><li>We promise to laugh together, forgive gently, and keep choosing us.</li><li>We promise to keep exploring, dreaming, and growing side by side.</li><li>We promise that every new year will bring a new chapter for us. ❤️</li></ol><p style="text-align:center;color:#ffb5d9;font-style:italic">Today, tomorrow, and all the little days between. ♡</p><div style="text-align:center"><button id="close-promises" type="button">We promise 💗</button></div></article>';
document.body.append(promisesPanel);promisesPanel.addEventListener('click',e=>{if(e.target===promisesPanel||e.target.id==='close-promises')promisesPanel.style.display='none'});
const letterPanel=document.createElement('div');letterPanel.style.cssText='display:none;position:fixed;inset:0;z-index:20;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;background:#080417dc;backdrop-filter:blur(8px)';letterPanel.innerHTML='<article style="position:relative;width:min(440px,100%);max-height:85vh;overflow:auto;box-sizing:border-box;padding:30px 25px;border:1px solid #f6c9df;border-radius:20px;background:linear-gradient(145deg,#fff0dc,#f8d9e7 58%,#e9d8f7);color:#4b2540;box-shadow:0 0 45px #ff7ab877;font-family:Georgia,serif"><div style="text-align:center;font-size:30px">💌</div><h2 style="text-align:center;margin:8px 0 18px;color:#9b3769">To my Shivuu</h2><p style="font-size:16px;line-height:1.75">My dearest Shivuu,<br><br>In this little world surrounded by the ocean, you are still my favourite place. Every path feels special when I imagine walking beside you, every star shines brighter when I think of you, and even the quiet moments become beautiful with you.<br><br>I may not have perfect words for everything, but I want you to know this: I choose you in the little moments, in the silly laughs, in the difficult days, and in every new beginning. Thank you for being my happiness and my favourite person.<br><br>Here is to more memories, more adventures, and a thousand reasons to smile together.<br><br><b>Always yours,</b><br><span style="color:#a33b70;font-weight:bold">Hindu ❤️</span></p><div style="text-align:center"><button id="close-love-letter" type="button" style="padding:11px 25px;border-radius:25px;border:0;background:linear-gradient(90deg,#e65b9c,#a875ff);color:white;font-weight:bold">Keep this letter 💗</button></div></article>';document.body.append(letterPanel);letterPanel.addEventListener('click',e=>{if(e.target===letterPanel||e.target.id==='close-love-letter')letterPanel.style.display='none'});const album=document.createElement('div');album.style.cssText='position:fixed;inset:0;z-index:8;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#0b0620f2';const photo=document.createElement('img');photo.style.cssText='max-width:92vw;max-height:76vh;border-radius:16px;box-shadow:0 0 40px #ff7eb677';let page=0;const show=i=>{page=(i+12)%12;photo.src=memoryCards[page]};const bar=document.createElement('div');bar.style.cssText='display:flex;gap:12px';for(const [txt,fn] of [['◀',()=>show(page-1)],['Close ✕',()=>album.style.display='none'],['▶',()=>show(page+1)]]){const b=document.createElement('button');b.textContent=txt;b.onclick=fn;bar.append(b)}album.append(photo,bar);document.body.append(album);
// Dance floor
const tiles=[];for(let i=0;i<36;i++)tiles.push(add(new T.BoxGeometry(1.5,.12,1.5),new T.MeshBasicMaterial(),10.5+i%6*1.55,.06,4+Math.floor(i/6)*1.55));add(new T.TorusGeometry(5,.15,8,48,Math.PI),G(0xb18cff),14.4,0,3);label('Dance With Me ♡',7,14.4,6,3);
add(new T.TorusGeometry(4.5,.18,8,48,Math.PI),G(0xffd58a),0,0,-20);label('2027',9,0,2.6,-20);
// Premium Ferris wheel: illuminated double rim, radial spokes, braced A-frame and detailed hanging gondolas.
const wheelBase=new T.Group();wheelBase.position.set(0,.16,-27);scene.add(wheelBase);
const wheelDeck=add(new T.CylinderGeometry(5.6,5.9,.32,48),M(0x44304f),0,0,0,wheelBase);wheelDeck.position.z=.15;
add(new T.TorusGeometry(5.45,.09,8,64),G(0xffc9e7),0,.18,.15,wheelBase);
const supportGold=M(0xd7a76e),supportPearl=M(0xf0d9e9),supportDark=M(0x49314f);
function wheelBeam(a,b,r,material,parent){
 const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av);
 const mesh=add(new T.CylinderGeometry(r*.78,r,delta.length(),10),material,0,0,0,parent);
 mesh.position.copy(av.add(bv).multiplyScalar(.5));
 mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
 return mesh;
}
for(const z of [-1.55,1.55]){
 wheelBeam([-4.75,.3,z],[0,10.1,z],.34,supportPearl,wheelBase);
 wheelBeam([4.75,.3,z],[0,10.1,z],.34,supportPearl,wheelBase);
 wheelBeam([-3.1,3.65,z],[3.1,3.65,z],.16,supportGold,wheelBase);
 wheelBeam([-4.3,.65,z],[4.3,.65,z],.19,supportDark,wheelBase);
}
for(const x of [-4.75,4.75]){
 const foot=add(new T.CylinderGeometry(.72,.82,.22,16),supportGold,x,.24,0,wheelBase);
 foot.position.z=0;
 add(new T.TorusGeometry(.48,.055,6,20),G(0xffdca0),x,.39,0,wheelBase);
}
const axle=add(new T.CylinderGeometry(.72,.72,4.1,24),supportGold,0,10.1,0,wheelBase);axle.rotation.x=Math.PI/2;
const wheel=new T.Group();wheel.position.set(0,10.1,-27);scene.add(wheel);
const rimMat=G(0xd7b4ff),innerMat=G(0xffd6a8),lightMat=G(0xffc8e7);
add(new T.TorusGeometry(7.5,.23,10,96),rimMat,0,0,0,wheel);
add(new T.TorusGeometry(7.16,.075,8,96),innerMat,0,0,0,wheel);
add(new T.TorusGeometry(2.35,.14,8,64),innerMat,0,0,0,wheel);
const pods=[];
for(let i=0;i<10;i++){
 const a=i*Math.PI/5;
 wheelBeam([0,0,0],[Math.cos(a)*7.22,Math.sin(a)*7.22,0],.105,supportPearl,wheel);
 const pod=new T.Group();pod.position.set(Math.cos(a)*7.5,Math.sin(a)*7.5,0);wheel.add(pod);
 // A softly glowing, open-front gondola with a padded bench, side rails and canopy.
 box(0,-1.22,0,1.92,.2,1.42,0x6d345f,pod);
 box(0,-.42,-.61,1.92,1.42,.16,0x9b4f83,pod);
 box(-.88,-.78,0,.16,.92,1.25,0xff8fbd,pod);box(.88,-.78,0,.16,.92,1.25,0xff8fbd,pod);
 box(0,-.12,0,2.08,.18,1.55,0xffd1e6,pod);
 box(0,-.92,.03,1.42,.18,.72,0xffb2d1,pod);
 add(new T.TorusGeometry(.72,.045,6,24),G(0xffe4a8),0,-.48,.08,pod).scale.set(1,.55,1);
 for(const x of [-.72,.72])ball(x,-.28,.68,.075,G(0xffe5aa),pod);
 const lamp=ball(0,-.17,-.67,.11,G(0xffd8a0),pod);lamp.scale.set(1,1,.45);
 pods.push(pod);
}
const hub=add(new T.CylinderGeometry(.82,.82,.72,32),supportGold,0,0,0,wheel);hub.rotation.x=Math.PI/2;
add(new T.SphereGeometry(.55,20,16),G(0xffe2b1),0,0,.42,wheel);
for(let i=0;i<24;i++){
 const a=i*Math.PI/12;
 const bulb=ball(Math.cos(a)*7.5,Math.sin(a)*7.5,.19,.105,lightMat,wheel);
 bulb.userData.phase=i*.7;
}
const wheelSign=label('LOVE GOES ROUND ♡',6.2,0,19.1,-27.15,'#ffe7f4');wheelSign.rotation.x=0;
const wheelEntry=add(new T.BoxGeometry(4.4,.3,3.1),supportDark,0,.32,-19.2);wheelEntry.rotation.y=0;
box(0,.52,-20.55,4.2,.12,.28,0xffd58a); 
// Fixed obstacle bounds for the love house, gallery and Ferris-wheel supports.
function blockedAt(x,z){if(solidCircles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.38))return true;if(Math.abs(x+14)<3.35&&Math.abs(z+11)<2.9)return true;if((Math.abs(x-9.05)<.42||Math.abs(x-20.95)<.42)&&z>-12.8&&z<-4.3)return true;if(x>9.1&&x<20.9&&z>-12.9&&z<-12.45)return true;for(const sx of [-4.75,4.75])if(Math.hypot(x-sx,z+27)<.7)return true;return false}
// Avatars
function person(look,name){
 // Normalize once so local and remote avatars always use the same gender model.
 const gender=look==='girl'?'girl':'boy',girl=gender==='girl',g=new T.Group(),skin=0xf2c29b;
 const shirt=girl?0xe85e9e:0x4168b9,pants=girl?0x57335f:0x27334f,hair=girl?0x241522:0x34221b;
 const legs=[-.18,.18].map(x=>{const p=new T.Group();p.position.set(x,.66,0);g.add(p);rod(0,-.27,0,.125,.54,girl?0xf0b4c9:pants,p);ball(0,-.55,.1,.15,M(0x211c2c),p);return p});
 // Distinct silhouettes: broad-shouldered male outfit; fitted female bodice and flared dress.
 const torso=add(new T.CapsuleGeometry(girl?.275:.35,.48,8,12),M(shirt),0,1.2,0,g);
 if(girl){const dress=add(new T.CylinderGeometry(.25,.57,.72,24),M(0xf36ba9),0,.78,0,g);dress.position.y=.78;add(new T.TorusGeometry(.27,.045,8,24),G(0xffd58a),0,1.02,0,g)}
 else {box(-.22,1.18,.28,.12,.46,.055,0x9bc7ff,g);box(.22,1.18,.28,.12,.46,.055,0x9bc7ff,g);box(0,1.43,.29,.22,.12,.06,0xffd58a,g)}
 const arms=[];for(const side of [-1,1]){const arm=add(new T.CapsuleGeometry(girl?.09:.12,.43,6,10),M(shirt),side*(girl?.37:.46),1.18,.015,g);arm.rotation.z=side*.2;arm.userData.restZ=side*.2;arms.push(arm);ball(side*.48,.89,.06,.12,M(skin),g)}
 ball(0,1.88,0,.45,M(skin),g);
 // Female model has long flowing hair behind shoulders and two side locks; male has short swept hair.
 add(new T.SphereGeometry(.465,24,16,0,Math.PI*2,0,Math.PI*.58),M(hair),0,1.98,-.035,g);
 if(girl){
   const back=add(new T.CapsuleGeometry(.29,.72,6,10),M(hair),0,1.42,-.29,g);back.rotation.x=.08;
   for(const side of [-1,1]){const lock=add(new T.CapsuleGeometry(.105,.48,6,8),M(hair),side*.37,1.63,.005,g);lock.rotation.z=side*-.12;ball(side*.38,1.45,-.08,.12,M(hair),g)}
   // Hair bow and small earrings make the female avatar easy to distinguish at a glance.
   ball(-.29,2.16,.16,.11,G(0xff8fc8),g);ball(-.19,2.2,.16,.075,G(0xffd58a),g);
   for(const side of [-1,1])ball(side*.43,1.73,.02,.045,G(0xffd58a),g);
 }else{
   for(let i=0;i<6;i++){const tuft=add(new T.ConeGeometry(.13,.28,8),M(hair),-.3+i*.12,2.2,.08,g);tuft.rotation.z=(i-2.5)*-.18}
 }
 for(const side of [-1,1]){ball(side*.16,1.91,.397,.085,M(0xfff5ec),g);ball(side*.16,1.91,.468,.043,M(0x29243a),g);ball(side*.27,1.7,.37,.055,M(0xff91ad),g)}
 const smile=add(new T.TorusGeometry(.105,.018,6,16,Math.PI),M(0x8e3e55),0,1.72,.405,g);smile.rotation.z=Math.PI;
 const tag=label(name,2.2,0,2.75,0);g.add(tag);
 g.userData={legs,arms,torso,tag,look:gender,target:new T.Vector3(),rot:0,pose:''};scene.add(g);return g
}

let treasureBonusAwarded=false;const treasureItems=[];
for(const [x,z] of [[-10,18],[12,16],[-21,-2],[20,-4],[0,-23]]){
 const crystal=add(new T.OctahedronGeometry(.48,0),new T.MeshStandardMaterial({color:0xffd58a,emissive:0xff8acb,emissiveIntensity:.8,metalness:.55,roughness:.22}),x,.9,z);
 const halo=add(new T.TorusGeometry(.65,.035,6,24),G(0xffb5dc),x,.9,z);halo.rotation.x=Math.PI/2;
 treasureItems.push({crystal,halo,x,z,collected:false,phase:Math.random()*6.28});
}
const spots=[[0,10,'Read our promises 💞','promise'],[-14,7,'Swing together','swing'],[-14,-15,'Open the love letter 💌','letter'],[15,-6,'Look at our memories 📸','memory'],[14,8,'Dance with me 💃','dance'],[0,-24,'Ride the Ferris wheel 🎡','wheel'],[0,-18,'Light up our 2027 🎆','fire']];
const words={promise:'Our promises, from Hindu to Shivuu 💞',letter:'My favourite person, thank you for every moment. Happy New Year 💌',memory:'Every picture with you is my favourite 📸',dance:'The dance floor is all yours 💃',swing:'Swing with me 🌙',wheel:'Top of the world with you 🎡'};
let me=null,socket=null,myName='',look='boy',near=null,yaw=0,pitch=.18,msgTimer=null;const others=new Map(),sparks=[];
function say(t){const el=$('msg');if(!el)return;el.textContent=t;el.classList.remove('hidden','hide');clearTimeout(msgTimer);msgTimer=setTimeout(()=>el.classList.add('hidden'),5000)}
function firework(x,y,z,color,count=150){const pos=[],vel=[];for(let i=0;i<count;i++){pos.push(x,y,z);const v=new T.Vector3().randomDirection().multiplyScalar(5+Math.random()*6.5);v.y+=1.6;vel.push(v)}const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));const o=new T.Points(geo,new T.PointsMaterial({color,size:.3,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending,fog:false}));scene.add(o);sparks.push({o,vel,age:0})}
const formedFireworks=[];
function textFirework(message,x,y,z,color){const cv=document.createElement('canvas');cv.width=1024;cv.height=220;const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.font='900 118px Georgia';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(message,512,112,990);const pixels=cx.getImageData(0,0,1024,220).data,targets=[];for(let py=8;py<212;py+=3)for(let px=8;px<1016;px+=3){if(pixels[(py*1024+px)*4+3]>100)targets.push(new T.Vector3(x+(px-512)*.018,y+(110-py)*.018,z))}const chosen=targets.filter((_,i)=>i%2===0);const start=[],vel=[];for(const target of chosen){start.push(x+(Math.random()-.5)*23,y+(Math.random()-.5)*13,z+(Math.random()-.5)*3);vel.push(target)}const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(start,3));const points=new T.Points(geo,new T.PointsMaterial({color,size:.12,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending}));scene.add(points);formedFireworks.push({points,targets:vel,startX:start.filter((_,i)=>i%3===0),startY:start.filter((_,i)=>i%3===1),startZ:start.filter((_,i)=>i%3===2),age:0});}
const floatingHearts=[];
const heartTexture=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const q=c.getContext('2d');q.font='112px serif';q.textAlign='center';q.textBaseline='middle';q.fillStyle='#ffffff';q.shadowColor='#ff5fae';q.shadowBlur=24;q.fillText('♥',64,66);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();
function floatHearts(x,y,z){for(let i=0;i<22;i++){const material=new T.SpriteMaterial({map:heartTexture,color:[0xff75b8,0xffb4d7,0xffd58a,0xffffff][i%4],transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending});const h=new T.Sprite(material);const a=i/22*Math.PI*2,r=.35+Math.random()*1.15;h.position.set(x+Math.cos(a)*r,y+Math.random()*.45,z+Math.sin(a)*r);h.scale.setScalar(.55+Math.random()*.25);scene.add(h);floatingHearts.push({o:h,age:0,phase:a,speed:.75+Math.random()*.65})}firework(x,y+.6,z,0xff83c4,75)}
let fireworksShowUntil=0;
function celebrate(){
  if(fireworksShowUntil>performance.now())return;
  fireworksShowUntil=performance.now()+10500;
  $('big').classList.remove('hidden');
  say('Look up! Our fireworks show is starting 🎆');
  const palette=[0xff80c8,0x9c8aff,0xffd58a,0x7fffd4];
  // Stage the fireworks on the far eastern ocean, completely clear of the Ferris wheel.
  for(let i=0;i<28;i++)setTimeout(()=>firework(72+Math.random()*18,34+Math.random()*15,-27+(Math.random()-.5)*10,palette[i%4],145),i*230);
  setTimeout(()=>textFirework('HAPPY NEW YEAR',80,44,-27,0xffd58a),1200);
  setTimeout(()=>textFirework('SHIVUU',80,36,-27,0xff72c8),2600);
  setTimeout(()=>textFirework('2027',80,28,-27,0xff8fcf),4100);
  setTimeout(()=>{for(let i=0;i<16;i++)firework(70+Math.random()*20,34+Math.random()*14,-27+(Math.random()-.5)*10,palette[i%4],190)},5600);
  setTimeout(()=>$('big').classList.add('hidden'),10000);
}
$('go').onclick=()=>{if(socket?.connected)return;$('go').disabled=true;$('go').textContent='Connecting…';myName=$('name').value.trim()||'Player';look=$('look').value==='girl'?'girl':'boy';let joinedOnce=false;const finishJoin=d=>{if(joinedOnce||!d||!Array.isArray(d.players))return;joinedOnce=true;track('game_entered',{character_type:look,players_in_room:d.players.length,input_mode:navigator.maxTouchPoints>0?'touch':'pointer_or_keyboard'});$('start').classList.add('hidden');quest.style.display='block';$('joy').style.display='block';pauseButton.style.display='block';document.querySelectorAll('.dream-pad').forEach(b=>b.style.display='block');if(!me){me=person(look,myName);me.position.set(look==='girl'?.8:-.8,0,40)}others.forEach(o=>scene.remove(o));others.clear();d.players.forEach(meet);$('go').disabled=false;$('go').textContent='Enter our island ✨';say('Welcome to our island 💗 Walk together!')};try{if(typeof io!=='function')throw new Error('Multiplayer client did not load');socket=io({timeout:12000,reconnection:true,reconnectionAttempts:5,reconnectionDelay:900,transports:['websocket','polling']});socket.on('connect',()=>{say('Connected — opening your island…');socket.emit('join',{name:myName,room:$('room').value,look},r=>{if(r?.ok===false){say(r.message||'Room full');$('go').disabled=false;$('go').textContent='Enter our island ✨';socket.disconnect();return}if(r?.ok)finishJoin(r)})});socket.on('joined',finishJoin);socket.on('playerJoined',p=>{meet(p);say(p.name+' is here 💗')});socket.on('playerLeft',p=>{const o=others.get(p.id);if(o)scene.remove(o);others.delete(p.id)});socket.on('playerMove',p=>{const o=others.get(p.id);if(o){o.userData.target.set(p.x,p.y,p.z);o.userData.rot=p.rot}});socket.on('chat',m=>{const [,act,who]=String(m.text).split('~');if(!act)return;if(act==='fire'){if(m.id!==socket.id)celebrate();return;}if(act==='stop'){const o=others.get(m.id);if(o){const previous=o.userData.pose,side=o.userData.look==='girl'?.6:-.6;o.userData.pose='';if(previous==='swing')o.position.set(-14+side,0,9);else if(previous==='wheel')o.position.set(0,0,-20);else if(previous==='dance')o.position.set(14,0,8)}return}if(act==='love'){const p=m.id===socket.id?me:others.get(m.id);if(p)floatHearts(p.position.x,p.position.y+2.4,p.position.z);return say((m.name||'Someone')+' sent you love 💗')}say(words[act]||'');const actor=others.get(m.id);if(actor&&['swing','wheel','dance'].includes(act))actor.userData.pose=act;if(act==='heart'||act==='dance')for(let i=0;i<4;i++)firework(act==='heart'?0:14,5+i,act==='heart'?10:8,0xff5fae)});socket.on('full',()=>{say('This room already has two players.');socket.disconnect();$('go').disabled=false;$('go').textContent='Enter our island ✨'});socket.on('connect_error',e=>{say('Connection failed: '+(e?.message||'server not reachable'));$('go').disabled=false;$('go').textContent='Try again ✨';socket.disconnect()});socket.on('disconnect',reason=>{if(!joinedOnce){$('go').disabled=false;$('go').textContent='Try again ✨'}if(me&&reason!=='io client disconnect')say('Connection lost — trying to reconnect…')})}catch(err){console.error('DREAMLAND start error',err);track('game_start_failed',{error_type:err?.name||'Error'});try{window.posthog?.captureException?.(err,{context:'game_start'})}catch{}say('Could not start: '+err.message);$('go').disabled=false;$('go').textContent='Try again ✨'}};
function meet(p){if(p.id!==socket.id&&!others.has(p.id)){const o=person(p.look==='girl'?'girl':'boy',p.name);o.position.set(p.x||0,p.y||0,p.z??38);o.userData.target.copy(o.position);others.set(p.id,o)}}

const missionSteps=[
 {id:'promise',title:'Make our promises',hint:'Visit Our Promises and read the promises together.'},
 {id:'swing',title:'Swing together',hint:'Visit the couple swing and take a seat.'},
 {id:'letter',title:'Read the love letter',hint:'Visit the quiet letter pavilion and open the letter.'},
 {id:'memory',title:'Visit your memory gallery',hint:'Look through the gallery together.'},
 {id:'dance',title:'Share a dance',hint:'Step onto the glowing dance floor.'},
 {id:'wheel',title:'See the island from above',hint:'Take a ride on the Ferris wheel.'},
 {id:'fire',title:'Make a wish together',hint:'Visit the 2027 wish circle and launch fireworks.'}
];
let missionIndex=0,missionStars=0;
try{missionIndex=Math.max(0,Math.min(missionSteps.length,Number(localStorage.getItem('dreamland-mission-index')||0)));missionStars=Math.max(0,Number(localStorage.getItem('dreamland-mission-stars')||0))}catch{}
const quest=document.createElement('section');quest.id='dream-quest';quest.innerHTML='<div class="dq-top"><b>OUR STORY 💗</b><span id="dq-count"></span></div><div class="dq-title" id="dq-title"></div><div class="dq-hint" id="dq-hint"></div><div class="dq-track"><i id="dq-fill"></i></div><div class="dq-foot"><span id="dq-stars">♡ 0</span><div class="dq-actions"><button id="dq-invite" type="button">INVITE</button><button id="dq-list" type="button">MISSIONS</button><button id="dq-reset" type="button">RESET</button></div></div><div id="dq-all" hidden></div>';document.body.append(quest);quest.style.display='none';
const questTitle=$('dq-title'),questHint=$('dq-hint'),questCount=$('dq-count'),questFill=$('dq-fill'),questStars=$('dq-stars'),questAll=$('dq-all');
function renderQuest(){const done=missionIndex>=missionSteps.length;questCount.textContent=done?'COMPLETE':(missionIndex+1)+' / '+missionSteps.length;questTitle.textContent=done?'Our story is just beginning ✨':missionSteps[missionIndex].title;questHint.textContent=done?'All story moments unlocked. Explore freely together!':missionSteps[missionIndex].hint;questFill.style.width=(missionIndex/missionSteps.length*100)+'%';questStars.textContent='♡ '+missionStars;questAll.innerHTML=missionSteps.map((m,i)=>'<div class="dq-row '+(i<missionIndex?'done':i===missionIndex?'current':'')+'"><span>'+(i<missionIndex?'✓':i+1)+'</span><div><b>'+m.title+'</b><small>'+m.hint+'</small></div></div>').join('')}
function completeMission(id){if(missionIndex>=missionSteps.length||missionSteps[missionIndex].id!==id)return;missionIndex++;missionStars+=10;track('mission_completed',{mission_id:id,mission_number:missionIndex,total_missions:missionSteps.length,stars_awarded:10});if(missionIndex===missionSteps.length)track('story_completed',{total_missions:missionSteps.length,total_love_stars:missionStars});try{localStorage.setItem('dreamland-mission-index',String(missionIndex));localStorage.setItem('dreamland-mission-stars',String(missionStars))}catch{}renderQuest();say(missionIndex===missionSteps.length?'Story complete! You unlocked free island exploration 💗':'Mission complete! +10 love stars ✨');floatHearts(me.position.x,me.position.y+2,me.position.z);for(let i=0;i<5;i++)firework(me.position.x+(Math.random()-.5)*3,4+Math.random()*3,me.position.z,0xff8fcf,55)}
$('dq-list').onclick=()=>{questAll.hidden=!questAll.hidden;$('dq-list').textContent=questAll.hidden?'MISSIONS':'CLOSE'};
$('dq-reset').onclick=()=>{missionIndex=0;try{localStorage.setItem('dreamland-mission-index','0')}catch{}renderQuest();questAll.hidden=false;$('dq-list').textContent='CLOSE';say('Our story missions have been reset. Start again together 💗')};
renderQuest();
$('dq-invite').onclick=async()=>{const code=($('room').value||'SHIVUU2027').trim().toUpperCase();const invite=location.origin+'/?room='+encodeURIComponent(code);try{if(navigator.share){await navigator.share({title:'Join our DREAMLAND',text:'Come explore our island with us 💗',url:invite});track('invite_shared',{share_method:'native'})}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(invite);track('invite_shared',{share_method:'clipboard'});say('Invite link copied! Share it with your friend 💗')}else{window.prompt('Copy this invite link',invite)}}catch(err){if(err?.name!=='AbortError')say('Invite link: '+invite)}};
$('act').onclick=()=>{if(!me||!near)return;if(me.userData.pose){const previous=me.userData.pose,side=look==='girl'?.72:-.72;me.userData.pose='';if(previous==='swing')me.position.set(-14+side,0,9);else if(previous==='wheel')me.position.set(0,0,-20);else if(previous==='dance')me.position.set(14,0,8);jumpHeight=0;jumpVelocity=0;socket?.emit('chat','~stop~'+look);return}track('island_interaction_used',{interaction_type:near[3]});if(near[3]==='memory'){track('memory_gallery_opened');show(0);album.style.display='flex'}if(near[3]==='promise'){track('promises_opened');promisesPanel.style.display='flex'}if(near[3]==='letter'){track('love_letter_opened');letterPanel.style.display='flex'}completeMission(near[3]);if(near[3]==='fire'){track('activity_started',{activity:'fireworks'});celebrate();socket?.emit('chat','~fire~'+look);return}if(['swing','wheel','dance'].includes(near[3])){track('activity_started',{activity:near[3]});me.userData.pose=near[3];socket?.emit('chat','~'+near[3]+'~'+look)}};
const joy={x:0,y:0},fingers=new Map();let pinchDistance=0,cameraDistance=11;
const fireworksCameraPosition=new T.Vector3(),fireworksCameraTarget=new T.Vector3(80,36,-27);
addEventListener('pointerdown',e=>{const stick=$('joy').contains(e.target);if(!me||paused)return;if(stick){fingers.set(e.pointerId,{stick:true,x:e.clientX,y:e.clientY});try{$('joy').setPointerCapture(e.pointerId)}catch{}return}if(e.target===ren.domElement){if([...fingers.values()].some(f=>f.stick))return;fingers.set(e.pointerId,{stick:false,x:e.clientX,y:e.clientY});if(fingers.size===2){const pts=[...fingers.values()];if(pts.every(p=>!p.stick))pinchDistance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)}}});
addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;if(f.stick){const r=$('joy').getBoundingClientRect();let x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2,k=Math.min(1,42/(Math.hypot(x,y)||1));x*=k;y*=k;joy.x=x/42;joy.y=y/42;$('knob').style.transform='translate('+x+'px,'+y+'px)';return}const active=[...fingers.values()];if(active.some(p=>p.stick))return;if(active.length>=2){const pts=active.slice(0,2),distance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);if(pinchDistance>0)cameraDistance=T.MathUtils.clamp(cameraDistance+(pinchDistance-distance)*.025,6,17);pinchDistance=distance;f.x=e.clientX;f.y=e.clientY}else{yaw-=(e.clientX-f.x)*.006;pitch=T.MathUtils.clamp(pitch+(e.clientY-f.y)*.004,-.55,1.35);f.x=e.clientX;f.y=e.clientY}});
for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{if(fingers.get(e.pointerId)?.stick){joy.x=joy.y=0;$('knob').style.transform=''}fingers.delete(e.pointerId);if(fingers.size<2)pinchDistance=0});
addEventListener('wheel',e=>{if(me)cameraDistance=T.MathUtils.clamp(cameraDistance+Math.sign(e.deltaY)*.8,6,17)},{passive:true});
const keys={};addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();if(k==='e'&&me&&near&&!paused)$('act').click()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
let jumpHeight=0,jumpVelocity=0;
const padStyle=document.createElement('style');
padStyle.textContent='.dream-pad{display:none;position:fixed;bottom:max(22px,env(safe-area-inset-bottom));width:58px;height:58px;padding:0;border-radius:50%;font-size:24px;z-index:7;border:2px solid #fff8;background:linear-gradient(145deg,#ff75b5dd,#7654cddd);touch-action:none;user-select:none;-webkit-user-select:none}#act{position:fixed;right:max(18px,env(safe-area-inset-right));bottom:calc(max(22px,env(safe-area-inset-bottom)) + 76px);z-index:10;min-width:132px;max-width:48vw;padding:12px 16px;box-shadow:0 5px 22px #ff5fa288;white-space:normal}';
document.head.append(padStyle);
function addDreamPad(symbol,right,handler){const b=document.createElement('button');b.className='dream-pad';b.textContent=symbol;b.style.right=right+'px';b.addEventListener('pointerdown',e=>{e.preventDefault();handler()});document.body.append(b)}
addDreamPad('⬆️',20,()=>{if(me&&!me.userData.pose&&jumpHeight===0)jumpVelocity=6.2});
addDreamPad('💗',90,()=>{if(me&&socket?.connected)socket.emit('chat','~love~'+look)});
addEventListener('keydown',e=>{if(e.code==='Space'&&me&&!me.userData.pose&&jumpHeight===0&&e.target.tagName!=='INPUT')jumpVelocity=6.2});
function pose(p,t){
 const u=p.userData,side=u.look==='girl'?.72:-.72;
 if(u.pose==='swing'){
  const a=swing.rotation.x,seatY=2.76-1.42*Math.cos(a);
  p.position.set(-14+side*.42,seatY-.88,5.72-1.42*Math.sin(a));
  p.rotation.set(a*.1,Math.PI,0);
  u.legs.forEach((leg,i)=>{leg.rotation.x=-1.05;leg.rotation.z=i===0?-.08:.08});
  u.arms.forEach((arm,i)=>{arm.rotation.x=-.08;arm.rotation.z=(i===0?-.12:.12)});
 }else if(u.pose==='wheel'){
  const pod=pods[0];pod.getWorldPosition(p.position);
  p.position.x+=side*.12;p.position.y-=1.48;p.position.z+=.22;
  p.rotation.set(0,Math.PI,0);
  u.legs.forEach(leg=>{leg.rotation.x=-1.12;leg.rotation.z=0});
  u.arms.forEach((arm,i)=>{arm.rotation.x=-.18;arm.rotation.z=i===0?-.12:.12});
 }else if(u.pose==='dance'){
  const phase=t*1.45,step=Math.sin(phase),sway=Math.sin(phase*.7);
  p.position.set(14+step*.22,.025+Math.abs(Math.sin(phase))*.018,8+Math.cos(phase)*.08);
  p.rotation.set(0,Math.sin(phase*.5)*.22,Math.sin(phase)*.045);
  u.legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(phase+i*Math.PI)*.24;leg.rotation.z=(i===0?-.08:.08)+Math.sin(phase+i*Math.PI)*.06});
  u.arms.forEach((arm,i)=>{arm.rotation.x=-.08+Math.sin(phase+i*Math.PI)*.12;arm.rotation.z=(i===0?-.58:.58)+sway*.12*(i===0?1:-1)});
  u.torso.rotation.z=Math.sin(phase)*.045;
 }else{
  u.arms.forEach(arm=>{arm.rotation.x=0;arm.rotation.z=arm.userData.restZ||0});
  u.legs.forEach(leg=>{leg.rotation.x=0;leg.rotation.z=0});
  u.torso.rotation.z=0;
 }
}
let paused=false;const pauseButton=document.createElement('button');pauseButton.textContent='Ⅱ';pauseButton.setAttribute('aria-label','Pause game');pauseButton.style.cssText='display:none;position:fixed;top:max(14px,env(safe-area-inset-top));right:14px;z-index:8;width:48px;height:48px;padding:0;border:1px solid #ffffff88;border-radius:50%;background:#35164ddd;color:white;font-size:22px;touch-action:manipulation';document.body.append(pauseButton);const pauseShade=document.createElement('div');pauseShade.style.cssText='display:none;position:fixed;inset:0;z-index:9;background:#09051cbb;align-items:center;justify-content:center;flex-direction:column;gap:14px;color:white;font:700 28px Georgia;text-align:center';pauseShade.innerHTML='<div>Dreamland paused</div><div style="font:14px system-ui">Take your time together 💗</div>';const resumeButton=document.createElement('button');resumeButton.textContent='Resume';pauseShade.append(resumeButton);document.body.append(pauseShade);function setPaused(value){const wasPaused=paused;paused=!!value;if(paused!==wasPaused)track(paused?'game_paused':'game_resumed');if(paused){joy.x=joy.y=0;Object.keys(keys).forEach(k=>keys[k]=false);$('knob').style.transform=''}pauseShade.style.display=paused?'flex':'none';pauseButton.textContent=paused?'▶':'Ⅱ';pauseButton.setAttribute('aria-label',paused?'Resume game':'Pause game')}pauseButton.onclick=()=>setPaused(!paused);resumeButton.onclick=()=>setPaused(false);addEventListener('keydown',e=>{if(e.key==='Escape'&&me){e.preventDefault();setPaused(!paused)}});document.addEventListener('visibilitychange',()=>{if(document.hidden&&me)setPaused(true)});let last=performance.now(),sent=0;ren.setAnimationLoop(now=>{const dt=Math.min(.1,(now-last)/1000),t=Date.now()/1000;last=now;if(paused){ren.render(scene,cam);return}
const swingOccupied=me?.userData.pose==='swing'||[...others.values()].some(o=>o.userData.pose==='swing');
// A gentle, damped pendulum: starts only with a rider and settles completely when empty.
const swingTarget=swingOccupied?Math.sin(t*1.05)*.16:0;
swing.rotation.x+= (swingTarget-swing.rotation.x)*Math.min(1,dt*(swingOccupied?1.9:2.4));
wheel.rotation.z=t*.13;for(const pod of pods){pod.rotation.z=-wheel.rotation.z;pod.rotation.x=0;pod.rotation.y=0;}stars.rotation.y=Math.sin(t*.025)*.035;fireflies.forEach(f=>{const u=f.userData;f.position.set(u.baseX+Math.sin(t*.7+u.phase)*1.1,u.baseY+Math.sin(t*1.4+u.phase)*.55,u.baseZ+Math.cos(t*.6+u.phase)*1.1);f.material.opacity=.55+.4*(.5+.5*Math.sin(t*3+u.phase))});petals.forEach(p=>{const u=p.userData;p.position.y-=dt*u.fall;if(p.position.y<.25)p.position.y=10+Math.random()*5;p.position.x+=Math.sin(t+u.phase)*dt*.35;p.rotation.z=Math.sin(t*1.2+u.phase)*.8});waveRings.forEach((r,i)=>{const pulse=1+Math.sin(t*.8+i*1.7)*.012;r.scale.setScalar(pulse)});for(let i=floatingHearts.length-1;i>=0;i--){const h=floatingHearts[i];h.age+=dt;h.o.position.y+=dt*h.speed;h.o.position.x+=Math.cos(h.phase)*dt*.42;h.o.position.z+=Math.sin(h.phase)*dt*.42;h.o.material.opacity=Math.max(0,1-h.age/2.8);h.o.scale.setScalar(.48+h.age*.16);if(h.age>2.8){scene.remove(h.o);h.o.material.dispose();floatingHearts.splice(i,1)}}tiles.forEach((tile,i)=>tile.material.color.setHSL((i*.09+t*.15)%1,.75,.6));scene.updateMatrixWorld();for(const item of treasureItems){if(!item.collected){item.crystal.rotation.y+=dt*1.5;item.crystal.position.y=.9+Math.sin(t*2+item.phase)*.18;item.halo.rotation.z+=dt*.7;if(me&&Math.hypot(me.position.x-item.x,me.position.z-item.z)<1.35){item.collected=true;track('love_crystal_collected',{collected_count:treasureItems.filter(x=>x.collected).length});item.crystal.visible=false;item.halo.visible=false;missionStars+=2;questStars.textContent='♡ '+missionStars;try{localStorage.setItem('dreamland-mission-stars',String(missionStars))}catch{}floatHearts(item.x,1.8,item.z);say('Love crystal found! +2 bonus stars ✨ ('+treasureItems.filter(x=>x.collected).length+'/5)');if(treasureItems.every(x=>x.collected)&&!treasureBonusAwarded){treasureBonusAwarded=true;track('treasure_hunt_completed',{crystals_collected:treasureItems.length,bonus_stars:10});missionStars+=10;questStars.textContent='♡ '+missionStars;try{localStorage.setItem('dreamland-mission-stars',String(missionStars))}catch{}say('Treasure hunt complete! +10 bonus love stars 💗')}}}}for(let i=sparks.length-1;i>=0;i--){const s=sparks[i],a=s.o.geometry.attributes.position;s.age+=dt;s.vel.forEach((v,j)=>{v.y-=3*dt;a.setXYZ(j,a.getX(j)+v.x*dt,a.getY(j)+v.y*dt,a.getZ(j)+v.z*dt)});a.needsUpdate=true;s.o.material.opacity=Math.max(0,1-s.age/2.5);if(s.age>2.5){scene.remove(s.o);s.o.geometry.dispose();s.o.material.dispose();sparks.splice(i,1)}}for(let i=formedFireworks.length-1;i>=0;i--){const f=formedFireworks[i],a=f.points.geometry.attributes.position;f.age+=dt;const progress=Math.min(1,f.age/1.35),ease=1-Math.pow(1-progress,3);for(let j=0;j<f.targets.length;j++){const target=f.targets[j];const sx=a.getX(j),sy=a.getY(j),sz=a.getZ(j);if(f.age<=1.35){const scatterX=f.startX?.[j]??sx,scatterY=f.startY?.[j]??sy,scatterZ=f.startZ?.[j]??sz;a.setXYZ(j,scatterX+(target.x-scatterX)*ease,scatterY+(target.y-scatterY)*ease,scatterZ+(target.z-scatterZ)*ease)}}a.needsUpdate=true;f.points.material.opacity=f.age<2.6?1:Math.max(0,1-(f.age-2.6)/1.2);if(f.age>3.8){scene.remove(f.points);f.points.geometry.dispose();f.points.material.dispose();formedFireworks.splice(i,1)}}for(const o of others.values()){const u=o.userData,moving=o.position.distanceTo(u.target)>.08;o.position.lerp(u.target,Math.min(1,dt*10));o.rotation.y=u.rot;if(moving&&!['swing','wheel','dance'].includes(u.pose))u.pose='';pose(o,t);if(!['dance','swing','wheel'].includes(u.pose))u.legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(t*10+i*Math.PI)*.6:0);u.tag.quaternion.copy(o.quaternion).invert().multiply(cam.quaternion)}if(me){const u=me.userData,sx=joy.x+(keys.d?1:0)-(keys.a?1:0),sy=joy.y+(keys.s?1:0)-(keys.w?1:0),showingFireworks=performance.now()<fireworksShowUntil,moving=!u.pose&&!showingFireworks&&Math.hypot(sx,sy)>.15;if(moving){const k=7*dt/Math.max(1,Math.hypot(sx,sy)),dx=(sx*Math.cos(yaw)+sy*Math.sin(yaw))*k,dz=(-sx*Math.sin(yaw)+sy*Math.cos(yaw))*k,x=me.position.x+dx,z=me.position.z+dz;if((Math.hypot(x,z)<30||(Math.abs(x)<1.9&&z>0&&z<45))&&!blockedAt(x,z)&&![...others.values()].some(o=>!o.userData.pose&&Math.hypot(x-o.position.x,z-o.position.z)<.78))me.position.set(x,0,z);me.rotation.y=Math.atan2(dx,dz)}if(!u.pose){jumpVelocity-=16*dt;jumpHeight=Math.max(0,jumpHeight+jumpVelocity*dt);if(jumpHeight===0)jumpVelocity=0;me.position.y=jumpHeight}pose(me,t);if(!['dance','swing','wheel'].includes(u.pose))u.legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(t*10+i*Math.PI)*.6:0);if(!u.pose)near=spots.find(s=>Math.hypot(me.position.x-s[0],me.position.z-s[1])<3.2)||null;$('act').classList.toggle('hidden',!near);if(near)$('act').textContent=u.pose?'Get off':near[2];const d=cameraDistance;
if(showingFireworks){
  fireworksCameraPosition.set(44,25,20);
  cam.position.lerp(fireworksCameraPosition,Math.min(1,dt*2.6));
  cam.lookAt(fireworksCameraTarget);
}else{
  cam.position.set(me.position.x+Math.sin(yaw)*Math.cos(pitch)*d,me.position.y+1.5+Math.sin(pitch)*d,me.position.z+Math.cos(yaw)*Math.cos(pitch)*d);
  cam.lookAt(me.position.x,me.position.y+1.8,me.position.z);
}u.tag.quaternion.copy(me.quaternion).invert().multiply(cam.quaternion);if(now-sent>90&&socket?.connected){sent=now;socket.volatile.emit('move',{x:me.position.x,y:me.position.y,z:me.position.z,rot:me.rotation.y})}}else{cam.position.set(0,20,55);cam.lookAt(0,2,0)}ren.render(scene,cam)});
// Test-only hooks are exposed solely when the browser test explicitly adds ?e2e=1.
if(new URLSearchParams(location.search).has('e2e')){
  window.__dreamlandTest={
    startFireworks:()=>celebrate(),
    startSwing:()=>{if(me)me.userData.pose='swing'},
    stopSwing:()=>{if(me){me.userData.pose='';me.position.set(-14,0,9)}},
    getSwingAngle:()=>swing.rotation.x,
    getTextureState:()=>({islandHasMap:!!island.material.map,islandHasBump:!!island.material.bumpMap,sandHasMap:!!sand.material.map,sandHasBump:!!sand.material.bumpMap,pathSlabCount:scene.children.filter(o=>o.geometry?.type==='PlaneGeometry'&&o.position.y===.085).length}),
    getFireworksCamera:()=>{const d=new T.Vector3();cam.getWorldDirection(d);return {directionY:d.y,position:{x:cam.position.x,y:cam.position.y,z:cam.position.z},showActive:performance.now()<fireworksShowUntil}}
  };
}
window.dreamlandReady = true;
window.dispatchEvent(new Event('dreamland-ready'));
