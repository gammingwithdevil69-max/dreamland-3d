import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const $=id=>document.getElementById(id), NAMES='Hindu & Shivuu';
const ren=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
ren.setPixelRatio(Math.min(devicePixelRatio||1,1.15));ren.setSize(innerWidth,innerHeight);ren.domElement.style.cssText='position:fixed;inset:0;z-index:0;touch-action:none';document.body.append(ren.domElement);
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
const fireflies=[];for(let i=0;i<24;i++){const f=new T.Mesh(new T.SphereGeometry(.055,6,5),new T.MeshBasicMaterial({color:i%3===0?0xffb7dc:0x9fffe0,transparent:true,opacity:.85}));f.userData={phase:Math.random()*6.28,baseY:1+Math.random()*4,baseX:(Math.random()-.5)*42,baseZ:(Math.random()-.5)*42};scene.add(f);fireflies.push(f)}
const petals=[];for(let i=0;i<14;i++){const p=new T.Mesh(new T.PlaneGeometry(.16,.28),new T.MeshBasicMaterial({color:i%2?0xffa9d1:0xffd7e7,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));p.position.set((Math.random()-.5)*38,3+Math.random()*9,(Math.random()-.5)*38);p.userData={phase:Math.random()*6.28,fall:Math.random()*.7+.35};scene.add(p);petals.push(p)}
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
const mats=new Map(),M=c=>{if(!mats.has(c)){const tex=surfaceTextures[texturedColors.get(c)];mats.set(c,new T.MeshStandardMaterial({color:0xffffff,roughness:texturedColors.has(c)?.92:.8,map:tex||null,bumpMap:tex||null,bumpScale:tex ? 0.035 : 0}));if(!tex)mats.get(c).color.setHex(c)}return mats.get(c)},G=c=>new T.MeshBasicMaterial({color:c});
function add(geo,mat,x,y,z,p=scene){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);p.add(o);return o}
const box=(x,y,z,w,h,d,c,p)=>add(new T.BoxGeometry(w,h,d),M(c),x,y,z,p),ball=(x,y,z,r,mat,p)=>add(new T.SphereGeometry(r,16,12),mat,x,y,z,p),rod=(x,y,z,r,h,c,p)=>add(new T.CylinderGeometry(r,r,h,10),M(c),x,y,z,p);
function label(txt,w,x,y,z,color='#fff'){const c=document.createElement('canvas');c.width=512;c.height=128;const q=c.getContext('2d');q.font='italic bold 56px Georgia';q.textAlign='center';q.shadowColor='#ff4fa3';q.shadowBlur=18;q.fillStyle=color;q.fillText(txt,256,82,500);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return add(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide}),x,y,z)}
// Ocean and the single isolated island
const sea=add(new T.CircleGeometry(220,64),new T.MeshStandardMaterial({color:0x164b83,metalness:.35,roughness:.28}),0,-1.25,0);sea.rotation.x=-Math.PI/2;
const island=add(new T.CylinderGeometry(31,33,1.2,72),M(0xd9a7a0),0,-.6,0);
add(new T.TorusGeometry(31.5,.35,8,100),G(0x6ff3ff),0,-.6,0).rotation.x=Math.PI/2;
const sand=add(new T.CircleGeometry(30.8,72),M(0xb98a78),0,.03,0);sand.rotation.x=-Math.PI/2;
// A clear wooden approach bridge and spawn deck, no buildings or trees in the ocean
for(let z=30;z<46;z+=.8)box(0,-.02,z,4.4,.2,.7,0x8a5a3c);
box(0,.1,43.2,8,.35,7,0x70452f);box(0,.3,43.2,7.7,.12,6.7,0xa87550);
ball(-40,45,-120,7,G(0xfff6e0));
for(const x of [-3,3])rod(x,2.6,29,.22,5.2,0x6b3f27);
box(0,5,29,7,1.3,.25,0x3a1c2c);label(NAMES,6.4,0,5,29.2,'#ffe3a8');
for(let i=0;i<160;i++){const a=i/160*Math.PI*2;ball(Math.cos(a)*28,3.6-Math.abs(Math.sin(a*10)),Math.sin(a)*28,.09,G(0xffd58a));if(i%16===0)rod(Math.cos(a)*28,1.8,Math.sin(a)*28,.1,3.6,0x4a2c20)}
// Palm trees and bushes stay entirely on the island
for(let i=0;i<14;i++){const a=i/14*Math.PI*2+.22,x=Math.cos(a)*25,z=Math.sin(a)*25;if(Math.abs(x)<7&&z>0)continue;rod(x,2.5,z,.25,5,0x7a4f35);for(let k=0;k<7;k++){const leaf=ball(x+Math.cos(k*.9)*1.4,5,z+Math.sin(k*.9)*1.4,1,M(0x2f8a62));leaf.scale.set(1.7,.16,.5);leaf.rotation.set(0,-k*.9,-.25)}ball(x*1.1,.3,z*1.1,1,M(0x2d6f60)).scale.y=.6}
for(let z=26;z>-8;z-=5)for(const x of [-2.8,2.8]){box(x,.35,z,.4,.5,.4,0x2a1b30);box(x,.75,z,.3,.3,.3,0xffc46b).material=G(0xffc46b)}
for(let i=0;i<48;i++){const t=i/48*Math.PI*2;ball(16*Math.sin(t)**3*.3,.15,10-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*.3,.17,G(0xff8fcb))}
// Swing with one pivot and correctly attached supports
const swing=new T.Group();swing.position.set(-14,4.2,6);scene.add(swing);
for(const x of [-2,2]){rod(x,0,0,.18,4.2,0x8a4a3c,swing);rod(x*.7,-1.6,0,.04,3.2,0xffd58a,swing)}
box(0,2.1,0,5,.25,.3,0x8a4a3c,swing);const swingSeat=new T.Group();swingSeat.position.y=-1.6;swing.add(swingSeat);box(0,0,0,3.2,.2,1,0xff7eb6,swingSeat);
const swingRopes=[];for(const x of [-1.1,1.1]){const r=rod(x,-.8,0,.035,1.6,0xffd58a,swingSeat);swingRopes.push(r)}
// Love house
box(-14,2,-11,6,4,4,0x6b3a2a);add(new T.ConeGeometry(5,2.6,4),M(0x3a1c2c),-14,5.3,-11).rotation.y=Math.PI/4;box(-14,1.3,-8.95,1.6,2.6,.1,0xffd9a0);label('Love House ♡',5,-14,3.4,-8.9);
// Gallery wall; gracefully show framed placeholders until photos are uploaded
box(15,2.6,-10,11,5.2,.4,0x5b2436);label('Our Gallery ♡',6,15,4.5,-9.75);
for(let i=0;i<12;i++){const x=10.55+(i%6)*1.78,y=i<6?2.9:1.1;box(x,y,-9.72,1.65,1.5,.08,0xffd58a);const pic=add(new T.PlaneGeometry(1.48,1.32),G([0x9b668b,0x6e659b,0xb77d9b][i%3]),x,y,-9.66);new T.TextureLoader().load('/src/photos/'+(i+1)+'.jpg',t=>{t.colorSpace=T.SRGBColorSpace;pic.material.map=t;pic.material.color.set(0xffffff);pic.material.needsUpdate=true},undefined,()=>{})}
const album=document.createElement('div');album.style.cssText='position:fixed;inset:0;z-index:8;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#0b0620f2';const photo=document.createElement('img');photo.style.cssText='max-width:92vw;max-height:76vh;border-radius:16px';let page=0;const show=i=>{page=(i+12)%12;photo.src='/src/photos/'+(page+1)+'.jpg'};const bar=document.createElement('div');bar.style.cssText='display:flex;gap:12px';for(const [txt,fn] of [['◀',()=>show(page-1)],['Close ✕',()=>album.style.display='none'],['▶',()=>show(page+1)]]){const b=document.createElement('button');b.textContent=txt;b.onclick=fn;bar.append(b)}album.append(photo,bar);document.body.append(album);
// Dance floor
const tiles=[];for(let i=0;i<36;i++)tiles.push(add(new T.BoxGeometry(1.5,.12,1.5),new T.MeshBasicMaterial(),10.5+i%6*1.55,.06,4+Math.floor(i/6)*1.55));add(new T.TorusGeometry(5,.15,8,48,Math.PI),G(0xb18cff),14.4,0,3);label('Dance With Me ♡',7,14.4,6,3);
add(new T.TorusGeometry(4.5,.18,8,48,Math.PI),G(0xffd58a),0,0,-20);label('2027',9,0,2.6,-20);
// Ferris wheel with hanging pods
const wheel=new T.Group();wheel.position.set(0,9,-27);scene.add(wheel);add(new T.TorusGeometry(7.5,.14,8,80),G(0xc6a6ff),0,0,0,wheel);const pods=[];
for(let i=0;i<10;i++){const a=i*Math.PI/5;box(Math.cos(a)*3.75,Math.sin(a)*3.75,0,7.5,.08,.08,0xc6a6ff,wheel).rotation.z=a;const pod=new T.Group();pod.position.set(Math.cos(a)*7.5,Math.sin(a)*7.5,0);wheel.add(pod);box(0,-.9,0,1.8,.5,1.2,0xff6fae,pod);pods.push(pod)}
for(const x of [-3.5,3.5])box(x/2,4.5,-27.6,.35,9.7,.35,0xeadfff).rotation.z=x>0?.38:-.38;
// Avatars
function person(look,name){const girl=look==='girl',g=new T.Group(),top=girl?0xff6fae:0x4a6cf7;const legs=[-.17,.17].map(x=>{const p=new T.Group();p.position.set(x,.65,0);g.add(p);rod(0,-.28,0,.12,.55,0x2a2748,p);ball(0,-.56,.07,.14,M(0xffffff),p);return p});add(new T.CapsuleGeometry(.3,.35,8,12),M(top),0,1.03,0,g);if(girl)add(new T.ConeGeometry(.52,.55,20),M(top),0,.82,0,g);for(const s of [-1,1])add(new T.CapsuleGeometry(.09,.4,6,10),M(0xf2c29b),s*.39,1.02,0,g).rotation.z=s*.25;ball(0,1.85,0,.47,M(0xf2c29b),g);add(new T.SphereGeometry(.51,24,16,0,Math.PI*2,0,1.15),M(0x24151f),0,1.86,-.04,g).rotation.x=-.3;add(new T.SphereGeometry(.5,24,16,Math.PI,Math.PI,0,girl?2.5:2),M(0x24151f),0,1.85,-.02,g);for(const s of [-1,1]){ball(s*.17,1.84,.43,.06,M(0x1c1420),g);ball(s*.28,1.7,.38,.06,M(0xff8fa8),g)}const tag=label(name,2.2,0,2.75,0);g.add(tag);g.userData={legs,tag,look,target:new T.Vector3(),rot:0,pose:''};scene.add(g);return g}
const spots=[[0,10,'Stand in our heart 💗','heart'],[-14,7,'Swing together','swing'],[-14,-7,'Open the love letter 💌','letter'],[15,-6,'Look at our memories 📸','memory'],[14,8,'Dance with me 💃','dance'],[0,-24,'Ride the Ferris wheel 🎡','wheel'],[0,-18,'Light up our 2027 🎆','fire']];
const words={heart:'Stay here with me, just like this 💗',letter:'My favourite person, thank you for every moment. Happy New Year 💌',memory:'Every picture with you is my favourite 📸',dance:'The dance floor is all yours 💃',swing:'Swing with me 🌙',wheel:'Top of the world with you 🎡'};
let me=null,socket=null,myName='',look='boy',near=null,yaw=0,pitch=.35,msgTimer=null;const others=new Map(),sparks=[];
function say(t){const el=$('msg');if(!el)return;el.textContent=t;el.classList.remove('hidden','hide');clearTimeout(msgTimer);msgTimer=setTimeout(()=>el.classList.add('hidden'),5000)}
function firework(x,y,z,color){const pos=[],vel=[];for(let i=0;i<90;i++){pos.push(x,y,z);vel.push(new T.Vector3().randomDirection().multiplyScalar(5+Math.random()*3))}const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));const o=new T.Points(geo,new T.PointsMaterial({color,size:.38,transparent:true,fog:false}));scene.add(o);sparks.push({o,vel,age:0})}
const floatingHearts=[];
const heartTexture=(()=>{const c=document.createElement('canvas');c.width=c.height=96;const q=c.getContext('2d');q.font='76px serif';q.textAlign='center';q.textBaseline='middle';q.shadowColor='#ff5fae';q.shadowBlur=14;q.fillText('♥',48,49);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();
function floatHearts(x,y,z){for(let i=0;i<9;i++){const material=new T.SpriteMaterial({map:heartTexture,color:i%2?0xff8fca:0xffc1e0,transparent:true,depthWrite:false});const h=new T.Sprite(material);h.position.set(x+(Math.random()-.5)*1.5,y+Math.random()*.7,z+(Math.random()-.5)*1.5);h.scale.set(.45,.45,1);scene.add(h);floatingHearts.push({o:h,age:0,phase:Math.random()*6.28})}}
function celebrate(){$('big').classList.remove('hidden');for(let i=0;i<18;i++)setTimeout(()=>firework((Math.random()-.5)*36,9+Math.random()*10,-22,[0xff80c8,0x9c8aff,0xffd58a,0x7fffd4][i%4]),i*300);setTimeout(()=>$('big').classList.add('hidden'),9000)}
$('go').onclick=()=>{if(socket?.connected)return;$('go').disabled=true;myName=$('name').value.trim()||'Player';look=$('look').value;socket=io();socket.on('connect',()=>socket.emit('join',{name:myName,room:$('room').value,look},r=>{if(r?.ok===false){say(r.message||'Room full');$('go').disabled=false}}));socket.on('joined',d=>{ $('start').classList.add('hidden');if(!me){me=person(look,myName);me.position.set(look==='girl'?.8:-.8,0,40)}others.forEach(o=>scene.remove(o));others.clear();d.players.forEach(meet);$('go').disabled=false;say('Welcome to our island 💗 Walk together!')});const meet=p=>{if(p.id!==socket.id&&!others.has(p.id)){const o=person(p.look,p.name);o.position.set(p.x||0,p.y||0,p.z??38);o.userData.target.copy(o.position);others.set(p.id,o)}};socket.on('playerJoined',p=>{meet(p);say(p.name+' is here 💗')});socket.on('playerLeft',p=>{const o=others.get(p.id);if(o)scene.remove(o);others.delete(p.id)});socket.on('playerMove',p=>{const o=others.get(p.id);if(o){o.userData.target.set(p.x,p.y,p.z);o.userData.rot=p.rot}});socket.on('chat',m=>{const [,act,who]=String(m.text).split('~');if(!act)return;if(act==='fire')return celebrate();if(act==='stop'){const o=others.get(m.id);if(o){const previous=o.userData.pose,side=o.userData.look==='girl'?.6:-.6;o.userData.pose='';if(previous==='swing')o.position.set(-14+side,0,9);else if(previous==='wheel')o.position.set(0,0,-20);else if(previous==='dance')o.position.set(14,0,8)}return}if(act==='love'){const p=m.id===socket.id?me:others.get(m.id);if(p)floatHearts(p.position.x,p.position.y+2.4,p.position.z);return say((m.name||'Someone')+' sent you love 💗')}say(words[act]||'');const actor=others.get(m.id);if(actor&&['swing','wheel','dance'].includes(act))actor.userData.pose=act;if(act==='heart'||act==='dance')for(let i=0;i<4;i++)firework(act==='heart'?0:14,5+i,act==='heart'?10:8,0xff5fae)});socket.on('full',()=>{say('This room already has two players.');socket.disconnect();$('go').disabled=false});socket.on('connect_error',e=>{say('Connection failed: '+e.message);$('go').disabled=false})};
function meet(p){if(p.id!==socket.id&&!others.has(p.id)){const o=person(p.look,p.name);o.position.set(p.x||0,p.y||0,p.z??38);o.userData.target.copy(o.position);others.set(p.id,o)}}
$('act').onclick=()=>{if(!me||!near)return;if(me.userData.pose){const previous=me.userData.pose,side=look==='girl'?.6:-.6;me.userData.pose='';if(previous==='swing')me.position.set(-14+side,0,9);else if(previous==='wheel')me.position.set(0,0,-20);else if(previous==='dance')me.position.set(14,0,8);jumpHeight=0;jumpVelocity=0;socket?.emit('chat','~stop~'+look);return}if(near[3]==='memory'){show(0);album.style.display='flex'}me.userData.pose=near[3];socket?.emit('chat','~'+near[3]+'~'+look);if(!['swing','wheel','dance'].includes(near[3]))me.userData.pose=''};
const joy={x:0,y:0},fingers=new Map();addEventListener('pointerdown',e=>{const stick=$('joy').contains(e.target);if(stick||e.target===ren.domElement)fingers.set(e.pointerId,{stick,x:e.clientX,y:e.clientY})});addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;if(f.stick){const r=$('joy').getBoundingClientRect();let x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2,k=Math.min(1,40/(Math.hypot(x,y)||1));x*=k;y*=k;joy.x=x/40;joy.y=y/40;$('knob').style.transform='translate('+x+'px,'+y+'px)'}else{yaw-=(e.clientX-f.x)*.006;pitch=T.MathUtils.clamp(pitch+(e.clientY-f.y)*.004,.05,1);f.x=e.clientX;f.y=e.clientY}});for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{if(fingers.get(e.pointerId)?.stick){joy.x=joy.y=0;$('knob').style.transform=''}fingers.delete(e.pointerId)});
const keys={};addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
let jumpHeight=0,jumpVelocity=0;
const padStyle=document.createElement('style');
padStyle.textContent='.dream-pad{position:fixed;bottom:22px;width:58px;height:58px;padding:0;border-radius:50%;font-size:24px;z-index:6;border:2px solid #fff8;background:linear-gradient(145deg,#ff75b5dd,#7654cddd);touch-action:none}';
document.head.append(padStyle);
function addDreamPad(symbol,right,handler){const b=document.createElement('button');b.className='dream-pad';b.textContent=symbol;b.style.right=right+'px';b.addEventListener('pointerdown',e=>{e.preventDefault();handler()});document.body.append(b)}
addDreamPad('⬆️',20,()=>{if(me&&!me.userData.pose&&jumpHeight===0)jumpVelocity=6.2});
addDreamPad('💗',90,()=>{if(me&&socket?.connected)socket.emit('chat','~love~'+look)});
addEventListener('keydown',e=>{if(e.code==='Space'&&me&&!me.userData.pose&&jumpHeight===0&&e.target.tagName!=='INPUT')jumpVelocity=6.2});
function pose(p,t){const u=p.userData,side=u.look==='girl'?.6:-.6;if(u.pose==='swing'){p.position.set(-14+side,4.2-Math.cos(swing.rotation.x)*1.6,6-Math.sin(swing.rotation.x)*1.6);p.rotation.x=swing.rotation.x*.25}if(u.pose==='wheel'){pods[0].getWorldPosition(p.position);p.position.x+=side*.8;p.position.y-=1.3;p.rotation.y=0}if(u.pose==='dance'){p.position.y=Math.abs(Math.sin(t*5))*.35;p.rotation.y=Math.sin(t*2.5)*1.4}}
let last=performance.now(),sent=0;ren.setAnimationLoop(now=>{const dt=Math.min(.1,(now-last)/1000),t=Date.now()/1000;last=now;swing.rotation.x=Math.sin(t*1.6)*.35;wheel.rotation.z=t*.25;for(const pod of pods)pod.rotation.z=-wheel.rotation.z;stars.rotation.y=Math.sin(t*.025)*.035;fireflies.forEach(f=>{const u=f.userData;f.position.set(u.baseX+Math.sin(t*.7+u.phase)*1.1,u.baseY+Math.sin(t*1.4+u.phase)*.55,u.baseZ+Math.cos(t*.6+u.phase)*1.1);f.material.opacity=.55+.4*(.5+.5*Math.sin(t*3+u.phase))});petals.forEach(p=>{const u=p.userData;p.position.y-=dt*u.fall;if(p.position.y<.25)p.position.y=10+Math.random()*5;p.position.x+=Math.sin(t+u.phase)*dt*.35;p.rotation.z=Math.sin(t*1.2+u.phase)*.8});waveRings.forEach((r,i)=>{const pulse=1+Math.sin(t*.8+i*1.7)*.012;r.scale.setScalar(pulse)});for(let i=floatingHearts.length-1;i>=0;i--){const h=floatingHearts[i];h.age+=dt;h.o.position.y+=dt*1.15;h.o.position.x+=Math.sin(t*2+h.phase)*dt*.25;h.o.material.opacity=Math.max(0,1-h.age/2.2);h.o.scale.setScalar(.35+h.age*.12);if(h.age>2.2){scene.remove(h.o);h.o.material.dispose();floatingHearts.splice(i,1)}}tiles.forEach((tile,i)=>tile.material.color.setHSL((i*.09+t*.15)%1,.75,.6));scene.updateMatrixWorld();for(let i=sparks.length-1;i>=0;i--){const s=sparks[i],a=s.o.geometry.attributes.position;s.age+=dt;s.vel.forEach((v,j)=>{v.y-=3*dt;a.setXYZ(j,a.getX(j)+v.x*dt,a.getY(j)+v.y*dt,a.getZ(j)+v.z*dt)});a.needsUpdate=true;s.o.material.opacity=1-s.age/2;if(s.age>2){scene.remove(s.o);s.o.geometry.dispose();s.o.material.dispose();sparks.splice(i,1)}}for(const o of others.values()){const u=o.userData,moving=o.position.distanceTo(u.target)>.08;o.position.lerp(u.target,Math.min(1,dt*10));o.rotation.y=u.rot;if(moving&&!['swing','wheel','dance'].includes(u.pose))u.pose='';pose(o,t);u.legs.forEach((l,i)=>l.rotation.x=['swing','wheel'].includes(u.pose)?-1.1:moving?Math.sin(t*10+i*Math.PI)*.6:0);u.tag.quaternion.copy(o.quaternion).invert().multiply(cam.quaternion)}if(me){const u=me.userData,sx=joy.x+(keys.d?1:0)-(keys.a?1:0),sy=joy.y+(keys.s?1:0)-(keys.w?1:0),moving=!u.pose&&Math.hypot(sx,sy)>.15;if(moving){const k=7*dt/Math.max(1,Math.hypot(sx,sy)),dx=(sx*Math.cos(yaw)+sy*Math.sin(yaw))*k,dz=(-sx*Math.sin(yaw)+sy*Math.cos(yaw))*k,x=me.position.x+dx,z=me.position.z+dz;if(Math.hypot(x,z)<30||(Math.abs(x)<1.9&&z>0&&z<45))me.position.set(x,0,z);me.rotation.y=Math.atan2(dx,dz)}if(!u.pose){jumpVelocity-=16*dt;jumpHeight=Math.max(0,jumpHeight+jumpVelocity*dt);if(jumpHeight===0)jumpVelocity=0;me.position.y=jumpHeight}pose(me,t);u.legs.forEach((l,i)=>l.rotation.x=['swing','wheel'].includes(u.pose)?-1.1:moving?Math.sin(t*10+i*Math.PI)*.6:0);if(!u.pose)near=spots.find(s=>Math.hypot(me.position.x-s[0],me.position.z-s[1])<3.2)||null;$('act').classList.toggle('hidden',!near);if(near)$('act').textContent=u.pose?'Stop':near[2];const d=11;cam.position.set(me.position.x+Math.sin(yaw)*Math.cos(pitch)*d,me.position.y+1.5+Math.sin(pitch)*d,me.position.z+Math.cos(yaw)*Math.cos(pitch)*d);cam.lookAt(me.position.x,me.position.y+1.8,me.position.z);u.tag.quaternion.copy(me.quaternion).invert().multiply(cam.quaternion);if(now-sent>90&&socket?.connected){sent=now;socket.volatile.emit('move',{x:me.position.x,y:me.position.y,z:me.position.z,rot:me.rotation.y})}}else{cam.position.set(0,20,55);cam.lookAt(0,2,0)}ren.render(scene,cam)});
