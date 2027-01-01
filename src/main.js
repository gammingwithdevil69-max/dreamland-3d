import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';


// Surface client startup errors instead of leaving Enter silently stuck.
window.addEventListener('error', event => {
    const status = document.getElementById('status');
    const button = document.getElementById('join');
    if (status && !window.__dreamlandJoined) {
        status.textContent = 'Game error: ' + (event.message || 'startup failed');
        if (button) { button.disabled = false; button.textContent = 'Try again ✨'; }
    }
});
window.addEventListener('unhandledrejection', event => {
    const status = document.getElementById('status');
    const button = document.getElementById('join');
    if (status && !window.__dreamlandJoined) {
        const reason = event.reason?.message || String(event.reason || 'unknown error');
        status.textContent = 'Game error: ' + reason.slice(0, 90);
        if (button) { button.disabled = false; button.textContent = 'Try again ✨'; }
    }
});
const mirrorEntryStatus = () => {
    const source = document.getElementById('status');
    const target = document.getElementById('entryStatus');
    if (source && target) target.textContent = source.textContent || 'Ready';
};
const entryStatusObserver = new MutationObserver(mirrorEntryStatus);
document.addEventListener('DOMContentLoaded', () => {
    const source = document.getElementById('status');
    if (source) entryStatusObserver.observe(source, { childList:true, characterData:true, subtree:true });
    mirrorEntryStatus();
});
const scene = new T.Scene();
scene.background = new T.Color(0x170d35);
scene.fog = new T.Fog(0x170d35, 45, 110);

const cam = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 320);
const mobileQuality = innerWidth < 700 || (navigator.maxTouchPoints > 0 && innerWidth < 1200);
const ren = new T.WebGLRenderer({ antialias: !mobileQuality, powerPreference: 'high-performance' });

// Mobile-first GPU budget: avoid rendering above native resolution on phones.
ren.setPixelRatio(Math.min(devicePixelRatio || 1, mobileQuality ? 0.85 : 1.25));
ren.setSize(innerWidth, innerHeight);
ren.outputColorSpace = T.SRGBColorSpace;
ren.toneMapping = T.ACESFilmicToneMapping;
ren.toneMappingExposure = 1.22;
ren.shadowMap.enabled = !mobileQuality;
ren.shadowMap.type = T.PCFSoftShadowMap;
ren.domElement.style.touchAction = 'none';
ren.domElement.style.position = 'fixed';
ren.domElement.style.inset = '0';
ren.domElement.style.zIndex = '0';
document.body.append(ren.domElement);

// Third-person orbit camera. Drag the world to look around; wheel/pinch zooms.
let cameraYaw = 0;
let cameraPitch = 0.28;
let cameraDistance = 13;
let cameraDrag = null;
let cameraTarget = new T.Vector3();
let cameraReady = false;

const hemi = new T.HemisphereLight(0xb9c9ff, 0x3a3d43, 1.15);
scene.add(hemi);

let sun = new T.DirectionalLight(0xffe1bd, 1.65);
sun.position.set(-15, 28, 12);
sun.castShadow = !mobileQuality;
sun.shadow.mapSize.set(mobileQuality ? 512 : 1024, mobileQuality ? 512 : 1024);
sun.shadow.autoUpdate = false;
sun.shadow.needsUpdate = true;
// Tight, player-centred shadow frustum keeps useful soft shadows on mobile.
sun.shadow.camera.left = -24;
sun.shadow.camera.right = 24;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 85;
sun.shadow.normalBias = 0.035;
sun.shadow.bias = -0.00025;
scene.add(sun);
scene.add(sun.target);

let glow = new T.PointLight(0xff70c7, 100, 60);
glow.position.set(0, 10, 0);
scene.add(glow);
const nightFill = new T.AmbientLight(0x9b8fc7, 0.34);
scene.add(nightFill);
const moonFill = new T.PointLight(0x9dbdff, 2.4, 105, 1.7);
moonFill.position.set(22, 38, -42); scene.add(moonFill);

// Lightweight fake volumetric shafts: gradient cones, additive blend, no shadow maps.
let cinematicEffects = !mobileQuality;
const beamMaterial = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { beamOpacity: { value: 0.22 }, beamTint: { value: new T.Color(0xffd7a0) }, beamTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float beamOpacity; uniform vec3 beamTint; uniform float beamTime; varying vec2 vUv;
      void main(){ float radial=pow(max(0.0,1.0-abs(vUv.x-.5)*2.0),2.4);
      float fade=smoothstep(0.0,.18,vUv.y)*(1.0-smoothstep(.72,1.0,vUv.y));
      float pulse=.88+.12*sin(beamTime*1.7+vUv.y*8.0);
      gl_FragColor=vec4(beamTint,radial*fade*beamOpacity*pulse); }`
});
const volumetricBeams = [];
function addLightBeam(x, z, height, radius, tint = 0xffd7a0, opacity = 0.2) {
    const mat = beamMaterial.clone();
    mat.uniforms.beamTint.value.setHex(tint);
    mat.uniforms.beamOpacity.value = opacity;
    const cone = new T.Mesh(new T.ConeGeometry(radius, height, 18, 1, true), mat);
    cone.position.set(x, height * 0.5 + 0.25, z);
    cone.castShadow = false; cone.receiveShadow = false;
    scene.add(cone); volumetricBeams.push(cone); return cone;
}
for (const [x,z] of [[-15,-12],[15,-12],[-15,13],[15,13]]) addLightBeam(x,z,5.8,1.15,0xffb86c,0.2);
// Broad sun shafts through the park canopy; decorative only.
for (const [x,z] of (mobileQuality ? [] : [[-24,-25],[-8,-29],[12,-27],[27,-8],[-29,8],[22,25]])) {
    const beam = addLightBeam(x,z,15,3.1,0xffe0b0,0.075);
    beam.rotation.z = -0.22; beam.rotation.x = 0.12;
}
// Sparse floating dust motes, one draw call and no per-particle objects.
const dustCount = mobileQuality ? 24 : 120;
const dustPositions = new Float32Array(dustCount*3);
const dustPhases = new Float32Array(dustCount);
for(let i=0;i<dustCount;i++){ dustPositions[i*3]=(Math.random()-.5)*48; dustPositions[i*3+1]=Math.random()*9+.5; dustPositions[i*3+2]=(Math.random()-.5)*48; dustPhases[i]=Math.random()*Math.PI*2; }
const dustGeo = new T.BufferGeometry();
dustGeo.setAttribute('position',new T.BufferAttribute(dustPositions,3));
const dustMat = new T.PointsMaterial({color:0xffe7c4,size:innerWidth<700?0.055:0.075,transparent:true,opacity:.5,depthWrite:false});
const dustMotes = new T.Points(dustGeo,dustMat); dustMotes.frustumCulled=false; scene.add(dustMotes);

// Small low-poly butterflies and distant birds. They use shared geometry,
// cast no shadows and update only a handful of transforms per frame.
const butterflyMatA = new T.MeshBasicMaterial({color:0xff9ed2,side:T.DoubleSide});
const butterflyMatB = new T.MeshBasicMaterial({color:0xc8a6ff,side:T.DoubleSide});
const butterflyBodyMat = new T.MeshBasicMaterial({color:0x34213f});
const butterflyWingGeo = new T.BufferGeometry();
butterflyWingGeo.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -0.22,0.16,0, -0.2,-0.02,0,
    0,0,0, 0.22,0.16,0, 0.2,-0.02,0
],3));
butterflyWingGeo.computeVertexNormals();
const butterflies = [];
for(let i=0;i<(mobileQuality?4:8);i++){
    const b=new T.Group();
    const left=new T.Mesh(butterflyWingGeo,i%2?butterflyMatA:butterflyMatB);
    const right=new T.Mesh(butterflyWingGeo,i%2?butterflyMatB:butterflyMatA);
    left.position.x=-0.02; right.position.x=0.02; right.scale.x=-1;
    const body=new T.Mesh(new T.CapsuleGeometry(.025,.12,2,5),butterflyBodyMat);
    body.rotation.x=Math.PI/2;
    b.add(left,right,body);
    b.position.set(Math.sin(i*8.1)*13,1.3+(i%3)*.35,Math.cos(i*5.7)*13);
    scene.add(b);
    butterflies.push({group:b,left,right,phase:i*1.7,origin:b.position.clone(),radius:1.1+i%3*.35});
}
const birdMat = new T.MeshBasicMaterial({color:0x292b48,side:T.DoubleSide});
const birds=[];
for(let i=0;i<(mobileQuality?2:4);i++){
    const g=new T.Group();
    const wingGeo=new T.BufferGeometry();
    wingGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.38,.08,0,-.12,-.03,0, 0,0,0,.38,.08,0,.12,-.03,0],3));
    const wings=new T.Mesh(wingGeo,birdMat);
    g.add(wings);
    g.position.set(-18+i*12,7+(i%2)*2,-12-i*4);
    scene.add(g);
    birds.push({group:g,phase:i*2.1,origin:g.position.clone()});
}

// Four low-cost torch lights: no shadow maps, short range, and smoothly faded by night level.
const torches = [];
const torchPositions = [[-15, -12], [15, -12], [-15, 13], [15, 13]];
for (let i = 0; i < torchPositions.length; i++) {
    const [x, z] = torchPositions[i];
    const holder = new T.Group();
    holder.position.set(x, 0, z);
    scene.add(holder);
    const postMat = new T.MeshStandardMaterial({ color: 0x493044, roughness: 0.82 });
    const metalMat = new T.MeshStandardMaterial({ color: 0xc28a48, metalness: 0.68, roughness: 0.32 });
    const post = new T.Mesh(new T.CylinderGeometry(0.075, 0.12, 2.25, 8), postMat);
    post.position.y = 1.12;
    post.castShadow = true;
    holder.add(post);
    const cup = new T.Mesh(new T.CylinderGeometry(0.22, 0.12, 0.2, 8), metalMat);
    cup.position.y = 2.28;
    holder.add(cup);
    const flameMat = new T.MeshBasicMaterial({ color: 0xffa34d });
    const flame = new T.Mesh(new T.SphereGeometry(0.13, 8, 6), flameMat);
    flame.scale.set(0.72, 1.65, 0.72);
    flame.position.y = 2.48;
    holder.add(flame);
    const light = new T.PointLight(0xffa65a, 0, 9, 2);
    light.position.set(0, 2.55, 0);
    holder.add(light);
    torches.push({ holder, flame, light, phase: i * 1.71 });
}

 
// Warm park street lamps along the main walking paths. Geometry is cheap;
// only a small number of point lights are enabled to protect phone performance.
const streetLamps = [];
const streetLampPositions = [
    [-7, -21], [7, -21], [-25, -2], [25, -2],
    [-7, 23], [7, 23], [-25, 18], [25, 18]
];
streetLampPositions.forEach(([x, z], i) => {
    const lamp = new T.Group();
    lamp.position.set(x, 0, z);
    scene.add(lamp);
    const poleMat = new T.MeshStandardMaterial({ color: 0x34263d, metalness: 0.72, roughness: 0.34 });
    const goldMat = new T.MeshStandardMaterial({ color: 0xc99755, metalness: 0.7, roughness: 0.28 });
    const glowMat = new T.MeshStandardMaterial({
        color: 0xffd69a, emissive: 0xffa84c, emissiveIntensity: 1.8,
        roughness: 0.3, metalness: 0
    });
    const base = new T.Mesh(new T.CylinderGeometry(0.34, 0.43, 0.22, 8), goldMat);
    base.position.y = 0.11; lamp.add(base);
    const pole = new T.Mesh(new T.CylinderGeometry(0.075, 0.12, 3.15, 8), poleMat);
    pole.position.y = 1.78; lamp.add(pole);
    const collar = new T.Mesh(new T.CylinderGeometry(0.2, 0.14, 0.16, 8), goldMat);
    collar.position.y = 3.27; lamp.add(collar);
    const lantern = new T.Mesh(new T.BoxGeometry(0.62, 0.72, 0.62), glowMat);
    lantern.position.y = 3.68; lamp.add(lantern);
    const roof = new T.Mesh(new T.ConeGeometry(0.52, 0.42, 4), goldMat);
    roof.position.y = 4.25; roof.rotation.y = Math.PI / 4; lamp.add(roof);
    const cap = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), goldMat);
    cap.position.y = 4.49; lamp.add(cap);
    // Four dynamic lights on desktop, two on mobile; all other lamps glow
    // through their emissive lantern material without extra light passes.
    let light = null;
    if (i < (mobileQuality ? 2 : 4)) {
        light = new T.PointLight(0xffbd73, 0, 10, 2);
        light.position.y = 3.55;
        lamp.add(light);
    }
    streetLamps.push({ lantern, light, phase: i * 0.83 });
});

// A soft procedural studio environment gives metal, glass and glossy paint
// something believable to reflect without adding expensive extra lights.
const envCanvas = document.createElement('canvas');
envCanvas.width = 512;
envCanvas.height = 256;
const envCtx = envCanvas.getContext('2d');
const envGrad = envCtx.createLinearGradient(0, 0, 0, 256);
[[0, '#17213e'], [0.32, '#465276'], [0.58, '#e4a5b5'], [0.76, '#ffd9b5'], [1, '#51405f']].forEach(([p, c]) => envGrad.addColorStop(p, c));
envCtx.fillStyle = envGrad;
envCtx.fillRect(0, 0, 512, 256);
for (const [x, y, radius, color] of [[100, 86, 54, 'rgba(255,220,190,.72)'], [350, 112, 70, 'rgba(255,190,220,.5)'], [255, 38, 32, 'rgba(255,255,255,.65)']]) {
    const glow = envCtx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    envCtx.fillStyle = glow;
    envCtx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
const environmentMap = new T.CanvasTexture(envCanvas);
environmentMap.mapping = T.EquirectangularReflectionMapping;
environmentMap.colorSpace = T.SRGBColorSpace;
// Convert the equirectangular environment into a PMREM-filtered lighting map.
// This gives PBR materials softer, more stable image-based reflections.
const pmrem = new T.PMREMGenerator(ren);
pmrem.compileEquirectangularShader();
const hdriEnvironment = pmrem.fromEquirectangular(environmentMap);
scene.environment = hdriEnvironment.texture;
scene.environmentIntensity = 1.15;
environmentMap.dispose();
pmrem.dispose();

// Snowfall removed: keep the park clear and reduce mobile GPU/CPU work.

const M = c => new T.MeshStandardMaterial({
    color: c,
    roughness: 0.68,
    metalness: 0.02
});
const pink = M(0xff8fcf);
const purple = M(0x9d7be7);
const gold = M(0xffd39a);
const dark = M(0x281a3d);
const white = M(0xffeafa);

function mesh(g, geo, mat, x, y, z) {
    let o = new T.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    g.add(o);
    return o;
}

function box(g, x, y, z, w, h, d, m) {
    return mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
}

function cyl(g, x, y, z, r, h, m) {
    return mesh(g, new T.CylinderGeometry(r, r, h, 32), m, x, y, z);
}

function ball(g, x, y, z, r, m) {
    return mesh(g, new T.SphereGeometry(r, 32, 24), m, x, y, z);
}

// Hand-painted textures, generated in the browser so nothing can fail to load.
function paint(draw, rx, ry) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    draw(c.getContext('2d'));
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    return t;
}
function speckle(base, colors, count, w, h) {
    return q => {
        q.fillStyle = base;
        q.fillRect(0, 0, 256, 256);
        for (let i = 0; i < count; i++) {
            q.fillStyle = colors[i % colors.length];
            q.fillRect(Math.random() * 256, Math.random() * 256, w, h);
        }
    };
}
const barkTex = paint(q => {
    const g = q.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#38231d'); g.addColorStop(.22, '#76503c');
    g.addColorStop(.48, '#4a3026'); g.addColorStop(.76, '#896047'); g.addColorStop(1, '#3a251f');
    q.fillStyle = g; q.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 150; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        q.strokeStyle = ['rgba(25,14,12,.55)','rgba(202,151,105,.28)','rgba(12,8,7,.35)'][i % 3];
        q.lineWidth = 1 + Math.random() * 3;
        q.beginPath(); q.moveTo(x, y); q.bezierCurveTo(x + 8, y + 25, x - 7, y + 52, x + 3, y + 85); q.stroke();
    }
    for (let i = 0; i < 14; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        q.strokeStyle = 'rgba(25,14,10,.6)'; q.lineWidth = 2;
        q.beginPath(); q.ellipse(x, y, 3 + Math.random() * 4, 8 + Math.random() * 8, 0, 0, Math.PI * 2); q.stroke();
    }
}, 2, 1);
const rockTex = paint(speckle('#5d5668', ['#777083', '#453f50', '#8a8194'], 1800, 9, 6), 3, 3);
const grassTex = paint(speckle('#4f8a63', ['#5d9b70', '#457a59', '#6aa878'], 2600, 3, 5), 18, 18);
const leafTex = paint(q => {
    q.fillStyle = '#315b38'; q.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 520; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        const colors = ['#477b45','#5c914d','#2d623c','#78a65a','#315b38','#a0b86a'];
        q.save(); q.translate(x, y); q.rotate(Math.random() * Math.PI);
        q.fillStyle = colors[i % colors.length];
        q.beginPath(); q.ellipse(0, 0, 3 + Math.random() * 5, 8 + Math.random() * 9, 0, 0, Math.PI * 2); q.fill();
        q.strokeStyle = 'rgba(220,235,170,.32)'; q.lineWidth = .7;
        q.beginPath(); q.moveTo(0, -7); q.lineTo(0, 7); q.stroke(); q.restore();
    }
    for (let i = 0; i < 75; i++) {
        q.fillStyle = ['#f6b4d1','#ffd9e7','#e88dbb'][i % 3];
        q.beginPath(); q.arc(Math.random()*256, Math.random()*256, 1.5 + Math.random()*2.5, 0, Math.PI*2); q.fill();
    }
}, 2, 2);
const woodTex = paint(speckle('#8a5a3c', ['#a9744c', '#6e452e'], 260, 60, 3), 1, 1);
const stoneTex = paint(q => {
    q.fillStyle = '#4d405c';
    q.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
        for (let x = -1; x < 8; x++) {
            q.fillStyle = ['#97809f', '#8d7797', '#9e86a4'][(x + y * 2 + 3) % 3];
            q.fillRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28);
        }
    }
}, 24, 3);
// Derive tangent-space normal maps from the hand-painted texture canvases.
// This adds lighting response to fine surface relief without extra polygons.
function normalFromCanvas(source, strength = 2.2, repeatX = 1, repeatY = 1) {
    const w = source.width, h = source.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    const src = ctx.getImageData(0, 0, w, h);
    const gray = new Float32Array(w * h);
    for (let i = 0; i < gray.length; i++) {
        const p = i * 4;
        gray[i] = (src.data[p] * 0.299 + src.data[p + 1] * 0.587 + src.data[p + 2] * 0.114) / 255;
    }
    const out = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const left = gray[y * w + (x + w - 1) % w];
        const right = gray[y * w + (x + 1) % w];
        const up = gray[((y + h - 1) % h) * w + x];
        const down = gray[((y + 1) % h) * w + x];
        let nx = (left - right) * strength;
        let ny = (up - down) * strength;
        const inv = 1 / Math.hypot(nx, ny, 1);
        const p = (y * w + x) * 4;
        out.data[p] = (nx * inv * 0.5 + 0.5) * 255;
        out.data[p + 1] = (ny * inv * 0.5 + 0.5) * 255;
        out.data[p + 2] = (inv * 0.5 + 0.5) * 255;
        out.data[p + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
    const normal = new T.CanvasTexture(c);
    normal.wrapS = normal.wrapT = T.RepeatWrapping;
    normal.repeat.set(repeatX, repeatY);
    normal.anisotropy = 4;
    return normal;
}
const textured = map => new T.MeshStandardMaterial({ map, roughness: 0.85 });

// Fine height variation catches side-light and stops the lawn reading as a flat plane.
const grassNoiseCanvas = document.createElement('canvas');
grassNoiseCanvas.width = grassNoiseCanvas.height = 256;
const grassNoiseCtx = grassNoiseCanvas.getContext('2d');
const grassNoise = grassNoiseCtx.createImageData(256, 256);
for (let i = 0; i < grassNoise.data.length; i += 4) {
    const v = 90 + Math.random() * 120;
    grassNoise.data[i] = grassNoise.data[i + 1] = grassNoise.data[i + 2] = v;
    grassNoise.data[i + 3] = 255;
}
grassNoiseCtx.putImageData(grassNoise, 0, 0);
const grassBump = new T.CanvasTexture(grassNoiseCanvas);
grassBump.wrapS = grassBump.wrapT = T.RepeatWrapping;
grassBump.repeat.set(18, 18);
grassBump.anisotropy = 4;

 // Build normal maps only after every source canvas has been initialized.
const barkNormal = normalFromCanvas(barkTex.image, 3.0, 2, 1);
const rockNormal = normalFromCanvas(rockTex.image, 2.0, 3, 3);
const grassNormal = normalFromCanvas(grassNoiseCanvas, 1.15, 18, 18);
const leafNormal = normalFromCanvas(leafTex.image, 1.0, 2, 2);
const woodNormal = normalFromCanvas(woodTex.image, 2.0, 1, 1);
const stoneNormal = normalFromCanvas(stoneTex.image, 2.4, 24, 3);

// Dynamic sky and atmospheric fog are color-matched by the day/night controller below.
scene.background = new T.Color(0x18213b);
scene.fog = new T.Fog(0x18213b, 75, 360);

// Gradient sky dome, color-matched to the live day/night palette in the render loop.
const skyDomeMaterial = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {
        skyTop: { value: new T.Color(0x18213b) },
        skyHorizon: { value: new T.Color(0x7b688b) },
        skyGlow: { value: new T.Color(0xf39a78) }
    },
    vertexShader: `varying float vSkyY;
        void main() {
            vSkyY = normalize(position).y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
    fragmentShader: `uniform vec3 skyTop;
        uniform vec3 skyHorizon;
        uniform vec3 skyGlow;
        varying float vSkyY;
        void main() {
            float h = clamp(vSkyY * 0.5 + 0.5, 0.0, 1.0);
            vec3 c = mix(skyHorizon, skyTop, smoothstep(0.18, 0.95, h));
            float band = exp(-pow((h - 0.48) * 8.0, 2.0));
            c = mix(c, skyGlow, band * 0.42);
            gl_FragColor = vec4(c, 1.0);
        }`
});
const skyDome = new T.Mesh(new T.SphereGeometry(390, 24, 12), skyDomeMaterial);
skyDome.frustumCulled = false;
skyDome.renderOrder = -10;
scene.add(skyDome);

// Park floor
const lawnMaterial = new T.MeshStandardMaterial({ map: grassTex, bumpMap: grassBump, bumpScale: 0.08, normalMap: grassNormal, normalScale: new T.Vector2(0.32, 0.32), roughness: 0.98 });
let floor = mesh(scene, new T.CircleGeometry(58, 120), lawnMaterial, 0, -0.2, 0);
floor.receiveShadow = true;
floor.rotation.x = -Math.PI / 2;

// Procedural outer landscape: deterministic multi-octave value noise, streamed in 32m chunks.
function hash2(ix, iz, seed = 0) {
    let n = Math.imul(ix ^ seed, 374761393) + Math.imul(iz + seed, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
const smoothNoise = (x, z, seed = 0) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = T.MathUtils.lerp(hash2(ix, iz, seed), hash2(ix + 1, iz, seed), u);
    const b = T.MathUtils.lerp(hash2(ix, iz + 1, seed), hash2(ix + 1, iz + 1, seed), u);
    return T.MathUtils.lerp(a, b, v) * 2 - 1;
};
function terrainHeight(x, z) {
    // The New Year world is one compact island; outside its shoreline is ocean.
    const r = Math.hypot(x, z);
    const beach = 52;
    if (r <= 46) return 0;
    if (r >= 55) return -2.2;
    const t = (r - 46) / 9;
    return -0.12 - 1.98 * t * t;
}
const terrainColors = [
    new T.Color(0x344f43), new T.Color(0x61734c),
    new T.Color(0x817b66), new T.Color(0xb2b5ad)
];
function buildTerrainChunk(cx, cz) {
    const group = new T.Group();
    group.position.set(cx * 32, 0, cz * 32);
    const segments = 14, positions = [], colors = [], indices = [];
    const color = new T.Color();
    for (let z = 0; z <= segments; z++) for (let x = 0; x <= segments; x++) {
        const wx = cx * 32 + (x / segments - 0.5) * 32;
        const wz = cz * 32 + (z / segments - 0.5) * 32;
        const h = terrainHeight(wx, wz);
        positions.push((x / segments - 0.5) * 32, h, (z / segments - 0.5) * 32);
        const t = T.MathUtils.clamp((h + 1.2) / 9.5, 0, 1);
        if (t < 0.42) color.copy(terrainColors[0]).lerp(terrainColors[1], t / 0.42);
        else if (t < 0.78) color.copy(terrainColors[1]).lerp(terrainColors[2], (t - 0.42) / 0.36);
        else color.copy(terrainColors[2]).lerp(terrainColors[3], (t - 0.78) / 0.22);
        colors.push(color.r, color.g, color.b);
        if (x < segments && z < segments) {
            const a = z * (segments + 1) + x, b = a + segments + 1;
            indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices); geo.computeVertexNormals();
    const ground = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    ground.receiveShadow = true; ground.castShadow = false;
    group.add(ground);

    // Chunk-local InstancedMesh batches: deterministic placement, shared materials,
    // and a 10m placement grid keep props from colliding with one another.
    const trunkGeo = new T.CylinderGeometry(0.13, 0.22, 2.25, 5);
    const crownGeo = new T.IcosahedronGeometry(1, 1);
    const rockGeo = new T.IcosahedronGeometry(0.72, 0);
    const houseGeo = new T.BoxGeometry(2.8, 2.15, 2.5);
    const roofGeo = new T.ConeGeometry(2.15, 1.35, 4);
    const doorGeo = new T.BoxGeometry(0.48, 1.25, 0.08);
    const postGeo = new T.BoxGeometry(0.16, 0.9, 0.16);
    const railGeo = new T.BoxGeometry(1, 0.12, 0.12);
    const trunkMat = new T.MeshStandardMaterial({ color: 0x65452f, roughness: 1 });
    const crownMat = new T.MeshStandardMaterial({ color: 0x527b50, roughness: 1, flatShading: true });
    const rockMat = new T.MeshStandardMaterial({ color: 0x858b91, roughness: 1, flatShading: true });
    const houseMats = [0xe6c9a8,0xc9b5df,0xe8b7c9,0xb8d3c0].map(color => new T.MeshStandardMaterial({ color, roughness: 0.92 }));
    const roofMat = new T.MeshStandardMaterial({ color: 0x744b65, roughness: 0.88, flatShading: true });
    const doorMat = new T.MeshStandardMaterial({ color: 0x493044, roughness: 0.85 });
    const fenceMat = new T.MeshStandardMaterial({ color: 0xc5a77d, roughness: 0.9 });
    const treeTrunks = new T.InstancedMesh(trunkGeo, trunkMat, 24);
    const treeCrowns = new T.InstancedMesh(crownGeo, crownMat, 24);
    const rocks = new T.InstancedMesh(rockGeo, rockMat, 36);
    const houses = new T.InstancedMesh(houseGeo, houseMats[0], 4);
    const roofs = new T.InstancedMesh(roofGeo, roofMat, 4);
    const doors = new T.InstancedMesh(doorGeo, doorMat, 4);
    const fencePosts = new T.InstancedMesh(postGeo, fenceMat, 64);
    const fenceRails = new T.InstancedMesh(railGeo, fenceMat, 128);
    const dummy = new T.Object3D();
    const counts = { trunk:0, crown:0, rock:0, house:0, post:0, rail:0 };
    const occupied = [];
    const clearSpot = (x,z,r) => occupied.every(p => Math.hypot(x-p.x,z-p.z) >= r+p.r);
    // Four candidate cells per chunk; only one prop family can claim each spot.
    for (let gz = 0; gz < 4; gz++) for (let gx = 0; gx < 4; gx++) {
        const wx = cx*32 - 12 + gx*8 + (hash2(cx*7+gx,cz*11+gz,41)-0.5)*3;
        const wz = cz*32 - 12 + gz*8 + (hash2(cx*13+gx,cz*5+gz,43)-0.5)*3;
        const radius = Math.hypot(wx,wz);
        if (radius < 66 || radius > 153) continue;
        const pick = hash2(cx*17+gx,cz*19+gz,47);
        const y = terrainHeight(wx,wz);
        const lx = wx - cx*32, lz = wz - cz*32;
        if (pick > 0.91 && counts.house < 4 && clearSpot(wx,wz,5.2)) {
            occupied.push({x:wx,z:wz,r:5.2});
            const h = counts.house++;
            dummy.position.set(lx,y+1.08,lz); dummy.rotation.set(0,hash2(gx, gz, 53)*Math.PI*2,0); dummy.scale.set(1,0.9+hash2(gx,cz,55)*0.22,1); dummy.updateMatrix(); houses.setMatrixAt(h,dummy.matrix);
            dummy.position.set(lx,y+2.75,lz); dummy.rotation.set(0,Math.PI/4+hash2(gx,cz,57)*0.2,0); dummy.scale.set(1,1,1); dummy.updateMatrix(); roofs.setMatrixAt(h,dummy.matrix);
            dummy.position.set(lx,y+0.64,lz+1.29); dummy.rotation.set(0,hash2(gx,gz,53)*Math.PI*2,0); dummy.scale.set(1,1,1); dummy.updateMatrix(); doors.setMatrixAt(h,dummy.matrix);
            // A short four-sided picket fence around the cottage; all parts are instanced.
            const fenceY=y+0.45, half=3.2, sides=[[-half,0,1,0],[half,0,1,0],[0,-half,0,1],[0,half,0,1]];
            for(const [ox,oz,axisX,axisZ] of sides){
                for(let k=0;k<5;k++){
                    if(counts.post<64){ dummy.position.set(lx+ox+(axisX?k*1.6-3.2:0),fenceY,lz+oz+(axisZ?k*1.6-3.2:0)); dummy.rotation.set(0,0,0); dummy.scale.set(1,1,1); dummy.updateMatrix(); fencePosts.setMatrixAt(counts.post++,dummy.matrix); }
                }
                for(const yy of [0.25,0.68]) if(counts.rail<128){ dummy.position.set(lx+ox+(axisX?0:0),y+yy,lz+oz); dummy.rotation.y=axisX?0:Math.PI/2; dummy.scale.set(6.4,1,1); dummy.updateMatrix(); fenceRails.setMatrixAt(counts.rail++,dummy.matrix); }
            }
        } else if (pick > 0.53 && counts.trunk < 24 && clearSpot(wx,wz,2.7)) {
            occupied.push({x:wx,z:wz,r:2.7});
            const i=counts.trunk++;
            dummy.position.set(lx,y+1.1,lz); dummy.rotation.set(0,hash2(gx,gz,61)*6,0); dummy.scale.set(0.8+pick*0.5,0.85+pick*0.35,0.8+pick*0.5); dummy.updateMatrix(); treeTrunks.setMatrixAt(i,dummy.matrix);
            dummy.position.set(lx,y+2.65,lz); dummy.rotation.set(0,hash2(gx,gz,63)*6,0); dummy.scale.set(1.0+pick*0.35,1.05+pick*0.4,0.95+pick*0.35); dummy.updateMatrix(); treeCrowns.setMatrixAt(i,dummy.matrix);
            treeCrowns.setColorAt(i,new T.Color([0x456d48,0x527e50,0x6b8955,0x3e654b][Math.floor(pick*4)]));
        } else if (counts.rock < 36 && clearSpot(wx,wz,1.5)) {
            occupied.push({x:wx,z:wz,r:1.5});
            const i=counts.rock++, size=0.55+pick*0.8;
            dummy.position.set(lx,y+size*0.32,lz); dummy.rotation.set(pick*2,hash2(gx,gz,67)*6,pick); dummy.scale.set(size*1.2,size*0.7,size); dummy.updateMatrix(); rocks.setMatrixAt(i,dummy.matrix);
        }
    }
    for(const [im,n] of [[treeTrunks,counts.trunk],[treeCrowns,counts.trunk],[rocks,counts.rock],[houses,counts.house],[roofs,counts.house],[doors,counts.house],[fencePosts,counts.post],[fenceRails,counts.rail]]){
        im.count=n; im.instanceMatrix.needsUpdate=true; im.castShadow=false; im.receiveShadow=false; group.add(im);
        if(im.instanceColor) im.instanceColor.needsUpdate=true;
    }
    return group;
}
// Keep generated chunks in a small cache. Crossing a chunk boundary now only
// creates the newly visible edge instead of rebuilding the entire 7x7 landscape.
const terrainChunks = new Map();
const terrainChunkCache = new Map();
let lastTerrainChunkX = 99999, lastTerrainChunkZ = 99999;
function refreshTerrainChunks(px = 0, pz = 0) {
    // The New Year island is hand-built; never respawn old park chunks.
    return;
    const ccx = Math.floor(px / 32), ccz = Math.floor(pz / 32);
    if (ccx === lastTerrainChunkX && ccz === lastTerrainChunkZ) return;
    lastTerrainChunkX = ccx; lastTerrainChunkZ = ccz;
    const wanted = new Set();
    for (let z = ccz - 3; z <= ccz + 3; z++) for (let x = ccx - 3; x <= ccx + 3; x++) {
        if (Math.hypot(x * 32, z * 32) > 178) continue;
        const key = x + ',' + z;
        wanted.add(key);
        let chunk = terrainChunkCache.get(key);
        if (!chunk) {
            chunk = buildTerrainChunk(x, z);
            terrainChunkCache.set(key, chunk);
        }
        if (!terrainChunks.has(key)) {
            terrainChunks.set(key, chunk);
            scene.add(chunk);
        }
    }
    for (const [key, chunk] of terrainChunks) {
        if (!wanted.has(key)) {
            scene.remove(chunk);
            terrainChunks.delete(key);
        }
    }
    // Bound memory if a player explores far beyond the original park.
    if (terrainChunkCache.size > 100) {
        for (const [key, chunk] of terrainChunkCache) {
            if (wanted.has(key) || terrainChunks.has(key)) continue;
            chunk.traverse(o => {
                if (o.geometry) o.geometry.dispose();
                if (o.material) {
                    const materials = Array.isArray(o.material) ? o.material : [o.material];
                    materials.forEach(m => m.dispose());
                }
            });
            terrainChunkCache.delete(key);
            if (terrainChunkCache.size <= 84) break;
        }
    }
}
refreshTerrainChunks();

// Calm reflective-looking water plane below the surrounding terrain.
const outerWater = new T.Mesh(new T.CircleGeometry(205, 72),
    new T.MeshStandardMaterial({ color: 0x456d87, roughness: 0.28, metalness: 0.12 }));
outerWater.rotation.x = -Math.PI / 2; outerWater.position.y = -2.1;
outerWater.receiveShadow = false; outerWater.castShadow = false; scene.add(outerWater);

// Three decorative low-poly mountain rings; no collision, no shadows, distant atmospheric colors.
function buildMountainRing(radius, count, height, seed, baseColor, snowColor) {
    const root = new T.Group();
    const base = new T.Color(baseColor), snow = new T.Color(snowColor);
    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + hash2(i, seed, 31) * 0.12;
        const r = radius + (hash2(i, seed, 32) - 0.5) * 12;
        const h = height * (0.58 + hash2(i, seed, 33) * 0.78);
        const w = 15 + hash2(i, seed, 34) * 12;
        const segments = 7, rings = 4, verts = [], cols = [], inds = [];
        for (let y = 0; y <= rings; y++) {
            const t = y / rings;
            for (let j = 0; j <= segments; j++) {
                const a = j / segments * Math.PI * 2;
                const jag = 0.82 + hash2(i * 9 + j, seed + y, 35) * 0.36;
                const rr = w * (1 - t * 0.92) * jag;
                verts.push(Math.cos(a) * rr, t * h, Math.sin(a) * rr);
                const c = base.clone().lerp(snow, T.MathUtils.smoothstep(t, 0.72 + hash2(i, j, 37) * 0.08, 0.93));
                cols.push(c.r, c.g, c.b);
                if (y < rings && j < segments) {
                    const a0 = y * (segments + 1) + j, b0 = a0 + segments + 1;
                    inds.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
                }
            }
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
        geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
        geo.setIndex(inds); geo.computeVertexNormals();
        const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: true });
        const peak = new T.Mesh(geo, mat);
        peak.position.set(Math.cos(angle) * r, -1.8, Math.sin(angle) * r);
        peak.rotation.y = -angle; peak.castShadow = false; peak.receiveShadow = false;
        root.add(peak);
    }
    scene.add(root); return root;
}
buildMountainRing(172, 30, 34, 101, 0x52634f, 0xdce8ed);
buildMountainRing(215, 36, 42, 202, 0x657f9a, 0xe3edf5);
buildMountainRing(258, 42, 51, 303, 0x8daac3, 0xf0f5fb);
cam.far = 420;
cam.updateProjectionMatrix();

let ringMaterial = textured(stoneTex);
ringMaterial.normalMap = stoneNormal;
ringMaterial.normalScale.set(0.65, 0.65);
let ring = mesh(scene, new T.RingGeometry(10, 13, 80), ringMaterial, 0, 0.03, 0);
ring.rotation.x = -Math.PI / 2;

// Mature park trees: tall trunks, forked limbs and broad layered foliage.
const treeCanopies = [];
const bark = new T.MeshStandardMaterial({ map: barkTex, normalMap: barkNormal, normalScale: new T.Vector2(0.8, 0.8), roughness: 0.92 });
const leafMats = [0x477b45, 0x5d914d, 0x3d7045, 0x719b57, 0x557c4b].map(color =>
    new T.MeshStandardMaterial({ color, map: leafTex, normalMap: leafNormal, normalScale: new T.Vector2(0.22, 0.22), roughness: 0.96, metalness: 0.0 })
);
const canopyGeo = new T.IcosahedronGeometry(1, 2);
for (let i = 0; i < 36; i++) {
    const angle = i * 2.399963;
    const radius = 20 + (i % 5) * 4.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (Math.hypot(x, z + 22) < 12 || Math.hypot(x + 19, z + 17) < 11 ||
        Math.hypot(x - 18, z + 18) < 10 || Math.hypot(x, z - 20) < 10) continue;

    const root = new T.Group();
    root.position.set(x, 0, z);
    const scale = 1.48 + Math.random() * 0.48;
    root.scale.setScalar(scale);
    scene.add(root);

    const trunkHeight = 6.2 + Math.random() * 2.1;
    mesh(root, new T.CylinderGeometry(0.32, 0.62, trunkHeight, 14), bark, 0, trunkHeight / 2, 0);
    // Exposed roots blend the trunk into the lawn.
    for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 2 / 5;
        const rootLimb = mesh(root, new T.CylinderGeometry(0.08, 0.23, 1.25, 8), bark,
            Math.cos(a) * 0.48, 0.18, Math.sin(a) * 0.48);
        rootLimb.rotation.z = Math.cos(a) * 0.72;
        rootLimb.rotation.x = Math.sin(a) * 0.72;
    }

    const canopy = new T.Group();
    canopy.position.y = trunkHeight * 0.72;
    root.add(canopy);
    const branchCount = 8 + (i % 4);
    for (let k = 0; k < branchCount; k++) {
        const a = k / branchCount * Math.PI * 2 + i * 0.31;
        const start = new T.Vector3(0, 0.1 + (k % 3) * 0.24, 0);
        const end = new T.Vector3(Math.cos(a) * (2.0 + (k % 2) * 0.55), 1.35 + (k % 3) * 0.35, Math.sin(a) * (2.0 + (k % 2) * 0.55));
        const branch = mesh(canopy, new T.CylinderGeometry(0.07, 0.16, start.distanceTo(end), 8), bark, 0, 0, 0);
        branch.position.copy(start).add(end).multiplyScalar(0.5);
        branch.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
    }

    // Overlapping crown masses create a wide, irregular natural canopy.
    const clusters = 24 + (i % 9);
    for (let k = 0; k < clusters; k++) {
        const a = k * 2.399 + i * 0.7;
        const ring = k % 3;
        const spread = ring === 0 ? 1.25 : ring === 1 ? 2.45 : 3.15;
        const cluster = mesh(
            canopy, canopyGeo, leafMats[(i + k) % leafMats.length],
            Math.cos(a) * spread + (Math.random() - 0.5) * 0.55,
            1.0 + Math.random() * 2.1 + (ring === 0 ? 0.5 : 0),
            Math.sin(a) * spread + (Math.random() - 0.5) * 0.55
        );
        const size = 1.55 + Math.random() * 0.82;
        cluster.scale.set(size * (0.95 + Math.random() * 0.35), size * (0.72 + Math.random() * 0.28), size * (0.95 + Math.random() * 0.35));
    }
    treeCanopies.push({ canopy, phase: i * 0.73, amount: 0.008 + Math.random() * 0.008 });
}
// Dense, varied grass blades: one instanced draw keeps the detail affordable on phones.
const grassBladeGeo = new T.PlaneGeometry(0.16, 0.62, 1, 2);
grassBladeGeo.translate(0, 0.31, 0);
const grassBladeMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 1,
    metalness: 0
});
const grassBlades = new T.InstancedMesh(grassBladeGeo, grassBladeMat, mobileQuality ? 1500 : 2600);
grassBlades.frustumCulled = false;
const grassDummy = new T.Object3D();
const grassPalette = [0x416f50, 0x527f55, 0x668b5a, 0x345d49, 0x78945c].map(c => new T.Color(c));
let grassCount = 0;
for (let i = 0; i < (mobileQuality ? 1500 : 2600); i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 14 + Math.random() * 40;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // Keep the grass clear of the main attractions, paths and picnic/gazebo areas.
    if (Math.hypot(x + 19, z + 17) < 9 ||
        Math.hypot(x - 18, z + 18) < 10 ||
        Math.hypot(x, z - 20) < 9 ||
        Math.hypot(x, z) < 14 ||
        Math.hypot(x - 9, z - 9) < 4 ||
        Math.hypot(x + 11, z - 9) < 4) continue;
    grassDummy.position.set(x, 0.02, z);
    grassDummy.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 0.22);
    const h = 0.55 + Math.random() * 0.65;
    grassDummy.scale.set(0.7 + Math.random() * 0.7, h, 0.7);
    grassDummy.updateMatrix();
    grassBlades.setMatrixAt(grassCount, grassDummy.matrix);
    grassBlades.setColorAt(grassCount, grassPalette[Math.floor(Math.random() * grassPalette.length)]);
    grassCount++;
}
grassBlades.count = grassCount;
grassBlades.instanceMatrix.needsUpdate = true;
if (grassBlades.instanceColor) grassBlades.instanceColor.needsUpdate = true;
scene.add(grassBlades);

// Player character
const DEFAULT_CHARACTER = {accessory:'None',skin:'#f2c29b',face:'Round',hair:'Spiky',hairColor:'#4a2c20',eyes:'Normal',eyeColor:'#3a2418',top:'Hoodie',topColor:'#4a6cf7',bottom:'Pants',bottomColor:'#34385e',shoeColor:'#ff7eb6'};
let characterConfig = {...DEFAULT_CHARACTER};
try { characterConfig = {...DEFAULT_CHARACTER, ...JSON.parse(localStorage.getItem('dreamlandChar') || '{}')}; } catch {}
function readCharacterStudio() {
    const get = (id, fallback) => $(id)?.value || fallback;
    return { accessory:get('charAccessory',characterConfig.accessory || 'None'), skin:get('charSkin',characterConfig.skin), face:get('charFace',characterConfig.face), hair:get('charHair',characterConfig.hair),
      hairColor:get('charHairColor',characterConfig.hairColor), eyes:get('charEyes',characterConfig.eyes), eyeColor:get('charEyeColor',characterConfig.eyeColor),
      top:get('charTop',characterConfig.top), topColor:get('charTopColor',characterConfig.topColor), bottom:get('charBottom',characterConfig.bottom),
      bottomColor:get('charBottomColor',characterConfig.bottomColor), shoeColor:get('charShoeColor',characterConfig.shoeColor) };
}
function loadCharacterStudio() {
    const map={charAccessory:'accessory',charHair:'hair',charFace:'face',charEyes:'eyes',charTop:'top',charBottom:'bottom',charSkin:'skin',charHairColor:'hairColor',charEyeColor:'eyeColor',charTopColor:'topColor',charBottomColor:'bottomColor',charShoeColor:'shoeColor'};
    for(const [id,key] of Object.entries(map)) if($(id)) $(id).value=characterConfig[key];
}
function avatar(name, look, custom = {}) {
    const cfg = { ...DEFAULT_CHARACTER, ...(custom && typeof custom === 'object' ? custom : {}) };
    const girl = look === 'girl';
    const g = new T.Group();
    const limbs = [];
    const legLimbs = [];
    const armLimbs = [];
    const materials = [];
    const material = (color, roughness = 0.78, metalness = 0) => {
        const m = new T.MeshStandardMaterial({ color, roughness, metalness });
        materials.push(m);
        return m;
    };
    const skin = material(cfg.skin || '#f2c29b');
    const hairMat = material(cfg.hairColor || (girl ? '#34202b' : '#201b2b'), 0.9);
    const topMat = material(cfg.topColor || (girl ? '#9d477d' : '#345f9f'), 0.76);
    const shirtMat = material('#fff2e8', 0.82);
    const pantsMat = material(cfg.bottomColor || (girl ? '#342b4e' : '#26344c'), 0.86);
    const shoeMat = material(cfg.shoeColor || '#171827', 0.55);
    const trimMat = material('#f5c66b', 0.3, 0.62);
    const whiteMat = material('#ffffff', 0.3);
    const irisMat = material(cfg.eyeColor || (girl ? '#563b32' : '#4b6d8c'), 0.3);
    const darkMat = material('#241c27', 0.7);
    const pinkMat = material('#ff8fb9', 0.5);
    const add = (parent, geo, mat, x=0, y=0, z=0) => {
        const o = new T.Mesh(geo, mat);
        o.position.set(x,y,z);
        o.castShadow = true;
        o.receiveShadow = false;
        parent.add(o);
        return o;
    };
    const sphere = (parent,x,y,z,r,mat,sx=1,sy=1,sz=1) => {
        const o=add(parent,new T.SphereGeometry(r,16,12),mat,x,y,z);
        o.scale.set(sx,sy,sz);
        return o;
    };
    const capsule = (parent,mat,r,length,x,y,z) =>
        add(parent,new T.CapsuleGeometry(r,length,4,8),mat,x,y,z);

    // Body and outfit are built from separate pieces so each studio choice
    // changes the actual silhouette instead of only changing a colour.
    const torso = new T.Group();
    g.add(torso);
    add(torso,new T.CylinderGeometry(0.115,0.14,0.25,12),skin,0,1.39,0);
    if (cfg.top === 'Hoodie') {
        const hoodie=add(torso,new T.CapsuleGeometry(0.34,0.48,6,12),topMat,0,0.99,0);
        hoodie.scale.set(1,1,0.9);
        sphere(torso,0,1.34,-0.18,0.205,topMat,1,0.8,0.8);
        add(torso,new T.CylinderGeometry(0.012,0.012,0.28,6),shirtMat,0,0.88,0.29);
    } else if (cfg.top === 'T-shirt') {
        add(torso,new T.CapsuleGeometry(0.31,0.48,6,12),topMat,0,0.99,0);
        add(torso,new T.CapsuleGeometry(0.16,0.42,5,10),shirtMat,0,1.0,0.17);
    } else {
        add(torso,new T.CapsuleGeometry(0.34,0.48,6,12),topMat,0,0.99,0);
        add(torso,new T.CapsuleGeometry(0.17,0.43,5,10),shirtMat,0,1.0,0.19);
        for (const side of [-1,1]) {
            const lapel=add(torso,new T.BoxGeometry(0.13,0.44,0.045),shirtMat,side*0.13,1.12,0.285);
            lapel.rotation.z=side*-0.27;
        }
        for(let i=0;i<3;i++) sphere(torso,0,0.84+i*0.14,0.305,0.018,trimMat);
    }

    // Bottom choices: trousers, shorts, or a flared skirt.
    add(torso,new T.CylinderGeometry(0.245,0.255,0.13,16),pantsMat,0,0.64,0);
    if (cfg.bottom === 'Skirt') {
        add(torso,new T.CylinderGeometry(0.22,0.43,0.42,16),pantsMat,0,0.39,0);
    } else {
        for(const side of [-1,1]) {
            const legPivot=new T.Group();
            legPivot.position.set(side*0.16,0.59,0);
            torso.add(legPivot);
            if(cfg.bottom==='Shorts') {
                add(legPivot,new T.CylinderGeometry(0.135,0.13,0.23,12),pantsMat,0,-0.12,0);
                capsule(legPivot,skin,0.105,0.32,0,-0.39,0);
            } else {
                capsule(legPivot,pantsMat,0.125,0.48,0,-0.28,0);
            }
            add(legPivot,new T.BoxGeometry(0.25,0.15,0.39),shoeMat,0,-0.57,0.09);
            sphere(legPivot,0,-0.54,0.29,0.027,trimMat);
            limbs.push([legPivot,side]);
            legLimbs.push(legPivot);
        }
    }

    // Head, scaled face, ears and selectable hairstyle.
    const head = new T.Group();
    head.position.y=1.72;
    g.add(head);
    const faceScale = cfg.face==='Oval' ? [0.92,1.12,0.95] : cfg.face==='Wide' ? [1.12,0.94,0.98] : [1,1,1];
    const face=sphere(head,0,0,0,0.34,skin,...faceScale);
    for(const side of [-1,1]) {
        sphere(head,side*0.32,-0.015,0,0.09,skin);
        sphere(head,side*0.32,-0.015,0.045,0.043,pinkMat);
    }
    const hairType=cfg.hair || 'Spiky';
    if(hairType!=='None') {
        // Back hair first, then a cap that follows the head contour.
        if(hairType==='Long') {
            capsule(head,hairMat,0.12,0.68,-0.27,-0.37,-0.08);
            capsule(head,hairMat,0.12,0.68,0.27,-0.37,-0.08);
        }
        const cap=add(head,new T.SphereGeometry(0.355,20,14,0,Math.PI*2,0,Math.PI*0.57),hairMat,0,0.045,-0.015);
        cap.scale.set(faceScale[0]*1.03,1.02,1);
        if(hairType==='Spiky') {
            for(let i=-2;i<=2;i++){
                const spike=add(head,new T.ConeGeometry(0.09,0.25,7),hairMat,i*0.13,0.31-Math.abs(i)*0.025,0.015);
                spike.rotation.z=-i*0.24;
            }
        } else if(hairType==='Bun') {
            sphere(head,0,0.39,-0.13,0.17,hairMat,1,0.9,1);
        } else if(hairType==='Ponytail') {
            const tail=capsule(head,hairMat,0.105,0.43,0,-0.12,-0.39);
            tail.rotation.x=-0.35;
            sphere(head,0,0.22,-0.17,0.105,pinkMat);
        } else if(hairType==='Long') {
            for(const side of [-1,1]) capsule(head,hairMat,0.105,0.54,side*0.31,-0.22,-0.03);
        } else if(hairType==='Short') {
            for(let i=-1;i<=1;i++) {
                const lock=capsule(head,hairMat,0.07,0.16,i*0.15,0.19,0.19);
                lock.rotation.z=-i*0.18;
            }
        } else {
            for(let i=-2;i<=2;i++) {
                const lock=capsule(head,hairMat,0.07,0.17,i*0.13,0.20-Math.abs(i)*0.025,0.22);
                lock.rotation.z=-i*0.16;
            }
        }
    }

    // Expression variants with properly placed pupils and highlights.
    for(const side of [-1,1]) {
        const eyeX=side*0.125;
        if(cfg.eyes==='Happy') {
            const arc=add(head,new T.TorusGeometry(0.058,0.012,6,14,Math.PI),darkMat,eyeX,-0.015,0.294);
            arc.rotation.z=Math.PI;
        } else {
            const eyeRadius=cfg.eyes==='Big'?0.088:0.067;
            sphere(head,eyeX,-0.015,0.292,eyeRadius,whiteMat,1,1.12,0.48);
            sphere(head,eyeX,-0.018,0.332,eyeRadius*0.61,irisMat,1,1.08,0.5);
            sphere(head,eyeX,-0.018,0.354,eyeRadius*0.31,darkMat,1,1,0.5);
            sphere(head,eyeX+0.018,0.012,0.37,0.014,whiteMat);
        }
        const brow= capsule(head,hairMat,0.018,0.095,eyeX,0.105,0.285);
        brow.rotation.z=side*0.12;
    }
    sphere(head,0,-0.105,0.31,0.035,skin);
    const smile=add(head,new T.TorusGeometry(0.055,0.009,5,14,Math.PI),darkMat,0,-0.16,0.30);
    smile.rotation.z=Math.PI;

    // Arms are shoulder pivots with the sleeve and hand attached, so the walk
    // cycle no longer rotates detached arm meshes around their own centres.
    for(const side of [-1,1]) {
        const arm=new T.Group();
        arm.position.set(side*0.31,1.25,0);
        torso.add(arm);
        const sleeveLength=cfg.top==='T-shirt'?0.2:0.43;
        capsule(arm,topMat,0.085,sleeveLength,side*0.06,-sleeveLength*0.45,0);
        capsule(arm,skin,0.073,0.29,side*0.14,-0.47,0);
        sphere(arm,side*0.14,-0.66,0.015,0.085,skin);
        for(let finger=0;finger<4;finger++) {
            // Keep all four fingers centred across the palm, mirrored on each hand.
            const spread = (finger - 1.5) * 0.045;
            const f=capsule(arm,skin,0.016,0.075,side*(0.14 + spread),-0.755,0.055);
            f.rotation.z=side * (spread * 1.8);
        }
        // Thumb branches outward from the side of the palm instead of crossing it.
        const thumb=capsule(arm,skin,0.019,0.07,side*0.245,-0.685,0.075);
        thumb.rotation.z=side*-0.65;
        arm.rotation.z=side*0.08;
        limbs.push([arm,-side]);
        armLimbs.push(arm);
    }

    // Optional character-studio accessories, attached to the head so they follow animation.
    if (cfg.accessory === 'Glasses') {
        const frameMat = material('#24172f', 0.35, 0.35);
        for (const side of [-1, 1]) {
            const lens = add(head, new T.TorusGeometry(0.105, 0.012, 6, 20), frameMat, side * 0.13, -0.005, 0.315);
            lens.scale.set(1.08, 0.88, 0.55);
        }
        add(head, new T.BoxGeometry(0.08, 0.018, 0.018), frameMat, 0, 0, 0.325);
    } else if (cfg.accessory === 'Crown') {
        const crownMat = material('#ffd166', 0.28, 0.58);
        const base = add(head, new T.CylinderGeometry(0.19, 0.2, 0.075, 8), crownMat, 0, 0.34, -0.015);
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const point = add(head, new T.ConeGeometry(0.055, 0.18, 5), crownMat, Math.cos(a) * 0.15, 0.44, Math.sin(a) * 0.12 - 0.015);
            point.rotation.z = -Math.cos(a) * 0.18;
        }
        sphere(head, 0, 0.4, 0.19, 0.045, pinkMat);
    } else if (cfg.accessory === 'Flower') {
        const petalMat = material('#ff9fcf', 0.48);
        for (let i = 0; i < 5; i++) {
            const a = i * Math.PI * 2 / 5;
            sphere(head, 0.27 + Math.cos(a) * 0.07, 0.23 + Math.sin(a) * 0.07, 0.12, 0.075, petalMat, 0.8, 1, 0.55);
        }
        sphere(head, 0.27, 0.23, 0.19, 0.045, trimMat);
    }

    // Small heart badge and readable player nameplate.
    sphere(torso,0.22,1.17,0.29,0.05,material('#ff79b5',0.45));
    const labelCanvas=document.createElement('canvas');
    labelCanvas.width=512; labelCanvas.height=128;
    const ctx=labelCanvas.getContext('2d');
    ctx.fillStyle='rgba(18,12,34,.78)';
    ctx.beginPath();
    if(ctx.roundRect) ctx.roundRect(20,12,472,104,48); else ctx.rect(20,12,472,104);
    ctx.fill();
    ctx.strokeStyle='rgba(255,215,235,.9)'; ctx.lineWidth=5; ctx.stroke();
    ctx.fillStyle='#fff0f7'; ctx.font='bold 46px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(name||'Player').slice(0,18),256,65);
    const labelTexture=new T.CanvasTexture(labelCanvas);
    const label=new T.Sprite(new T.SpriteMaterial({map:labelTexture,transparent:true,depthWrite:false}));
    label.position.set(0,2.58,0); label.scale.set(2.15,0.54,1); g.add(label);

    g.userData.name=name;
    g.userData.look=look;
    g.userData.character=cfg;
    g.userData.limbs=limbs.map(([part,side])=>[part,side,part.rotation.x]);
    g.userData.legLimbs=legLimbs;
    g.userData.armLimbs=armLimbs;
    g.userData.dispose=()=>{
        g.traverse(o=>{ if(o.isMesh){ o.geometry?.dispose(); } });
        materials.forEach(m=>m.dispose());
        labelTexture.dispose();
    };
    scene.add(g);
    return g;
}
const metal = c => new T.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.65 });
const steel = metal(0xd8d0e8);
function beam(g, from, to, r, mat) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to);
    const o = mesh(g, new T.CylinderGeometry(r, r, a.distanceTo(b), 10), mat, 0, 0, 0);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
    return o;
}

// Ferris wheel
function buildWheel() {
    const g = new T.Group();
    g.position.set(-19, 0, -17);
    scene.add(g);
    for (const z of [-0.9, 0.9]) {
        for (const x of [-2.6, 2.6]) beam(g, [x, 0, z * 1.6], [0, 6.2, z], 0.17, steel);
    }
    beam(g, [0, 6.2, -1], [0, 6.2, 1], 0.3, gold);
    const w = new T.Group();
    w.position.y = 6.2;
    g.add(w);
    for (const z of [-0.6, 0.6]) {
        mesh(w, new T.TorusGeometry(5.2, 0.1, 10, 90), metal(0xff8fcf), 0, 0, z);
        mesh(w, new T.TorusGeometry(3.4, 0.05, 8, 72), steel, 0, 0, z);
        for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6;
            beam(w, [0, 0, z], [Math.cos(a) * 5.2, Math.sin(a) * 5.2, z], 0.045, steel);
        }
    }
    for (let i = 0; i < 48; i++) {
        const a = i * Math.PI / 24;
        ball(w, Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0.72, 0.07, new T.MeshBasicMaterial({ color: 0xffe2a0 }));
    }
    for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const c = new T.Group();
        c.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0);
        const paintMat = metal([0xff6fae, 0x7f8cff, 0xffc46b][i % 3]);
        beam(c, [0, 0, 0], [0, -0.35, 0], 0.04, steel);
        mesh(c, new T.SphereGeometry(0.62, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), paintMat, 0, -0.75, 0);
        mesh(c, new T.ConeGeometry(0.72, 0.35, 24), paintMat, 0, -0.25, 0);
        for (const px of [-0.45, 0.45]) beam(c, [px, -0.75, 0.3], [px, -0.35, 0.3], 0.03, gold);
        w.add(c);
    }
    return w;
}
const wheel = buildWheel();

// Roller coaster with twin rails, sleepers and supports.
const coaster = new T.Group();
coaster.position.set(18, 0, -18);
scene.add(coaster);
const pts = [];
for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    pts.push(new T.Vector3(Math.cos(a) * 7, 2.6 + Math.sin(a * 2) * 1.6, Math.sin(a) * 5));
}
const curve = new T.CatmullRomCurve3(pts, true);
const rail = side => new T.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => {
    const t = i / 80, p = curve.getPointAt(t), d = curve.getTangentAt(t);
    return p.add(new T.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(side * 0.42));
}), true);
for (const side of [-1, 1]) mesh(coaster, new T.TubeGeometry(rail(side), 220, 0.08, 8, true), metal(0xff6fae), 0, 0, 0);
for (let i = 0; i < 70; i++) {
    const t = i / 70, p = curve.getPointAt(t), d = curve.getTangentAt(t);
    const side = new T.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(0.48);
    beam(coaster, p.clone().sub(side).toArray(), p.clone().add(side).toArray(), 0.04, steel);
    if (i % 5 === 0) beam(coaster, [p.x, 0, p.z], [p.x, p.y - 0.05, p.z], 0.09, steel);
}
const cart = new T.Group();
const car = mesh(cart, new T.CapsuleGeometry(0.42, 0.8, 8, 20), metal(0x7f6bff), 0, 0.3, 0);
car.rotation.x = Math.PI / 2;
car.scale.z = 0.7;
for (const x of [-0.42, 0.42]) {
    for (const z of [-0.45, 0.45]) ball(cart, x, 0.05, z, 0.14, dark);
}
coaster.add(cart);

// Carousel with striped canopy and horses.
const carousel = new T.Group();
carousel.position.set(0, 0, 20);
scene.add(carousel);
cyl(carousel, 0, 0.3, 0, 5, 0.6, textured(woodTex));
cyl(carousel, 0, 3, 0, 0.5, 5, metal(0xffd39a));
const stripes = paint(q => {
    for (let i = 0; i < 16; i++) {
        q.fillStyle = i % 2 ? '#ff7ab8' : '#fff0f7';
        q.fillRect(i * 16, 0, 16, 256);
    }
}, 1, 1);
const roof = mesh(carousel, new T.ConeGeometry(5.4, 2, 48), textured(stripes), 0, 6, 0);
const horses = [];
const coat = M(0xfff4f8);
for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const pole = new T.Group();
    pole.position.set(Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5);
    pole.rotation.y = -a;
    carousel.add(pole);
    beam(pole, [0, 0.5, 0], [0, 5.1, 0], 0.05, metal(0xffd39a));
    const horse = new T.Group();
    horse.position.y = 1.4;
    pole.add(horse);
    mesh(horse, new T.CapsuleGeometry(0.3, 0.7, 8, 16), coat, 0, 0, 0).rotation.x = Math.PI / 2;
    beam(horse, [0, 0.05, 0.4], [0, 0.65, 0.7], 0.15, coat);
    mesh(horse, new T.CapsuleGeometry(0.15, 0.25, 6, 12), coat, 0, 0.7, 0.85).rotation.x = 1.9;
    for (const x of [-0.18, 0.18]) {
        beam(horse, [x, -0.15, 0.4], [x, -0.75, 0.55], 0.065, coat);
        beam(horse, [x, -0.15, -0.4], [x, -0.75, -0.55], 0.065, coat);
    }
    beam(horse, [0, 0.1, -0.6], [0, -0.35, -0.9], 0.09, pink);
    beam(horse, [0, 0.3, 0.45], [0, 0.8, 0.68], 0.08, pink);
    horses.push(horse);
}

// Arcade machines
function arcade(x, z, color, label) {
    let g = new T.Group();
    g.position.set(x, 0, z);
    scene.add(g);

    box(g, 0, 1.1, 0, 1.5, 2.2, 1, M(color));
    box(g, 0, 1.6, 0.53, 1.1, 0.7, 0.04, dark);

    ball(g, -0.3, 0.5, 0.6, 0.12, pink);
    ball(g, 0.3, 0.5, 0.6, 0.12, purple);

    let c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;

    let q = c.getContext('2d');
    q.fillStyle = 'white';
    q.font = 'bold 25px Arial';
    q.textAlign = 'center';
    q.fillText(label, 128, 42);

    mesh(
        g,
        new T.PlaneGeometry(1.1, 0.28),
        new T.MeshBasicMaterial({
            map: new T.CanvasTexture(c),
            transparent: true
        }),
        0,
        2,
        0.54
    );
}

// Compact arcade nook beside the east promenade: three cabinets with room to approach.
arcade(27, 5, 0x5356a4, 'HOOPS');
arcade(31, 5, 0x9e5b87, 'CLAW');

// A separate, unmistakable two-person Love Test cabinet.
function buildLoveTestMachine(x, z) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    const cabinet = new T.MeshStandardMaterial({color:0x8d367e, roughness:.38, metalness:.22});
    const trim = new T.MeshStandardMaterial({color:0xffc2e5, emissive:0xff4fae, emissiveIntensity:.55, metalness:.45, roughness:.28});
    const screen = new T.MeshBasicMaterial({color:0x250d3d});
    box(g,0,1.12,0,1.75,2.24,1.05,cabinet);
    box(g,0,1.63,.56,1.38,.82,.055,screen);
    box(g,0,2.12,.59,1.42,.07,.06,trim);
    const heartShape = new T.Shape();
    heartShape.moveTo(0,-.22); heartShape.bezierCurveTo(-.5,.15,-.4,.55,0,.34);
    heartShape.bezierCurveTo(.4,.55,.5,.15,0,-.22);
    const heart = new T.Mesh(new T.ShapeGeometry(heartShape),new T.MeshBasicMaterial({color:0xff6fb8,side:T.DoubleSide}));
    heart.position.set(0,1.68,.61); heart.scale.set(.72,.72,1); g.add(heart);
    for(let i=0;i<5;i++){
        const led=new T.Mesh(new T.SphereGeometry(.065,8,6),new T.MeshBasicMaterial({color:[0xff77bd,0xffb4dc,0xffe2f1][i%3],emissive:0xff4fae,emissiveIntensity:.65}));
        led.position.set(-.48+i*.24,2.23,.62); g.add(led);
    }
    box(g,-.35,.48,.58,.28,.12,.18,trim);
    box(g,.35,.48,.58,.28,.12,.18,trim);
    const halo=new T.Mesh(new T.TorusGeometry(.56,.055,8,36),new T.MeshBasicMaterial({color:0xff8acb,emissive:0xff4fae,emissiveIntensity:.8}));
    halo.position.set(0,2.67,.05); g.add(halo);
    const topper=new T.Mesh(new T.SphereGeometry(.2,16,12),new T.MeshBasicMaterial({color:0xff9dce,emissive:0xff4fae,emissiveIntensity:1.1}));
    topper.scale.set(1,1.2,.55); topper.position.set(0,2.68,.05); g.add(topper);
    return g;
}
buildLoveTestMachine(23, 5);

// Park lights
for (let i = 0; i < 12; i++) {
    let a = i * Math.PI / 6;
    let x = Math.cos(a) * 11.5;
    let z = Math.sin(a) * 11.5;

    cyl(scene, x, 0.8, z, 0.06, 1.6, dark);
    ball(scene, x, 1.7, z, 0.22, i % 2 ? pink : purple);
}

// Signs
function sign(txt, x, z) {
    let c = document.createElement('canvas');
    c.width = 512;
    c.height = 100;

    let q = c.getContext('2d');
    q.fillStyle = '#ffe0f4';
    q.font = 'bold 52px Georgia';
    q.textAlign = 'center';
    q.fillText(txt, 256, 68);

    let o = mesh(
        scene,
        new T.PlaneGeometry(5, 1),
        new T.MeshBasicMaterial({
            map: new T.CanvasTexture(c),
            transparent: true
        }),
        x,
        3,
        z
    );

    o.rotation.y = x > 0 ? -0.3 : 0;
}


sign('MOON GARDEN', -27, 13);

// Replace the previous park completely: only the sky and lighting survive.
for (const child of [...scene.children]) {
    if (child === skyDome || child.isLight) continue;
    scene.remove(child);
}
// A single island with a sandy shoreline and open ocean on every side.
const islandLand = new T.Mesh(
    new T.CircleGeometry(53, 128),
    new T.MeshStandardMaterial({ color: 0x477b55, map: grassTex, bumpMap: grassBump, bumpScale: 0.035, roughness: 0.96 })
);
islandLand.rotation.x = -Math.PI / 2;
islandLand.position.y = -0.04;
islandLand.receiveShadow = true;
scene.add(islandLand);
const islandBeach = new T.Mesh(
    new T.RingGeometry(46, 57, 128),
    new T.MeshStandardMaterial({ color: 0xd8bd8c, roughness: 0.98 })
);
islandBeach.rotation.x = -Math.PI / 2;
islandBeach.position.y = -0.24;
scene.add(islandBeach);
const islandOcean = new T.Mesh(
    new T.CircleGeometry(900, 96),
    new T.MeshStandardMaterial({ color: 0x123c5b, roughness: 0.24, metalness: 0.18 })
);
islandOcean.rotation.x = -Math.PI / 2;
islandOcean.position.y = -1.65;
islandOcean.receiveShadow = false;
scene.add(islandOcean);
// Thin moonlit wave rings around the shore.
for (let i = 0; i < 3; i++) {
    const wave = new T.Mesh(
        new T.TorusGeometry(58.2 + i * 1.9, 0.09, 5, 128),
        new T.MeshBasicMaterial({ color: 0x78c9ed, transparent: true, opacity: 0.28 - i * 0.06 })
    );
    wave.rotation.x = Math.PI / 2;
    wave.position.y = -1.45 + i * 0.015;
    scene.add(wave);
}
// Moon and stars remain visible above the surrounding ocean.
const islandMoon = new T.Mesh(new T.SphereGeometry(5.2, 24, 18), new T.MeshBasicMaterial({ color: 0xffedcf }));
islandMoon.position.set(75, 58, -125);
scene.add(islandMoon);
const islandMoonGlow = new T.PointLight(0x9fcfff, 2.5, 260);
islandMoonGlow.position.copy(islandMoon.position);
scene.add(islandMoonGlow);
const islandStarsPos = [];
for (let i = 0; i < 420; i++) {
    const a = Math.random() * Math.PI * 2;
    const y = 28 + Math.random() * 105;
    const r = 170 + Math.random() * 560;
    islandStarsPos.push(Math.cos(a) * r, y, Math.sin(a) * r);
}
const islandStarsGeo = new T.BufferGeometry();
islandStarsGeo.setAttribute('position', new T.Float32BufferAttribute(islandStarsPos, 3));
const islandStars = new T.Points(islandStarsGeo, new T.PointsMaterial({ color: 0xe7eaff, size: 1.25, sizeAttenuation: false }));
scene.add(islandStars);

// New Year island centerpiece: entrance arch, glowing heart stage, couple swing,
// letter table and a small moonlit ship dock. Keep meshes low-poly for phones.
function canvasSign(text, width=2048, height=512, color='#fff3fb') {
    const c=document.createElement('canvas'); c.width=width; c.height=height;
    const q=c.getContext('2d');
    q.fillStyle='rgba(22,9,38,.88)'; q.fillRect(0,0,width,height);
    q.strokeStyle='#ffd0ec'; q.lineWidth=12; q.strokeRect(12,12,width-24,height-24);
    q.shadowColor='#ff4db8'; q.shadowBlur=48; q.fillStyle=color;
    q.font='900 150px Georgia'; q.textAlign='center'; q.textBaseline='middle';
    q.fillText(text,width/2,height/2);
    const tex=new T.CanvasTexture(c); tex.colorSpace=T.SRGBColorSpace; tex.magFilter=T.LinearFilter; tex.minFilter=T.LinearFilter; tex.generateMipmaps=false; tex.anisotropy=ren.capabilities.getMaxAnisotropy();
    return new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,toneMapped:false});
}
function newYearGate(){
    const g=new T.Group(); g.position.set(0,0,-7.5); scene.add(g);
    const frame=metal(0xd99acb), glowMat=new T.MeshStandardMaterial({color:0xffb5e1,emissive:0xff4fb8,emissiveIntensity:1.7});
    beam(g,[-4.2,0,0],[-4.2,4.6,0],.24,frame);
    beam(g,[4.2,0,0],[4.2,4.6,0],.24,frame);
    beam(g,[-4.2,4.6,0],[4.2,4.6,0],.28,frame);
    const arch=new T.Mesh(new T.TorusGeometry(3.5,.12,8,64,Math.PI),glowMat);
    arch.position.set(0,4.6,.08); arch.rotation.z=Math.PI; g.add(arch);
    const signGlow=new T.Mesh(new T.PlaneGeometry(7.5,1.35),new T.MeshBasicMaterial({color:0xff55bd,transparent:true,opacity:.2,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));
    signGlow.position.set(0,3.65,.12); g.add(signGlow);
    const signMesh=new T.Mesh(new T.PlaneGeometry(7.2,1.15),canvasSign('WELCOME HINDU & SHIVUU'));
    signMesh.position.set(0,3.65,.18); g.add(signMesh);
    for(let i=0;i<18;i++){const a=i/18*Math.PI*2; const bulb=ball(g,Math.cos(a)*4.45,3.6+Math.sin(a)*2.2,.2,.075,glowMat);}
    return g;
}
const newYearGateGroup = newYearGate();

// Offshore spawn deck sits fully beyond the island shoreline. A short
// timber connector joins it to the island; there is no sign beside spawn.
const arrivalDeck = new T.Group();
arrivalDeck.position.set(-64.5,0.12,0);
scene.add(arrivalDeck);
const deckWood = new T.MeshStandardMaterial({color:0x81502f,roughness:.82});
const deckEdge = new T.MeshStandardMaterial({color:0xc99755,metalness:.55,roughness:.38});
box(arrivalDeck,0,-.12,0,8.4,.28,7.2,deckEdge);
for(let z=-3.05;z<=3.06;z+=.52) box(arrivalDeck,0,.045,z,8.15,.12,.46,deckWood);
for(const x of [-3.95,3.95]) for(const z of [-3.35,3.35]){
    const post=new T.Mesh(new T.CylinderGeometry(.12,.16,.82,8),deckWood);
    post.position.set(x,.4,z); arrivalDeck.add(post);
    const cap=new T.Mesh(new T.SphereGeometry(.17,8,6),deckEdge);
    cap.position.set(x,.86,z); arrivalDeck.add(cap);
}
const spawnLink = new T.Group();
spawnLink.position.set(-58.5,0.12,0);
scene.add(spawnLink);
box(spawnLink,0,.06,0,4.2,.16,4.8,deckWood);
for(const x of [-2.0,2.0]){
    beam(spawnLink,[x,.2,-2.25],[x,.2,2.25],.09,deckEdge);
    for(const z of [-1.9,0,1.9]) beam(spawnLink,[x,.2,z],[x,.95,z],.08,deckEdge);
}
const deckLight = new T.PointLight(0xffc77c,2.0,18);
deckLight.position.set(-64.5,4,0); scene.add(deckLight);
// Freestanding welcome board directly in front of the offshore wooden spawn deck.
const spawnWelcome = new T.Group();
spawnWelcome.position.set(-59.85,0.12,0);
scene.add(spawnWelcome);
const welcomeWood = new T.MeshStandardMaterial({color:0x3c203e,metalness:.38,roughness:.42});
const welcomeGold = new T.MeshStandardMaterial({color:0xe9bd75,metalness:.72,roughness:.28,emissive:0x6b3b18,emissiveIntensity:.22});
box(spawnWelcome,0,2.35,0,.42,3.65,8.6,welcomeWood);
for(const z of [-4.05,4.05]) {
    beam(spawnWelcome,[-.28,.45,z],[-.28,4.25,z],.16,welcomeGold);
    ball(spawnWelcome,-.28,4.38,z,.22,welcomeGold);
}
beam(spawnWelcome,[-.28,4.15,-4.1],[-.28,4.15,4.1],.18,welcomeGold);
beam(spawnWelcome,[-.28,.55,-4.1],[-.28,.55,4.1],.14,welcomeGold);
const spawnSignGlow = new T.Mesh(new T.PlaneGeometry(7.7,2.35),new T.MeshBasicMaterial({color:0xff5ebc,transparent:true,opacity:.32,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));
spawnSignGlow.rotation.y=-Math.PI/2; spawnSignGlow.position.set(-.23,2.65,0); spawnWelcome.add(spawnSignGlow);
const spawnSignText = new T.Mesh(new T.PlaneGeometry(7.45,2.05),canvasSign('WELCOME SHIVUU & HINDU',2048,512,'#fff2fb'));
spawnSignText.rotation.y=-Math.PI/2; spawnSignText.position.set(-.25,2.65,0); spawnWelcome.add(spawnSignText);
for(const z of [-3.2,3.2]) {
    const lampPost=box(spawnWelcome,-.55,4.85,z,.13,1.15,.13,welcomeGold);
    const lampBall=ball(spawnWelcome,-.55,5.48,z,.24,new T.MeshBasicMaterial({color:0xffdca0}));
    const glow=new T.PointLight(0xffb6dc,2.1,10); glow.position.set(-.7,5.45,z); spawnWelcome.add(glow);
}


// Large illuminated heart at the dance plaza.
const heartStage=new T.Group(); heartStage.position.set(0,0,2.5); scene.add(heartStage);
const stageRing=new T.Mesh(new T.TorusGeometry(4.5,.09,10,80),new T.MeshBasicMaterial({color:0xff7bc7}));
stageRing.rotation.x=Math.PI/2; stageRing.position.y=.12; heartStage.add(stageRing);
const stageHeartShape=new T.Shape();
stageHeartShape.moveTo(0,-1.15); stageHeartShape.bezierCurveTo(-2.1,.15,-1.45,2.0,0,1.15);
stageHeartShape.bezierCurveTo(1.45,2,2.1,.15,0,-1.15);
const stageHeart=new T.Mesh(new T.ExtrudeGeometry(stageHeartShape,{depth:.32,bevelEnabled:true,bevelThickness:.14,bevelSize:.12,bevelSegments:3}),new T.MeshStandardMaterial({color:0xff78c8,emissive:0xff168e,emissiveIntensity:1.8,metalness:.18,roughness:.25}));
stageHeart.position.set(0,2.4,-.6); stageHeart.scale.set(1.3,1.3,1); heartStage.add(stageHeart);
const heartHalo=new T.PointLight(0xff55b8,3.4,15); heartHalo.position.set(0,3,2.5); scene.add(heartHalo);

// Two-seat romantic swing with a shared animated seat.
const coupleSwing=new T.Group(); coupleSwing.position.set(-13,0,1); scene.add(coupleSwing);
const swingWood=textured(woodTex);
for(const x of [-1.65,1.65]){
    beam(coupleSwing,[x,0,0],[x*.72,4.1,0],.13,swingWood);
    beam(coupleSwing,[x,4.1,0],[x*.72,4.1,-1.8],.1,metal(0xd8b7d5));
}
beam(coupleSwing,[-1.65,4.1,0],[1.65,4.1,0],.16,metal(0xd8b7d5));
const swingPivot=new T.Group(); swingPivot.position.set(0,4.1,0); coupleSwing.add(swingPivot);
const swingSeat=new T.Group(); swingPivot.add(swingSeat);
// Hangers run from the pivot beam down to the seat. The whole assembly
// rotates as one pendulum, keeping the seat level relative to its hangers.
for(const x of [-1.05,1.05]) beam(swingSeat,[x,0,0],[x,-2.92,-1.75],.045,metal(0xffd9ec));
box(swingSeat,0,-2.98,-1.75,2.5,.18,.72,swingWood);
box(swingSeat,0,-2.45,-2.05,2.5,.95,.16,swingWood);
for(let x=-1.1;x<=1.11;x+=.22) ball(swingSeat,x,-2.87,-1.36,.055,gold);
const swingLamp=new T.PointLight(0xffb6df,1.8,9); swingLamp.position.set(-13,3.2,1); scene.add(swingLamp);

// New Year letter on a decorated writing table.
const letterTable=new T.Group(); letterTable.position.set(12,0,12); scene.add(letterTable);
const tableWood=textured(woodTex);
box(letterTable,0,1.12,0,2.7,.18,1.65,tableWood);
for(const x of [-1.12,1.12]) for(const z of [-.62,.62]) box(letterTable,x,.55,z,.13,1.1,.13,tableWood);
// A framed, upright keepsake letter with a proper multi-line message.
const letterPaper=new T.Mesh(new T.PlaneGeometry(1.82,1.42),new T.MeshStandardMaterial({color:0xfff0dc,roughness:.9}));
letterPaper.position.set(0,2.0,-.58); letterTable.add(letterPaper);
const letterCanvas=document.createElement('canvas'); letterCanvas.width=900; letterCanvas.height=700;
const lctx=letterCanvas.getContext('2d');
const paperGrad=lctx.createLinearGradient(0,0,900,700);
paperGrad.addColorStop(0,'#fff8e9'); paperGrad.addColorStop(1,'#f5dfc7');
lctx.fillStyle=paperGrad; lctx.fillRect(0,0,900,700);
lctx.strokeStyle='#bd8a4b'; lctx.lineWidth=12; lctx.strokeRect(22,22,856,656);
lctx.strokeStyle='#e5bd7d'; lctx.lineWidth=3; lctx.strokeRect(42,42,816,616);
lctx.textAlign='center'; lctx.fillStyle='#9d356c';
lctx.font='bold 58px Georgia'; lctx.fillText('HAPPY NEW YEAR',450,145);
lctx.fillStyle='#c28a48'; lctx.font='italic 52px Georgia'; lctx.fillText('My dearest Shivuu ♡',450,230);
lctx.fillStyle='#56374a'; lctx.font='30px Georgia';
['May every day of this year bring you a reason to smile,','new dreams to chase, and beautiful memories for us to share.','Thank you for making my world brighter.','Here is to more laughter, more adventures,','and countless little moments together.'].forEach((line,i)=>lctx.fillText(line,450,330+i*54));
lctx.fillStyle='#a43e72'; lctx.font='italic 40px Georgia'; lctx.fillText('Forever yours, Hindu ♥',450,625);
const letterTexture=new T.CanvasTexture(letterCanvas); letterTexture.colorSpace=T.SRGBColorSpace;
const letterText=new T.Mesh(new T.PlaneGeometry(1.7,1.3),new T.MeshBasicMaterial({map:letterTexture,side:T.DoubleSide,toneMapped:false}));
letterText.position.set(0,2.0,-.48); letterTable.add(letterText);
const rose=ball(letterTable,.95,1.38,.48,.18,new T.MeshStandardMaterial({color:0xff4c91,emissive:0x9d174d,emissiveIntensity:.4}));
const letterLight=new T.PointLight(0xffb6d8,1.2,7); letterLight.position.set(0,2.3,0); letterTable.add(letterLight);

// Continuous illuminated boarding pier runs from the island shore onto the ship deck.
const shipPier = new T.Group();
shipPier.position.set(0,0,-50.5);
scene.add(shipPier);
const pierWood = new T.MeshStandardMaterial({map:woodTex,color:0xc08a5d,roughness:.72});
const pierDark = new T.MeshStandardMaterial({color:0x4b2c35,roughness:.82});
box(shipPier,0,.18,0,5.8,.36,17.8,pierWood);
for(let z=-8.35;z<=8.36;z+=.72) {
  beam(shipPier,[-2.78,.39,z],[2.78,.39,z],.025,metal(0x68422f));
}
for(const x of [-2.85,2.85]) {
  beam(shipPier,[x,.38,-8.8],[x,.38,8.8],.14,metal(0xd8aa69));
  for(let z=-8.5;z<=8.6;z+=2.8) {
    beam(shipPier,[x,.38,z],[x,1.48,z],.12,metal(0xb77d50));
    const cap=ball(shipPier,x,1.56,z,.14,gold);
  }
  beam(shipPier,[x,1.48,-8.5],[x,1.48,8.5],.09,metal(0xd8aa69));
}
for(const z of [-7,-2.5,2,6.5]) {
  const lamp=new T.Group(); lamp.position.set(0,0,z); shipPier.add(lamp);
  for(const x of [-2.1,2.1]) {
    const post=box(lamp,x,.72,0,.13,1.35,.13,pierDark);
    const lantern=ball(lamp,x,1.48,0,.22,new T.MeshBasicMaterial({color:0xffd18a}));
    const light=new T.PointLight(0xffbd79,1.15,7,2); light.position.set(x,1.5,0); lamp.add(light);
  }
}
// The lit pier is the physical route from island shore onto the ship.
// Large ocean-going New Year ship, moored beyond the island's sandy shoreline.
const newYearShip=new T.Group(); newYearShip.position.set(0,0,-70); scene.add(newYearShip);
const hullShape=new T.Shape();
hullShape.moveTo(0,-13); hullShape.lineTo(-2.7,-10); hullShape.lineTo(-3.55,-5); hullShape.lineTo(-3.6,7); hullShape.lineTo(-2.4,11.5); hullShape.lineTo(0,13); hullShape.lineTo(2.4,11.5); hullShape.lineTo(3.6,7); hullShape.lineTo(3.55,-5); hullShape.lineTo(2.7,-10); hullShape.closePath();
const hullGeo=new T.ExtrudeGeometry(hullShape,{depth:2.7,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.18,bevelThickness:.16});
hullGeo.rotateX(Math.PI/2);
const woodCanvas=document.createElement('canvas'); woodCanvas.width=512; woodCanvas.height=512;
const wc=woodCanvas.getContext('2d'); wc.fillStyle='#392039'; wc.fillRect(0,0,512,512);
for(let i=0;i<180;i++){const y=Math.random()*512;wc.strokeStyle=i%3?'rgba(220,155,105,.13)':'rgba(255,205,150,.22)';wc.lineWidth=1+Math.random()*3;wc.beginPath();wc.moveTo(0,y);wc.bezierCurveTo(130,y-8,360,y+9,512,y-3);wc.stroke();}
const hullTex=new T.CanvasTexture(woodCanvas); hullTex.colorSpace=T.SRGBColorSpace; hullTex.wrapS=hullTex.wrapT=T.RepeatWrapping; hullTex.repeat.set(2,3);
const hullMat=new T.MeshStandardMaterial({color:0xffffff,map:hullTex,metalness:.2,roughness:.48});
const hull=new T.Mesh(hullGeo,hullMat); hull.position.y=1.1; hull.castShadow=true; hull.receiveShadow=true; newYearShip.add(hull);
// Broad polished timber deck and long plank seams.
const deckMat=new T.MeshStandardMaterial({color:0x9a623c,roughness:.72});
box(newYearShip,0,.42,0,6.6,.28,23.5,deckMat);
for(let z=-11;z<=11;z+=.78) beam(newYearShip,[-3.15,.58,z],[3.15,.58,z],.025,metal(0x5e392e));
const trim=metal(0xd9a85e);
for(const x of [-3.25,3.25]) {
  beam(newYearShip,[x,.62,-10.5],[x,.62,10.5],.12,trim);
  for(let z=-10;z<=10;z+=2.5){beam(newYearShip,[x,.58,z],[x,1.65,z],.09,trim);}
  beam(newYearShip,[x,1.65,-10],[x,1.65,10],.075,trim);
}
// Two tall masts, layered cream sails and magenta accent panels.
for(const [z,h,w] of [[-3,12.8,5.4],[6,10.2,4.4]]) {
  beam(newYearShip,[0,.55,z],[0,h,z],.2,trim);
  const sailMat=new T.MeshStandardMaterial({color:0xffe9f2,emissive:0x8f315e,emissiveIntensity:.24,side:T.DoubleSide,roughness:.76});
  const sailMesh=new T.Mesh(new T.PlaneGeometry(w,h*.48),sailMat);
  sailMesh.position.set(0,h*.69,z+.12); newYearShip.add(sailMesh);
  const accent=new T.Mesh(new T.PlaneGeometry(w*.78,h*.34),new T.MeshBasicMaterial({color:0xff78bd,transparent:true,opacity:.16,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));
  accent.position.set(0,h*.68,z+.2); newYearShip.add(accent);
  beam(newYearShip,[-w*.52,h*.45,z],[w*.52,h*.45,z],.075,trim);
  beam(newYearShip,[-w*.52,h*.93,z],[w*.52,h*.93,z],.075,trim);
}
const sailHeart=new T.Mesh(new T.ShapeGeometry(stageHeartShape),new T.MeshBasicMaterial({color:0xff4fae,side:T.DoubleSide,toneMapped:false}));
sailHeart.position.set(0,8.2,-2.82); sailHeart.scale.set(.8,.8,1); newYearShip.add(sailHeart);
// Raised captain cabin, windows, chimney and golden bow ornament.
box(newYearShip,0,1.75,7.7,4.6,2.35,4.2,metal(0x5b345e));
box(newYearShip,0,3.05,7.7,4.9,.16,4.5,trim);
for(const x of [-1.55,-.55,.55,1.55]) {
 const win=new T.Mesh(new T.BoxGeometry(.48,.62,.08),new T.MeshBasicMaterial({color:0xffdca2,emissive:0xffa94d,emissiveIntensity:1.1}));
 win.position.set(x,2.0,5.56); newYearShip.add(win);
}
const bowHeart=new T.Mesh(new T.ShapeGeometry(stageHeartShape),new T.MeshBasicMaterial({color:0xff55ad,emissive:0xb51d6b,emissiveIntensity:.5,side:T.DoubleSide}));
bowHeart.position.set(0,1.3,-12.5); bowHeart.scale.set(.55,.55,1); newYearShip.add(bowHeart);
const shipLantern=new T.PointLight(0xff9ed8,4.2,28); shipLantern.position.set(0,4,0); newYearShip.add(shipLantern);
const shipWarmLight=new T.PointLight(0xffc779,3.2,24); shipWarmLight.position.set(0,3,8); newYearShip.add(shipWarmLight);
// Decorative stern balcony, side portholes, mast rigging and a warm deck-light chain.
for(const x of [-2.45,2.45]) {
  for(const z of [8.7,10.2,11.7]) {
    const porthole=new T.Mesh(new T.CircleGeometry(.22,20),new T.MeshBasicMaterial({color:0xffd99a}));
    porthole.position.set(x,2.55,z); porthole.rotation.y=x<0?-Math.PI/2:Math.PI/2; newYearShip.add(porthole);
    const ring=new T.Mesh(new T.TorusGeometry(.27,.055,8,24),trim);
    ring.position.copy(porthole.position); ring.rotation.copy(porthole.rotation); newYearShip.add(ring);
  }
}
for(const z of [-3,6]) {
  beam(newYearShip,[-3.05,1.9,z],[0,12.3,z],.035,trim);
  beam(newYearShip,[3.05,1.9,z],[0,12.3,z],.035,trim);
}
const sternRail=box(newYearShip,0,3.05,10.0,5.1,.12,3.2,trim);
for(let x=-2.2;x<=2.21;x+=.55) beam(newYearShip,[x,3.05,8.45],[x,3.95,8.45],.045,trim);
const shipDeckGlow=new T.PointLight(0xff73c4,2.2,18); shipDeckGlow.position.set(0,5.2,-4); newYearShip.add(shipDeckGlow);
for(const x of [-2.8,2.8]) for(const z of [-9,-4,1,6,10]) {
 const bulb=ball(newYearShip,x,1.8,z,.14,new T.MeshBasicMaterial({color:0xffe3a6}));
 const lampGlow=new T.PointLight(0xffbd78,.65,6); lampGlow.position.set(x,1.9,z); newYearShip.add(lampGlow);
}
const islandFill=new T.PointLight(0x9f8cff,2.0,48); islandFill.position.set(0,13,5); scene.add(islandFill);
const plazaWarm=new T.PointLight(0xff9dce,2.8,28); plazaWarm.position.set(0,5,2.5); scene.add(plazaWarm);
// Spawn deck light is created with the offshore platform above.

// World-space New Year title above the island centre, revealed during the voyage.
const titleCanvas=document.createElement('canvas'); titleCanvas.width=2048; titleCanvas.height=420;
const titleCtx=titleCanvas.getContext('2d');
titleCtx.clearRect(0,0,2048,420); titleCtx.textAlign='center'; titleCtx.textBaseline='middle';
titleCtx.font='900 176px Georgia'; titleCtx.shadowColor='#ff43ad'; titleCtx.shadowBlur=48;
titleCtx.fillStyle='#fff4fb'; titleCtx.fillText('HAPPY NEW YEAR SHIVUU',1024,210);
titleCtx.shadowBlur=0; titleCtx.lineWidth=5; titleCtx.strokeStyle='#ff9bd1'; titleCtx.strokeText('HAPPY NEW YEAR SHIVUU',1024,210);
const titleTexture=new T.CanvasTexture(titleCanvas); titleTexture.colorSpace=T.SRGBColorSpace;
const islandNewYearTitle=new T.Mesh(new T.PlaneGeometry(31,6.4),new T.MeshBasicMaterial({map:titleTexture,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false}));
islandNewYearTitle.position.set(0,15,0); islandNewYearTitle.rotation.y=Math.PI; islandNewYearTitle.visible=false; scene.add(islandNewYearTitle);

// Soft glow used by fairy lights, lanterns and petals.
const dot = document.createElement('canvas');
dot.width = dot.height = 64;
const dc = dot.getContext('2d');
const grad = dc.createRadialGradient(32, 32, 0, 32, 32, 32);
[[0, '#fff'], [0.25, '#fff'], [0.45, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']].forEach(([at, c]) => grad.addColorStop(at, c));
dc.fillStyle = grad;
dc.fillRect(0, 0, 64, 64);
const dotTex = new T.CanvasTexture(dot);

function glowPoints(list, color, size) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(list.flat(), 3));
    const p = new T.Points(geo, new T.PointsMaterial({ color, size, map: dotTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    scene.add(p);
    return p;
}

// Fairy light garlands around the plaza and over the gate.
const fairy = [];
for (let i = 0; i < 240; i++) {
    const a = i / 240 * Math.PI * 2;
    fairy.push([Math.cos(a) * 12.4, 3.1 - Math.abs(Math.sin(a * 5)) * 0.8, Math.sin(a) * 12.4]);
}
for (let i = 0; i <= 40; i++) {
    const a = i / 40 * Math.PI;
    fairy.push([Math.cos(a) * 4.4, 4.1 + Math.sin(a) * 4.4, -5.5]);
}
const fairyLights=glowPoints(fairy, 0xffd58a, 0.5);
// Halos on the lamps.
const lampHalos=glowPoints(Array.from({ length: 10 }, (_, i) => [Math.cos(i * Math.PI / 5) * 13.2, 2.55, Math.sin(i * Math.PI / 5) * 13.2]), 0xff8fcf, 2.4);

const around = (n, spread, height) => Array.from({ length: n }, () => {
    const a=Math.random()*Math.PI*2, r=Math.sqrt(Math.random())*Math.min(40,spread*.44);
    return [Math.cos(a)*r, Math.random()*height, Math.sin(a)*r];
});
const lanterns = glowPoints(around(45, 90, 30), 0xffa45c, 1.6);
const petals = glowPoints(around(220, 50, 12), 0xff9fcf, 0.22);

function drift(points, dy, top, bottom) {
    const p = points.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) + dy;
        if (y > top) y = bottom;
        if (y < bottom) y = top;
        p.setY(i, y);
    }
    p.needsUpdate = true;
}

// The island centre is kept dry and open; the ocean remains around the island.

// Couple gazebo with fairy lights.
const gz = new T.Group();
gz.position.set(-11, 0, 9);
scene.add(gz);
cyl(gz, 0, 0.1, 0, 3.2, 0.2, textured(woodTex));
for (let i = 0; i < 6; i++) beam(gz, [Math.cos(i * Math.PI / 3) * 2.8, 0, Math.sin(i * Math.PI / 3) * 2.8], [Math.cos(i * Math.PI / 3) * 2.8, 3.6, Math.sin(i * Math.PI / 3) * 2.8], 0.12, white);
mesh(gz, new T.ConeGeometry(3.6, 1.7, 6), textured(woodTex), 0, 4.4, 0);
glowPoints(Array.from({ length: 48 }, (_, i) => [-11 + Math.cos(i / 48 * 7 - 0.3) * 3, 3.5, 9 + Math.sin(i / 48 * 7 - 0.3) * 3]), 0xffd58a, 0.5);
// Picnic with a checked blanket, cake and candle.
const check = paint(q => {
    for (let i = 0; i < 64; i++) {
        q.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#d94f70' : '#ffe8ee';
        q.fillRect(i % 8 * 32, Math.floor(i / 8) * 32, 32, 32);
    }
}, 1, 1);
box(scene, 9, 0.04, 9, 3.6, 0.04, 3, textured(check));
const cakeGroup = new T.Group();
cakeGroup.position.set(9, 0.0, 9);
scene.add(cakeGroup);
const cakeBaseMat = M(0xfff0f6), cakeIcingMat = M(0xff75ad), cakeCreamMat = M(0xffffff);
const cakeHalfA = new T.Mesh(new T.CylinderGeometry(0.6,0.6,0.45,32,1,false,0,Math.PI),cakeBaseMat);
const cakeHalfB = new T.Mesh(new T.CylinderGeometry(0.6,0.6,0.45,32,1,false,Math.PI,Math.PI),cakeBaseMat);
cakeHalfA.position.y = 0.3; cakeHalfB.position.y = 0.3; cakeGroup.add(cakeHalfA,cakeHalfB);
const icingA = new T.Mesh(new T.CylinderGeometry(0.62,0.62,0.1,32,1,false,0,Math.PI),cakeIcingMat);
const icingB = new T.Mesh(new T.CylinderGeometry(0.62,0.62,0.1,32,1,false,Math.PI,Math.PI),cakeIcingMat);
icingA.position.y=0.56; icingB.position.y=0.56; cakeGroup.add(icingA,icingB);
const cakeCandle = cyl(cakeGroup,0,0.8,0,0.04,0.35,gold);
const cakeFlame = ball(cakeGroup,0,1.02,0,0.075,new T.MeshBasicMaterial({color:0xffb347}));
glowPoints([[9, 1.05, 9]], 0xffc060, 0.9);
let cakeCutProgress = 0, cakeCutDone = false, cakeCutOverlay = null;
function playCakeCut(announce = true) {
    if (cakeCutDone) return;
    cakeCutDone = true; cakeCutProgress = 0;
    cakeCutOverlay ||= (() => { const el=document.createElement('div'); el.id='cakeCutScene'; el.innerHTML='<div class="cakeSceneCard"><div class="cakeSceneHearts">💗 ✨ 💗</div><div class="cakeSceneTitle">A little moment for us</div><div class="cakeSceneSub">Together, we make every year sweeter.</div><div class="cakeSceneEmoji">🎂🔪</div><div class="cakeSceneNames"></div><div class="cakeSceneSub">Make a wish, Shivuu & Zero 💞</div></div>'; document.body.append(el); return el; })();
    cakeCutOverlay.querySelector('.cakeSceneNames').textContent = (me?.userData?.name || 'You') + '  +  ' + ([...others.values()][0]?.userData?.name || 'Your love');
    cakeCutOverlay.classList.remove('done');
    setTimeout(()=>cakeCutOverlay?.classList.add('done'),4200);
    if(announce) socket?.emit('ride','Cake Cut');
}

// Heart balloons.
const heartShape = new T.Shape();
heartShape.moveTo(0, -0.7);
heartShape.bezierCurveTo(-1.2, 0.1, -0.6, 1, 0, 0.4);
heartShape.bezierCurveTo(0.6, 1, 1.2, 0.1, 0, -0.7);
const heartGeo = new T.ExtrudeGeometry(heartShape, { depth: 0.2, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 5 });
for (const [x, z] of [[-6, -6], [6, -6], [7, 10], [-8, 12], [11, 7]]) {
    mesh(scene, heartGeo, metal(0xff3d7f), x, 3.6, z);
    cyl(scene, x, 1.5, z, 0.015, 3.2, white);
}
// Flower meadow.
const flowers = new T.InstancedMesh(new T.IcosahedronGeometry(0.13, 0), M(0xffffff), 600);
const spot = new T.Object3D();
for (let i = 0; i < 600; i++) {
    const a = Math.random() * 7, r = 14 + Math.random() * 30;
    spot.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
    spot.updateMatrix();
    flowers.setMatrixAt(i, spot.matrix);
    flowers.setColorAt(i, new T.Color([0xff7ab8, 0xffd166, 0xc9a5ff, 0xffffff][i % 4]));
}
scene.add(flowers);

// Multiplayer and player state
let me = null;
let socket = null;
let myId = '';
let others = new Map();
let keys = {};
let joy = { x: 0, y: 0 };
let near = null;
let ride = '';
let rideSeat = null;
let rideTime = 0;
let rideOrigin = { x: 0, z: 0 };
let vy = 0;
let moveVelocity = new T.Vector2();
let last = 0;

const points = [
    ['Ferris Wheel 🎡', -19, -17, 8, 'ferris'],
    ['Roller Coaster 🎢', 18, -18, 9, 'coaster'],
    ['Carousel 🎠', 0, 20, 7, 'carousel'],
    ['Love Test 💗', 23, 5, 3.3, 'love'],
    ['Cut our cake 🎂', 9, 9, 2.8, 'cake'],
    ['Sit together 🪑', -9, 8, 2.8, 'bench'],
    ['Cosmic Hoops 🏀', 27, 5, 3.1, 'hoops'],
    ['Prize Claw 🎁', 31, 5, 3.1, 'claw'],
    ['Moon Garden 🌸', -27, 13, 8, 'garden'],
    ['New Year Fireworks 🎆', 0, -34, 9, 'fireworks'],
    ['Couple Swing 💞', -13, 1, 3.2, 'coupleswing'],
    ['Read Shivuu’s letter 💌', 12, 12, 3.2, 'letter'],
    ['🚢 Board the ship', 0, -51.5, 7.8, 'newyearship']
];


/* Shared couple mini-games and gestures */
const QUESTIONS = ['What did you first notice about me?', 'Your favourite memory of us?', 'Where should our first trip be?', 'Which song reminds you of me?', 'One thing you want us to do in 2027?', 'What makes you feel most loved?', 'Describe me in three words.'];
const DARES = ['Send a voice note saying why you like me 🎤', 'Send your cutest selfie 🤳', 'Sing one line for me 🎶', 'Tell me a secret 🤫', 'Give me a new nickname 💕'];
const funStyle = document.createElement('style');
funStyle.textContent = `#fun{position:fixed;right:14px;top:36%;z-index:4}
#funmenu{position:fixed;right:78px;top:50%;transform:translateY(-50%);z-index:8;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:10px;border-radius:18px;background:#1d1238f2;border:1px solid #ff9fd066;box-shadow:0 8px 28px #0008;max-width:min(310px,70vw)}
#funmenu.hidden{display:none}
#funmenu button,#funmenu input{padding:9px 12px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff14;color:#fff;font:600 13px system-ui;min-width:0}
#funmenu input{grid-column:1/-1;font-size:16px}
.card2{position:fixed;left:50%;top:22%;transform:translateX(-50%);width:min(420px,80%);z-index:9;padding:14px;border-radius:20px;text-align:center;color:#fff;background:#3a1650ee;box-shadow:0 0 30px #ff6fae99;font:700 17px Georgia,serif;pointer-events:none}
.fly{position:fixed;bottom:-60px;z-index:8;font-size:38px;pointer-events:none;color:#fff;text-shadow:0 0 10px #ff6fae;animation:fly 6s ease-in forwards}
@keyframes fly{to{transform:translateY(-115vh);opacity:.2}}
@media(max-width:700px){#funmenu{right:66px;max-width:68vw}#fun{right:8px}}`;
document.head.append(funStyle);
function funElement(tag, props) {
    const el = Object.assign(document.createElement(tag), props);
    document.body.append(el);
    return el;
}
let activeCouple = null;
let incomingCoupleRequest = null;
let coupleRequestCard = null;
let letGoButton = null;

function requestCouple(kind) {
    if (!me || !socket?.connected) return say('Enter the park first 💗');
    if (activeCouple) return say('Finish your current couple moment first 💞');
    const partnerId = others.keys().next().value;
    if (!partnerId) return say('Your partner needs to join the park first 💗');
    if (ride) return say('Get off the ride before starting a couple moment.');
    socket.emit('coupleRequest', { to: partnerId, kind });
    say(kind === 'dance' ? 'Slow dance invitation sent 💃' : kind === 'hands' ? 'Hand-holding invitation sent 🤝' : 'A warm embrace invitation sent 🫂');
    funMenu.classList.add('hidden');
}

function showCoupleRequest(request) {
    if (ride || activeCouple) {
        socket?.emit('coupleRespond', { requestId: request.requestId, accept: false });
        say('Finish your current activity before accepting a couple moment.');
        return;
    }
    if (coupleRequestCard) coupleRequestCard.remove();
    incomingCoupleRequest = request;
    const card = funElement('div', { className: 'coupleRequest glass' });
    const heading = document.createElement('h2');
    heading.textContent = request.kind === 'dance' ? '💃 Slow dance?' : request.kind === 'hands' ? '🤝 Hold hands?' : '🫂 Couple embrace?';
    const detail = document.createElement('p');
    detail.textContent = (request.fromName || 'Your partner') + ' wants to share this moment with you.';
    const actions = document.createElement('div');
    actions.className = 'coupleRequestActions';
    const accept = document.createElement('button');
    accept.textContent = 'Accept 💗';
    accept.onclick = () => {
        if (incomingCoupleRequest) socket?.emit('coupleRespond', { requestId: incomingCoupleRequest.requestId, accept: true });
        incomingCoupleRequest = null; card.remove(); coupleRequestCard = null;
    };
    const decline = document.createElement('button');
    decline.textContent = 'Not now';
    decline.onclick = () => {
        if (incomingCoupleRequest) socket?.emit('coupleRespond', { requestId: incomingCoupleRequest.requestId, accept: false });
        incomingCoupleRequest = null; card.remove(); coupleRequestCard = null;
    };
    actions.append(accept, decline);
    card.append(heading, detail, actions);
    coupleRequestCard = card;
}

function showCoupleCinematic(kind) {
    const title = kind === 'dance' ? 'Our little slow dance 💃' : kind === 'hands' ? 'Together, hand in hand 🤝' : 'A warm embrace 🫂';
    const overlay = funElement('div', { className: 'coupleCinematic', textContent: title });
    requestAnimationFrame(() => overlay.classList.add('show'));
    setTimeout(() => {
        overlay.classList.remove('show');
        setTimeout(() => overlay.remove(), 550);
    }, kind === 'dance' ? 2600 : 1900);
}

function startCoupleSession(data) {
    if (!me || ride) return;
    const partnerId = data.initiatorId === myId ? data.accepterId : data.initiatorId;
    const partner = others.get(partnerId);
    if (!partner) return say('Partner connection changed. Please send the invite again.');
    const a = data.initiatorId === myId ? me : partner;
    const b = data.accepterId === myId ? me : partner;
    const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
    let length = Math.hypot(dx, dz);
    let ux, uz;
    if (length < 0.12) {
        ux = Math.sin(a.rotation.y); uz = Math.cos(a.rotation.y); length = 1;
    } else { ux = dx / length; uz = dz / length; }
    const midX = (a.position.x + b.position.x) * 0.5;
    const midZ = (a.position.z + b.position.z) * 0.5;
    const aTarget = new T.Vector3(midX - ux * 0.43, 0, midZ - uz * 0.43);
    const bTarget = new T.Vector3(midX + ux * 0.43, 0, midZ + uz * 0.43);
    const duration = data.kind === 'dance' ? 20 : data.kind === 'embrace' ? 8 : Infinity;
    const until = duration === Infinity ? Infinity : clock.elapsedTime + duration;
    const localIsA = data.initiatorId === myId;
    const localTarget = localIsA ? aTarget : bTarget;
    const remoteTarget = localIsA ? bTarget : aTarget;
    const faceLocal = Math.atan2(-ux, -uz);
    const faceRemote = Math.atan2(ux, uz);
    const localYaw = localIsA ? faceLocal : faceRemote;
    const remoteYaw = localIsA ? faceRemote : faceLocal;
    activeCouple = {
        kind: data.kind, partner, until, start: clock.elapsedTime,
        localTarget, remoteTarget, localYaw, remoteYaw,
        cameraYaw, cameraPitch, cameraDistance
    };
    joy.x = 0; joy.y = 0; moveVelocity.set(0, 0); vy = 0;
    showCoupleCinematic(data.kind);
    me.userData.couplePose = { kind: data.kind, start: clock.elapsedTime, until, baseYaw: localYaw };
    partner.userData.couplePose = { kind: data.kind, start: clock.elapsedTime, until, baseYaw: remoteYaw };
    if (data.kind === 'hands') {
        if (!letGoButton) {
            letGoButton = funElement('button', { className: 'action letGo', textContent: 'Let go 🤝' });
            letGoButton.onclick = () => endCouple(true);
        }
        letGoButton.classList.remove('hidden');
    }
    say(data.kind === 'dance' ? 'Your slow dance begins 💗' : data.kind === 'hands' ? 'Holding hands together 🤝 Tap Let go when ready.' : 'A warm couple embrace 🫂');
}

function endCouple(notify = true) {
    if (!activeCouple) return;
    const partner = activeCouple.partner;
    if (me) me.userData.couplePose = null;
    if (partner) partner.userData.couplePose = null;
    cameraYaw = activeCouple.cameraYaw;
    cameraPitch = activeCouple.cameraPitch;
    cameraDistance = activeCouple.cameraDistance;
    activeCouple = null;
    joy.x = 0; joy.y = 0; moveVelocity.set(0, 0);
    if (letGoButton) letGoButton.classList.add('hidden');
    if (notify) socket?.emit('coupleEnd');
}
function together(message) {
    const parts = String(message?.text || '').split('~');
    const kind = parts[1] || '';
    const value = parts.slice(2).join('~');
    const who = message?.name || 'Player';
    const icon = { kiss: '💋', hug: '🤗', embrace: '🫂', hands: '🤝', dance: '💃', rose: '🌹', wish: '🏮' }[kind];
    if (icon) {
        for (let i = 0; i < (kind === 'wish' ? 1 : 12); i++) {
            const e = funElement('div', { className: 'fly', textContent: kind === 'wish' ? icon + ' ' + value : icon });
            e.style.left = (kind === 'wish' ? 25 : Math.random() * 90) + '%';
            e.style.animationDelay = i * 0.2 + 's';
            setTimeout(() => e.remove(), 9000);
        }
    }
    const index = Math.abs(Number.parseInt(value, 10) || 0) % (kind === 'q' ? QUESTIONS.length : DARES.length);
    const text = kind === 'q' ? '💬 ' + QUESTIONS[index]
        : kind === 'd' ? '🎲 ' + who + "'s dare for you both: " + DARES[index]
        : who + (kind === 'wish' ? ' made a wish' : ' sent a ' + kind) + ' 💗';
    if (!icon && kind !== 'q' && kind !== 'd') return;
    const card = funElement('div', { className: 'card2', textContent: text });
    setTimeout(() => card.remove(), kind === 'q' || kind === 'd' ? 12000 : 3500);
}
const funMenu = funElement('div', { id: 'funmenu', className: 'hidden' });
const sendFun = text => {
    if (me && socket?.connected) socket.emit('chat', text);
    else say('Connect to the park first 💗');
    funMenu.classList.add('hidden');
};
const funItem = (label, run) => funMenu.append(Object.assign(document.createElement('button'), { textContent: label, onclick: run }));
funItem('💋 Kiss', () => sendFun('~kiss'));
funItem('🤗 Hug', () => sendFun('~hug'));
funItem('🫂 Couple embrace', () => requestCouple('embrace'));
funItem('🤝 Hold hands', () => requestCouple('hands'));
funItem('💃 Slow dance', () => requestCouple('dance'));
funItem('🌹 Rose', () => sendFun('~rose'));
funItem('💬 Question', () => sendFun('~q~' + Math.floor(Math.random() * 100)));
funItem('🎲 Dare', () => sendFun('~d~' + Math.floor(Math.random() * 100)));
funItem('📸 Photo', () => {
    funMenu.classList.add('hidden');
    if (!me) return say('Enter the park first 💗');
    ren.render(scene, cam);
    const link = document.createElement('a');
    link.href = ren.domElement.toDataURL('image/png');
    link.download = 'our-dreamland.png';
    link.click();
    say('Photo saved 📸');
});
const wishInput = Object.assign(document.createElement('input'), { placeholder: 'Type a wish…', maxLength: 60 });
funMenu.append(wishInput);
funItem('🏮 Release wish lantern', () => {
    const wishText = wishInput.value.trim();
    if (wishText) sendFun('~wish~' + wishText);
    wishInput.value = '';
});
const funButton = funElement('button', { id: 'fun', className: 'round', textContent: '💝', onclick: () => funMenu.classList.toggle('hidden') });

// HTML helpers
function $(id) {
    return document.getElementById(id);
}

function say(t) {
    $('toast').textContent = t;
    $('toast').classList.remove('hidden');

    setTimeout(() => {
        $('toast').classList.add('hidden');
    }, 2400);
}

function popup(title, emoji, text, actions = []) {
    $('popup').classList.remove('hidden');
    $('ptitle').textContent = title;
    $('emoji').textContent = emoji;
    $('ptext').textContent = text;
    $('opts').innerHTML = '';

    actions.forEach(([t, fn]) => {
        let b = document.createElement('button');
        b.className = 'action';
        b.textContent = t;
        b.onclick = fn;
        $('opts').append(b);
    });
}

$('close').onclick = () => {
    $('popup').classList.add('hidden');
};

// Bright, layered fireworks with a soft glowing sprite and multicolour sparks.
const bursts = [];
const sparkCanvas = document.createElement('canvas');
sparkCanvas.width = sparkCanvas.height = 64;
const sparkCtx = sparkCanvas.getContext('2d');
const sparkGlow = sparkCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
sparkGlow.addColorStop(0, 'rgba(255,255,255,1)');
sparkGlow.addColorStop(0.16, 'rgba(255,255,255,.95)');
sparkGlow.addColorStop(0.42, 'rgba(255,255,255,.42)');
sparkGlow.addColorStop(1, 'rgba(255,255,255,0)');
sparkCtx.fillStyle = sparkGlow;
sparkCtx.fillRect(0, 0, 64, 64);
const sparkTexture = new T.CanvasTexture(sparkCanvas);
function burst(x, y, z, color, speed = 8) {
    const pos = [], vel = [], colors = [];
    const base = new T.Color(color);
    const palette = [base, new T.Color(0xffffff), new T.Color(0xffd8f0), new T.Color(0xffe9a8)];
    // A round shell with a slight upward bias looks like a real aerial burst.
    for (let i = 0; i < 190; i++) {
        const d = new T.Vector3().randomDirection();
        d.y = d.y * 0.78 + 0.28;
        d.normalize();
        const power = speed * (0.62 + Math.random() * 0.58);
        d.multiplyScalar(power);
        pos.push(x, y, z);
        vel.push(d);
        const tint = palette[Math.random() < 0.72 ? 0 : 1 + Math.floor(Math.random() * 3)];
        colors.push(tint.r, tint.g, tint.b);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const material = new T.PointsMaterial({
        size: 0.34, map: sparkTexture, vertexColors: true, transparent: true,
        opacity: 1, alphaTest: 0.02, sizeAttenuation: true,
        blending: T.AdditiveBlending, depthWrite: false, fog: false
    });
    const pts = new T.Points(geo, material);
    scene.add(pts);
    bursts.push({ pts, vel, age: 0, life: 2.6 });
}
function skyMessage() {
    if (!me) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1000; canvas.height = 300;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 112px Georgia, serif';
    ctx.fillText('HAPPY NEW YEAR', 500, 92);
    ctx.font = '900 142px Georgia, serif';
    ctx.fillText('2027', 500, 230);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const targets = [], starts = [], positions = [], colors = [];
    const right = new T.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const center = new T.Vector3(me.position.x, 21, me.position.z - 24);
    for (let y = 0; y < canvas.height; y += 4) {
        for (let x = 0; x < canvas.width; x += 4) {
            if (pixels[(y * canvas.width + x) * 4 + 3] < 100) continue;
            const u = (x / canvas.width - 0.5) * 24;
            const v = (0.5 - y / canvas.height) * 7.2;
            const target = center.clone().addScaledVector(right, u).add(new T.Vector3(0, v, 0));
            const start = target.clone().add(new T.Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 2));
            targets.push(target); starts.push(start);
            positions.push(start.x, start.y, start.z);
            const c = Math.random() < 0.22 ? new T.Color(0xffffff) : new T.Color(0xffd36a);
            colors.push(c.r, c.g, c.b);
        }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const material = new T.PointsMaterial({
        size: 0.34, map: sparkTexture, vertexColors: true, transparent: true,
        opacity: 1, alphaTest: 0.02, sizeAttenuation: true,
        blending: T.AdditiveBlending, depthWrite: false, fog: false
    });
    const points = new T.Points(geo, material);
    scene.add(points);
    bursts.push({ pts: points, vel: [], starts, targets, age: 0, formTime: 1.8, life: 7.5 });
}
function fireworks() {
    if (!me) return;
    const colors = [0xff4fa3, 0x9c75ff, 0xffc857, 0x63f5df, 0x75aaff, 0xffffff];
    for (let i = 0; i < 9; i++) {
        setTimeout(() => {
            if (!me) return;
            const side = (Math.random() - 0.5) * 27;
            const depth = 20 + Math.random() * 18;
            const x = me.position.x - Math.sin(cameraYaw) * depth + Math.cos(cameraYaw) * side;
            const z = me.position.z - Math.cos(cameraYaw) * depth - Math.sin(cameraYaw) * side;
            const y = 14 + Math.random() * 12;
            const color = colors[i % colors.length];
            burst(x, y, z, color, 8 + Math.random() * 2);
            setTimeout(() => {
                if (me) {
                    burst(x + (Math.random() - 0.5) * 3, y - 1.5, z + (Math.random() - 0.5) * 3, color, 4.2);
                    burst(x, y + 1.4, z, 0xffe9a8, 3.1);
                }
            }, 420);
        }, i * 390);
    }
    setTimeout(() => skyMessage(), 1150);
}
let wishTimer = 0;
function wish() {
    fireworks();
    $('wish').classList.add('hidden');
}
let newYearVoyageActive=false;
function startNewYearVoyage(announce=true){
    if(!me || newYearVoyageActive) return;
    newYearVoyageActive=true;
    ride='newyearship'; rideTime=0; rideOrigin={x:me.position.x,z:me.position.z};
    const partner=[...others.values()][0];
    const start=clock.elapsedTime;
    const oldDistance=cameraDistance, oldPitch=cameraPitch, oldYaw=cameraYaw;
    islandNewYearTitle.visible=true;
    islandNewYearTitle.scale.setScalar(.82);
    cameraYaw=Math.PI; cameraPitch=.05; cameraDistance=110;
    me.position.set(newYearShip.position.x-1.15,newYearShip.position.y+1.68,newYearShip.position.z+2.8);
    me.rotation.set(0,Math.PI,0);
    if(partner){partner.position.set(newYearShip.position.x+1.15,newYearShip.position.y+1.68,newYearShip.position.z+2.8);partner.rotation.set(0,Math.PI,0);}
    const overlay=document.createElement('div');
    overlay.style.cssText='position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:linear-gradient(#080d2590,#170b2d70);color:#ffe6f5;text-align:center;font:900 clamp(28px,7vw,64px) Georgia,serif;text-shadow:0 0 24px #ff70bd;pointer-events:none;opacity:0;transition:opacity 1.2s';
    overlay.textContent='✨ OUR FIRST NEW YEAR VOYAGE ✨';
    document.body.append(overlay);
    const finish=()=>{
        overlay.style.opacity='1';
        islandNewYearTitle.visible=true;
        cameraTarget.set(0,15,0);
        cameraYaw=Math.PI; cameraPitch=.05; cameraDistance=110;
        setTimeout(()=>{
            overlay.style.opacity='0';
            setTimeout(()=>overlay.remove(),1400);
            islandNewYearTitle.visible=false;
            ride=''; $('getoff').classList.add('hidden');
            cameraDistance=oldDistance; cameraPitch=oldPitch; cameraYaw=oldYaw;
            newYearShip.position.set(0,0,-70);
            newYearShip.rotation.set(0,0,0);
            me.position.set(0,0,-35); me.rotation.y=Math.PI;
            if(partner){partner.position.set(.9,0,-35);partner.rotation.y=Math.PI;}
            newYearVoyageActive=false;
        },6500);
    };
    const animateShip=()=>{
        if(!newYearVoyageActive)return;
        const t=clock.elapsedTime-start;
        newYearShip.position.z=-70-Math.min(16,Math.max(0,t-1)*2.3);
        newYearShip.position.y=.04+Math.sin(t*1.15)*.09;
        newYearShip.rotation.y=Math.sin(t*.18)*.035;
        // Wide cinematic framing: the ship and seated couple in foreground,
        // with the glowing New Year message above the island in the distance.
        cameraTarget.set(0,15,0);
        islandNewYearTitle.scale.setScalar(.82+Math.min(.18,t*.055));
        if(t>8) finish();
        else requestAnimationFrame(animateShip);
    };
    requestAnimationFrame(animateShip);
    if(announce) socket?.emit('ride','New Year Voyage');
}
function endRide() {
    if (!ride || !me) return;
    ride = '';
    rideTime = 0;
    moveVelocity.set(0, 0);
    vy = 0;
    me.position.set(rideOrigin.x, 0, rideOrigin.z);
    me.rotation.set(0, me.rotation.y, 0);
    me.scale.setScalar(1);
    rideSeat = null;
    cameraDistance = 13;
    cameraPitch = 0.28;
    $('getoff').classList.add('hidden');
}

function startRide(id) {
    if (!me) return;
    ride = id;
    rideTime = 0;
    // Always leave at the exact place the player boarded, not the attraction centre.
    rideOrigin = { x: me.position.x, z: me.position.z };
    rideSeat = null;
    if (id === 'ferris') {
        const cabins = wheel.children.filter(c => c.isGroup);
        wheel.updateMatrixWorld(true);
        const partner = [...others.values()].find(o => o.userData.target?.sit);
        const at = c => c.getWorldPosition(new T.Vector3());
        const score = c => partner ? at(c).distanceTo(partner.userData.target) : at(c).y;
        rideSeat = cabins.reduce((best, c) => score(c) < score(best) ? c : best, cabins[0]);
        cameraPitch = 0.12;
        cameraDistance = 8;
    } else if (id === 'coaster') {
        cameraDistance = 9;
        cameraPitch = 0.18;
    } else if (id === 'carousel') {
        cameraDistance = 9;
        cameraPitch = 0.2;
    }
    $('sit').classList.add('hidden');
}
// Each player gets their own side or horse.
function seat() {
    const mine = $('look').value;
    const partner = [...others.keys()][0];
    const theirs = others.get(partner)?.userData.look;
    if (theirs && theirs !== mine) return mine === 'girl' ? 1 : -1;
    return partner && myId > partner ? 1 : -1;
}

// Two distinct places on the same garden bench. The ID-based side is stable
// on both clients, so the couple never stacks into one another's avatar.
function benchSeatPosition() {
    const side = seat() * 0.58;
    const c = Math.cos(0.5), sn = Math.sin(0.5);
    return { x: -9 + side * c, z: 8 - side * sn };
}

// Attraction interactions
function mini(id) {
    if (id === 'cake') {
        popup('Our little cake 🎂','💗','Ready to make a sweet memory together?',[[ 'Cut cake together ✨',()=>{ $('popup').classList.add('hidden'); playCakeCut(true); say('Cutting our cake together! 💗'); } ]]);
        return;
    }
    if (id === 'bench') {
        popup('Sit together 🪑','💕','Take a little break together in the garden.',[[ 'Sit down 💗',()=>{ if(!me)return; ride='bench'; rideOrigin={x:me.position.x,z:me.position.z}; rideTime=0; const p=benchSeatPosition(); me.position.set(p.x,0,p.z); me.rotation.y=0.5; $('popup').classList.add('hidden'); $('getoff').classList.remove('hidden'); socket?.emit('ride','Sit Bench'); say('Enjoy your little break together 💗'); } ]]);
        return;
    }
    if (id === 'love') {
        popup(
            'Love Test Machine',
            '💗',
            'A playful compatibility reading — the real score is how much fun you have together!',
            [[
                'Test our chemistry ✨',
                () => {
                    $('ptext').textContent =
                        (92 + Math.floor(Math.random() * 9)) +
                        '%! Dreamland predicts plenty of smiles. 💞';

                    socket?.emit('ride', 'Love Test');
                }
            ]]
        );
        return;
    }

    if (id === 'hoops') {
        popup(
            'Cosmic Hoops',
            '🏀',
            'Take five imaginary shots at the glowing hoop.',
            [[
                'Shoot! 🏀',
                () => {
                    let score = Array.from(
                        { length: 5 },
                        () => Math.random() > 0.4 ? 1 : 0
                    ).reduce((a, b) => a + b, 0);

                    $('ptext').textContent =
                        'You scored ' + score + ' out of 5. MVP energy!';

                    socket?.emit('ride', 'Basketball');
                }
            ]]
        );
        return;
    }

    if (id === 'claw') {
        popup(
            'Prize Claw',
            '🎁',
            'Try your luck and win a tiny Dreamland prize.',
            [[
                'Drop the claw',
                () => {
                    let prizes = [
                        'a plush moon 🌙',
                        'a sparkling heart 💖',
                        'a star for Shivuu ⭐',
                        'a lucky charm 🍀'
                    ];

                    $('ptext').textContent =
                        'You won ' +
                        prizes[Math.floor(Math.random() * prizes.length)] +
                        '!';

                    socket?.emit('ride', 'Claw machine');
                }
            ]]
        );
        return;
    }

    if (id === 'garden') {
        popup(
            'Moon Garden',
            '🌸',
            'A quiet place beneath glowing blossoms. Make a wish together.',
            [[
                'Make a wish ✨',
                () => {
                    $('ptext').textContent =
                        'Your wish is floating into the night sky. May this year be magical. 💜';
                }
            ]]
        );
        return;
    }

    if (id === 'coupleswing') {
        popup('Our little swing 💞','🪑','Sit close together and enjoy the moonlit island.',[['Sit on the swing',()=>{if(!me)return; ride='coupleswing'; rideTime=0; rideOrigin={x:me.position.x,z:me.position.z}; $('getoff').classList.remove('hidden'); $('popup').classList.add('hidden'); socket?.emit('ride','coupleswing');}]]);
        return;
    }
    if (id === 'letter') {
        popup('A letter for Shivuu 💌','💗','Happy New Year, Shivuu. Every moment with you makes my world brighter. I hope this year brings us more smiles, memories, adventures and a love that keeps growing. You are my favourite part of every year. — Hindu ❤️',['Close'].map(x=>[x,()=>{$('popup').classList.add('hidden');}]));
        return;
    }
    if (id === 'newyearship') {
        // One tap at the lit pier boards the ship directly; no hidden second menu.
        $('popup').classList.add('hidden');
        startNewYearVoyage();
        return;
    }

    if (id === 'fireworks') {
        popup(
            'New Year Fireworks',
            '🎆',
            'Ready to light up the sky?',
            [[
                'Launch fireworks 🎇',
                () => {
                    fireworks();

                    $('ptext').textContent =
                        'Happy New Year! Here is to adventures, laughter and lovely memories together. 💗';

                    socket?.emit('ride', 'Fireworks');
                }
            ]]
        );
        return;
    }

    // Rides
    if (id === 'ferris' || id === 'coaster' || id === 'carousel') {
        popup(
            id === 'ferris'
                ? 'Ferris Wheel 🎡'
                : id === 'coaster'
                    ? 'Roller Coaster 🎢'
                    : 'Dream Carousel 🎠',
            '🎟️',
            'Your ride is ready! Start the ride and enjoy the view together.',
            [[
                'Start ride 💫',
                () => {
                    startRide(id);
                    socket?.emit('ride', id);
                    $('popup').classList.add('hidden');
                    say('Enjoy the ride together! 💗');
                }
            ]]
        );
    }
}

const motes = [];


/* DREAMLAND VISUAL PASS — paths, sky, garden details and landmarks */
{
    const stone = M(0x8d719f);
    const pathMat = textured(stoneTex);
    const leaf = M(0x477d70);
    const flowerMats = [M(0xff9fcf), M(0xc9a5ff), M(0xffdf9f)];
    const glowMat = new T.MeshBasicMaterial({ color: 0xffb8e2 });

    // A softly glowing moon and a star field make the skyline feel intentional.
    const moon = ball(scene, 0, 27, -49, 5.2, new T.MeshBasicMaterial({ color: 0xffe5f3, fog: false }));
    moon.material.transparent = true;
    moon.material.opacity = 0.9;
    const moonHalo = mesh(scene, new T.TorusGeometry(6.3, 0.12, 8, 72), glowMat, 0, 27, -49);
    moonHalo.rotation.x = 0.2;

    const starGeo = new T.BufferGeometry();
    const starPositions = [];
    for (let i = 0; i < 420; i++) {
        const a = Math.random() * Math.PI * 2;
        const h = 13 + Math.random() * 35;
        const r = 48 + Math.random() * 24;
        starPositions.push(Math.cos(a) * r, h, Math.sin(a) * r);
    }
    starGeo.setAttribute('position', new T.Float32BufferAttribute(starPositions, 3));
    const stars = new T.Points(starGeo, new T.PointsMaterial({
        color: 0xffe5f5, size: 0.22, transparent: true, opacity: 0.9,
        sizeAttenuation: true, fog: false
    }));
    scene.add(stars);

    // Smooth stone promenades connect the main plaza to the attractions.
    function walkway(points, radius = 1.35) {
        const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], 0.015, p[1])));
        const road = mesh(scene, new T.TubeGeometry(path, 90, radius, 8, false), pathMat, 0, 0, 0);
        road.castShadow = false;
        road.scale.y = 0.02;
        road.receiveShadow = true;
        return road;
    }
    walkway([[0, -5], [-1, -10], [-8, -14], [-15, -17]]);
    walkway([[0, -5], [5, -9], [12, -13], [18, -18]]);
    walkway([[0, 5], [0, 10], [0, 15], [0, 20]]);
    walkway([[-4, 0], [-11, 3], [-19, 8], [-27, 13]]);
    walkway([[4, 0], [10, 0], [16, -1], [22, -1]]);
    walkway([[16, -1], [19, 1], [23, 5], [27, 5], [31, 5]], 1.15);

    // Flower beds, little mushrooms and warm lanterns around the paths.
    for (let i = 0; i < 72; i++) {
        const a = i * 2.399;
        const r = 14 + (i % 5) * 1.45;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (Math.abs(x) > 35 || Math.abs(z) > 35) continue;
        const stem = cyl(scene, x, 0.18, z, 0.045, 0.36, leaf);
        stem.castShadow = false;
        const blossom = ball(scene, x, 0.42, z, 0.19, flowerMats[i % flowerMats.length]);
        blossom.scale.set(1, 0.65, 1);
        blossom.castShadow = false;
    }

    for (let i = 0; i < 10; i++) {
        const a = i * Math.PI * 2 / 10;
        const x = Math.cos(a) * 13.2;
        const z = Math.sin(a) * 13.2;
        cyl(scene, x, 1.25, z, 0.1, 2.5, dark);
        const lamp = ball(scene, x, 2.55, z, 0.28, glowMat);
        const light = new T.PointLight(0xff9fd6, 13, 7);
        light.position.set(x, 2.6, z);
        scene.add(light);
    }

    // Decorative heart gateway at the park entrance.
    const gate = new T.Group();
    gate.position.set(0, 0, -5.8);
    scene.add(gate);
    const pillarMat = M(0x9b6b9d);
    for (const x of [-4.4, 4.4]) {
        box(gate, x, 2.1, 0, 0.55, 4.2, 0.55, pillarMat);
        ball(gate, x, 4.35, 0, 0.42, gold);
    }
    const arch = mesh(gate, new T.TorusGeometry(4.4, 0.22, 12, 64, Math.PI), gold, 0, 4.1, 0);
    const heart = ball(gate, 0, 8.5, 0, 0.65, pink);
    heart.scale.set(1, 0.8, 0.45);

    // Benches give the garden a lived-in, date-park feeling.
    const wood = textured(woodTex);
    function bench(x, z, rot) {
        const g = new T.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rot;
        scene.add(g);
        box(g, 0, 0.46, 0, 2.5, 0.16, 0.72, wood);
        box(g, 0, 0.98, -0.28, 2.5, 0.88, 0.16, wood);
        for (const bx of [-0.92, 0.92]) {
            box(g, bx, 0.3, 0, 0.14, 0.6, 0.58, dark);
        }
    }
    bench(-9, 8, 0.5);
    bench(9, 8, -0.5);
    bench(-29, 18, 0.2);

    // A few floating magical motes around the central plaza.
    const moteMat = new T.MeshBasicMaterial({ color: 0xffc2e7 });
    for (let i = 0; i < 22; i++) {
        const a = i * 2.4;
        const mote = ball(scene, Math.cos(a) * 8, 1.4 + (i % 4) * 0.55, Math.sin(a) * 8, 0.075, moteMat);
        mote.userData.baseY = mote.position.y;
        mote.userData.phase = i * 0.7;
        motes.push(mote);
    }
}


// Final world pass: remove leftover old-park props so nothing appears over
// the ocean. Keep the New Year island, sky and its lighting.
const newYearWorldKeep = new Set([
    islandLand, islandBeach, islandOcean, islandMoon, islandStars,
    newYearGateGroup, arrivalDeck, spawnLink, spawnWelcome, heartStage, heartHalo, coupleSwing, swingLamp, islandFill, plazaWarm, deckLight,
    letterTable, newYearShip, islandNewYearTitle, fairyLights, lampHalos, lanterns, petals,
    // Keep the useful island-side atmosphere and furnishings from the original build.
    flowers, dustMotes, ...volumetricBeams,
    ...streetLamps.map(x => x.group || x.root || x.lantern?.parent).filter(Boolean),
    ...butterflies.map(x => x.group), ...birds.map(x => x.group), ...motes
]);
for (const child of [...scene.children]) {
    if (child.isLight || child.material === skyDomeMaterial || child === sun.target || newYearWorldKeep.has(child)) continue;
    scene.remove(child);
}

// Main animation
const clock = new T.Clock();
let lastMobileRender = 0;

function frame() {
    requestAnimationFrame(frame);

    let dt = Math.min(clock.getDelta(), 0.04);
    if (activeCouple && clock.elapsedTime >= activeCouple.until) endCouple(true);
    // Refresh the player-following shadow map every third frame to reduce mobile GPU cost.
    if (!mobileQuality && !ren.shadowMap.autoUpdate && (Math.floor(clock.elapsedTime * 60) % 3 === 0)) sun.shadow.needsUpdate = true;

    // One smooth 4-minute cycle: night -> sunrise -> noon -> sunset -> night.
    // Trigonometric interpolation avoids abrupt lighting/color steps.
    if(soundOn && audioContext && clock.elapsedTime-lastBirdChirp>7.5){
        lastBirdChirp=clock.elapsedTime;
        const chirp=audioContext.createOscillator();
        const chirpGain=audioContext.createGain();
        const start=audioContext.currentTime;
        chirp.type='sine';
        chirp.frequency.setValueAtTime(1500,start);
        chirp.frequency.exponentialRampToValueAtTime(2350,start+.11);
        chirp.frequency.exponentialRampToValueAtTime(1250,start+.24);
        chirpGain.gain.setValueAtTime(.0001,start);
        chirpGain.gain.exponentialRampToValueAtTime(.035,start+.025);
        chirpGain.gain.exponentialRampToValueAtTime(.0001,start+.27);
        chirp.connect(chirpGain); chirpGain.connect(ambientGain);
        chirp.start(start); chirp.stop(start+.29);
    }

    const cycle = 0.0; // New Year island is a fixed moonlit night scene.
    const sunAngle = cycle * Math.PI * 2 - Math.PI / 2;
    const sunHeight = Math.sin(sunAngle);
    const daylight = T.MathUtils.smoothstep(sunHeight, -0.18, 0.42);
    const twilight = Math.exp(-Math.pow(sunHeight / 0.19, 2)) * (1 - daylight * 0.35);
    const night = 1 - daylight;
    const skyNight = new T.Color(0x101a36);
    const skyDay = new T.Color(0x87bce5);
    const skyDawn = new T.Color(0xf39a78);
    const skyColor = skyNight.clone().lerp(skyDay, daylight).lerp(skyDawn, twilight * 0.68);
    const fogNight = new T.Color(0x20243e);
    const fogDay = new T.Color(0x9bbbd0);
    const fogDawn = new T.Color(0xc98279);
    const fogColor = fogNight.clone().lerp(fogDay, daylight).lerp(fogDawn, twilight * 0.58);
    const sunColor = new T.Color(0xffe6c5).lerp(new T.Color(0xffa16f), twilight * 0.9);
    scene.background.copy(skyColor);
    scene.fog.color.copy(fogColor);
    scene.fog.near = 75; scene.fog.far = 360;
    skyDomeMaterial.uniforms.skyTop.value.copy(skyNight.clone().lerp(new T.Color(0x5594c5), daylight));
    skyDomeMaterial.uniforms.skyHorizon.value.copy(skyColor.clone().lerp(skyDay, daylight * 0.25));
    skyDomeMaterial.uniforms.skyGlow.value.copy(skyDawn.clone().lerp(skyDay, daylight * 0.55));
    hemi.color.copy(new T.Color(0x9dbbdf).lerp(new T.Color(0x5b4a72), night * 0.62));
    hemi.groundColor.copy(new T.Color(0x52634d).lerp(new T.Color(0x171a30), night * 0.82));
    hemi.intensity = 1.48 + daylight * 0.72;
    sun.color.copy(sunColor);
    sun.intensity = 0.34 + daylight * 1.92 + twilight * 0.48;
    sun.position.set(Math.cos(sunAngle) * 34, Math.max(5, 8 + Math.max(0, sunHeight) * 42), Math.sin(sunAngle) * 30);
    // Follow the local player so the useful shadow area stays around the action.
    const shadowFocus = me ? me.position : cameraTarget;
    sun.target.position.set(shadowFocus.x, 0, shadowFocus.z);
    sun.position.x += shadowFocus.x;
    sun.position.z += shadowFocus.z;
    sun.target.updateMatrixWorld();
    sun.shadow.camera.updateProjectionMatrix();
    ren.toneMappingExposure = 1.12 + daylight * 0.28;
    scene.environmentIntensity = 0.88 + daylight * 0.52;
    for (const torch of torches) {
        const flicker = 0.82 + 0.18 * Math.sin(clock.elapsedTime * 13 + torch.phase) +
            0.08 * Math.sin(clock.elapsedTime * 23 + torch.phase * 2.1);
        const power = night * flicker;
        torch.light.intensity = power * 2.1;
        torch.flame.scale.y = 1.45 + flicker * 0.32;
        torch.flame.material.color.setHSL(0.075 + Math.sin(clock.elapsedTime * 9 + torch.phase) * 0.008, 0.95, 0.55 + flicker * 0.08);
        torch.flame.visible = power > 0.025;
    }
    for (const lamp of streetLamps) {
        const flicker = 0.94 + 0.06 * Math.sin(clock.elapsedTime * 8 + lamp.phase);
        lamp.lantern.material.emissiveIntensity = 0.18 + night * 1.65 * flicker;
        if (lamp.light) lamp.light.intensity = night * 1.35 * flicker;
    }

    refreshTerrainChunks(me ? me.position.x : 0, me ? me.position.z : 0);


    const shared = (Date.now() % 1e7) / 1000;
    const rideActive = id => ride === id || [...others.values()].some(o => o.userData.target?.ride === id);
    wheel.rotation.z = rideActive('ferris') ? shared * 0.32 : 0;
    // The couple swing moves gently even while empty; riders follow its pivot.
    // Pendulum motion rotates around the top beam, not the ground.
    const swingAngle=Math.sin(clock.elapsedTime*1.05)*0.34;
    swingPivot.rotation.x=swingAngle;
    // A tiny secondary damped-looking sway adds life without twisting the seat.
    swingPivot.rotation.z=Math.sin(clock.elapsedTime*.52)*.012;
    heartStage.rotation.y=Math.sin(clock.elapsedTime*.32)*.045;
    heartHalo.intensity=3.0+Math.sin(clock.elapsedTime*2.1)*.55;

    // Gondolas stay upright; attractions move only while someone is riding.
    for (const c of wheel.children) if (c.isGroup) c.rotation.z = -wheel.rotation.z;
    horses.forEach((o, i) => { o.position.y = 1.4 + Math.sin(clock.elapsedTime * 2 + i) * 0.25; });
    beamMaterial.uniforms.beamTime.value = clock.elapsedTime;
    for (const beam of volumetricBeams) { beam.visible = cinematicEffects && daylight > 0.12; beam.material.uniforms.beamTime.value = clock.elapsedTime; }
    dustMotes.visible = cinematicEffects;
    const dustAttr = dustGeo.attributes.position;
    for (let i=0;i<dustCount;i++){ const n=i*3; dustPositions[n+1] += Math.sin(clock.elapsedTime*.55+dustPhases[i])*.0018; dustPositions[n] += Math.cos(clock.elapsedTime*.22+dustPhases[i])*.0012; }
    dustAttr.needsUpdate = true;
    for(const b of butterflies){
        const t=clock.elapsedTime+b.phase;
        b.group.position.set(b.origin.x+Math.sin(t*.72)*b.radius,b.origin.y+Math.sin(t*1.8)*.28,b.origin.z+Math.cos(t*.61)*b.radius);
        b.group.rotation.y=Math.atan2(Math.cos(t*.72),-Math.sin(t*.61));
        const flap=.35+Math.abs(Math.sin(t*10))*.8;
        b.left.rotation.y=flap; b.right.rotation.y=-flap;
    }
    for(const bird of birds){
        const t=clock.elapsedTime*.16+bird.phase;
        bird.group.position.set(bird.origin.x+Math.sin(t)*8,bird.origin.y+Math.sin(t*2)*.55,bird.origin.z+Math.cos(t*.8)*5);
        bird.group.rotation.y=Math.atan2(Math.cos(t),-Math.sin(t*.8));
        bird.group.children[0].rotation.z=Math.sin(clock.elapsedTime*8+bird.phase)*.42;
    }
    // A slow, varied canopy sway makes the trees feel alive without moving their trunks.
    for (const tree of treeCanopies) {
        tree.canopy.rotation.z = Math.sin(clock.elapsedTime * 0.72 + tree.phase) * tree.amount;
        tree.canopy.rotation.x = Math.cos(clock.elapsedTime * 0.61 + tree.phase) * tree.amount * 0.7;
    }
    carousel.rotation.y = rideActive('carousel') ? shared * 0.35 : 0;
    for (const mote of motes) mote.position.y = mote.userData.baseY + Math.sin(clock.elapsedTime * 1.5 + mote.userData.phase) * 0.22;

    const coasterProgress = rideActive('coaster') ? (shared * 0.09) % 1 : 0;
    cart.position.copy(curve.getPoint(coasterProgress));
    cart.lookAt(curve.getPoint((coasterProgress + 0.01) % 1));

    if (me) {
        if (ride) {
            rideTime += dt;
            if (ride === 'ferris' && rideSeat) {
                // The gondola is a child of the rotating wheel; its local frame stays upright.
                // Sit down inside the gondola, with feet on its floor rather than above its rim.
                rideSeat.localToWorld(me.position.set(seat() * 0.27, -0.72, 0.02));
                me.rotation.set(0, rideSeat.rotation.y, 0);
                for(const leg of (me.userData.legLimbs||[])) leg.rotation.set(-0.28,0,0);
                for(const arm of (me.userData.armLimbs||[])) arm.rotation.set(-0.18,0,arm.position.x<0?-.08:.08);
            } else if (ride === 'coaster') {
                cart.updateMatrixWorld(true);
                // Place the avatar on the cart's actual top surface and align with the track.
                cart.localToWorld(me.position.set(seat() * 0.25, 0.72, 0.02));
                const tangent = curve.getTangentAt((shared * 0.09) % 1);
                me.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
            } else if (ride === 'bench') {
                // Root stays at ground level: the bench seat is below the pelvis.
                // Bend both legs forward and bring the hands gently toward the lap.
                const p = benchSeatPosition();
                me.position.set(p.x, 0, p.z);
                me.rotation.set(0, 0.5, 0);
                for (const leg of (me.userData.legLimbs || [])) leg.rotation.set(-1.02, 0, 0);
                for (const arm of (me.userData.armLimbs || [])) arm.rotation.set(-0.42, arm.rotation.y, arm.rotation.z);
            } else if (ride === 'newyearship') {
                const side=seat();
                me.position.set(newYearShip.position.x+side*1.15,newYearShip.position.y+1.68,newYearShip.position.z+2.8);
                me.rotation.set(0,Math.PI,0);
                for(const leg of (me.userData.legLimbs||[])) leg.rotation.set(-.72,0,0);
                for(const arm of (me.userData.armLimbs||[])) arm.rotation.set(-.32,arm.rotation.y,arm.position.x<0?-.08:.08);
            } else if (ride === 'coupleswing') {
                swingSeat.updateMatrixWorld(true);
                const side=seat();
                swingSeat.localToWorld(me.position.set(side*.55,1.35,-1.72));
                me.rotation.set(-swingAngle*.35,Math.PI,0);
                for(const leg of (me.userData.legLimbs||[])) leg.rotation.set(-.18,0,0);
                for(const arm of (me.userData.armLimbs||[])) arm.rotation.set(-.2,0,arm.position.x<0?-.12:.12);
            } else if (ride === 'carousel') {
                carousel.updateMatrixWorld(true);
                const horse = horses[seat() > 0 ? 4 : 0];
                horse.updateMatrixWorld(true);
                // Rider sits just above the horse's back, facing its head.
                horse.localToWorld(me.position.set(0, 0.42, 0.02));
                const horseDirection = horse.getWorldDirection(new T.Vector3());
                me.rotation.set(0, Math.atan2(horseDirection.x, horseDirection.z), 0);
            }
        } else if (activeCouple) {
            // Lock both players in a stable shared pose; ease into the paired mark.
            me.position.lerp(activeCouple.localTarget, 1 - Math.exp(-5.5 * dt));
            me.rotation.y += Math.atan2(Math.sin(activeCouple.localYaw - me.rotation.y), Math.cos(activeCouple.localYaw - me.rotation.y)) * (1 - Math.exp(-7 * dt));
            vy = 0;
        } else {
            // Camera-relative movement: joystick forward follows the camera view.
            let side =
                (keys.KeyD || keys.ArrowRight ? 1 : 0) -
                (keys.KeyA || keys.ArrowLeft ? 1 : 0) +
                joy.x;

            let forward =
                (keys.KeyW || keys.ArrowUp ? 1 : 0) -
                (keys.KeyS || keys.ArrowDown ? 1 : 0) -
                joy.y;

            let l = Math.hypot(side, forward) || 1;
            if (l > 1) {
                side /= l;
                forward /= l;
            }

            let x = side * Math.cos(cameraYaw) - forward * Math.sin(cameraYaw);
            let z = -side * Math.sin(cameraYaw) - forward * Math.cos(cameraYaw);

            const inputLength = Math.hypot(x, z);
            if (inputLength > 0.01) {
                me.rotation.y = Math.atan2(x, z);
            }
            // Smooth acceleration and braking prevent the instant, slippery movement
            // that feels especially awkward on touch screens.
            moveVelocity.lerp(new T.Vector2(x, z), 1 - Math.exp(-13 * dt));
            const push = Math.min(1, Math.hypot(joy.x, joy.y));
            const moveSpeed = 3.2 + push * 5.2; // gentle push walks; full stick runs
            const nextX = me.position.x + moveVelocity.x * moveSpeed * dt;
            const nextZ = me.position.z + moveVelocity.y * moveSpeed * dt;
            // Simple capsule-vs-circle park collision: resolve X and Z separately
            // so players slide along scenery instead of walking through it.
            const solids = [
                // Solid table footprint; walk around it instead of through it.
                [12,12,1.72],
                // Entrance gate supports.
                [-4.2,-7.5,0.58], [4.2,-7.5,0.58]
            ];
            const blocked = (x,z) => solids.some(([sx,sz,r]) => Math.hypot(x-sx,z-sz) < r + 0.48);
            if (!blocked(nextX, me.position.z)) me.position.x = nextX;
            if (!blocked(me.position.x, nextZ)) me.position.z = nextZ;

            if (keys.Space && me.position.y < 0.03) {
                vy = 6;
            }

            vy -= 18 * dt;
            me.position.y = Math.max(0, me.position.y + vy * dt);

            if (!me.position.y) {
                vy = 0;
            }
        }

        if (ride && ride !== 'bench' && ride !== 'coupleswing' && rideTime > 40) endRide();
        me.scale.setScalar(ride ? 0.65 : 1);
        $('getoff').classList.toggle('hidden', !ride);

        me.position.x = T.MathUtils.clamp(me.position.x, -72, 55);
        me.position.z = T.MathUtils.clamp(me.position.z, -72, 48);

        cameraTarget.set(me.position.x, me.position.y + 1.25, me.position.z);
        if (newYearVoyageActive) cameraTarget.set(0, 15, 0);
        if (activeCouple) {
            cameraTarget.lerp(activeCouple.partner.position, 0.5);
            if (activeCouple.kind === 'dance') {
                const t = clock.elapsedTime - activeCouple.start;
                cameraYaw = activeCouple.cameraYaw + Math.sin(t * 0.32) * 0.62;
                cameraPitch = 0.2 + Math.sin(t * 0.21) * 0.035;
                cameraDistance = 7.4;
            } else {
                cameraYaw = activeCouple.cameraYaw;
                cameraPitch = 0.24;
                cameraDistance = 7.2;
            }
        }
        const horizontal = Math.cos(cameraPitch) * cameraDistance;
        const desiredCamera = new T.Vector3(
            cameraTarget.x + Math.sin(cameraYaw) * horizontal,
            cameraTarget.y + Math.sin(cameraPitch) * cameraDistance + 0.45,
            cameraTarget.z + Math.cos(cameraYaw) * horizontal
        );
        // Keep the follow camera above the sampled terrain and inside the world bounds.
        desiredCamera.x = T.MathUtils.clamp(desiredCamera.x, -185, 185);
        desiredCamera.z = T.MathUtils.clamp(desiredCamera.z, -185, 185);
        const groundY = terrainHeight(desiredCamera.x, desiredCamera.z);
        desiredCamera.y = Math.max(desiredCamera.y, groundY + 1.35);

        if (!cameraReady) {
            cam.position.copy(desiredCamera);
            cameraReady = true;
        } else {
            cam.position.lerp(desiredCamera, 1 - Math.pow(0.0008, dt));
        }
        cam.lookAt(cameraTarget);

        near = null;
        let dmin = 99;

        for (let p of points) {
            let d = Math.hypot(
                me.position.x - p[1],
                me.position.z - p[2]
            );

            if (d < p[3] && d < dmin) {
                near = p;
                dmin = d;
            }
        }

        $('interact').classList.toggle('hidden', !near || !!ride || !!activeCouple);

        $('hint').textContent = near
            ? 'Nearby: ' + near[0] + ' — tap INTERACT'
            : 'Walk near a ride and tap INTERACT.';

        if (socket && socket.connected && performance.now() - last > 90) {
            socket.volatile.emit('move', {
                x: me.position.x,
                y: me.position.y,
                sit: ride ? 1 : 0,
                ride,
                z: me.position.z,
                rot: me.rotation.y
            });

            last = performance.now();
        }
    }

    for (const [id, o] of others) {
        if (activeCouple && o === activeCouple.partner) {
            o.position.lerp(activeCouple.remoteTarget, 1 - Math.exp(-5.5 * dt));
            o.rotation.y += Math.atan2(Math.sin(activeCouple.remoteYaw - o.rotation.y), Math.cos(activeCouple.remoteYaw - o.rotation.y)) * (1 - Math.exp(-7 * dt));
            continue;
        }
        const t = o.userData.target;
        if (!t) continue;
        const k = 1 - Math.pow(0.0001, dt);
        o.position.lerp(t, k);
        o.rotation.y += Math.atan2(Math.sin(t.rot - o.rotation.y), Math.cos(t.rot - o.rotation.y)) * k;
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i], p = b.pts.geometry.attributes.position;
        b.age += dt;
        if (b.targets) {
            const progress = Math.min(1, b.age / b.formTime);
            const eased = progress * progress * (3 - 2 * progress);
            for (let j = 0; j < b.targets.length; j++) {
                const a = b.starts[j], target = b.targets[j];
                const twinkle = progress > 0.92 ? Math.sin(b.age * 8 + j) * 0.035 : 0;
                p.setXYZ(j, a.x + (target.x - a.x) * eased + twinkle,
                    a.y + (target.y - a.y) * eased + twinkle,
                    a.z + (target.z - a.z) * eased);
            }
        } else {
            b.vel.forEach((d, j) => {
                d.y -= 3 * dt;
                p.setXYZ(j, p.getX(j) + d.x * dt, p.getY(j) + d.y * dt, p.getZ(j) + d.z * dt);
            });
            b.vel.forEach(d => d.multiplyScalar(1 - dt * 0.22));
        }
        p.needsUpdate = true;
        const life = b.life || 2.35;
        b.pts.material.opacity = b.targets ? Math.min(1, b.age * 2) * Math.max(0, 1 - Math.max(0, b.age - b.formTime) / (life - b.formTime)) : Math.max(0, 1 - b.age / life);
        if (b.age > life) {
            scene.remove(b.pts);
            b.pts.geometry.dispose();
            b.pts.material.dispose();
            bursts.splice(i, 1);
        }
    }

    // Hide the carousel roof when it would block the camera.
    roof.visible = Math.hypot(cam.position.x, cam.position.z - 20) > 8;

    drift(lanterns, dt * 0.7, 32, 4);
    drift(petals, -dt * 0.8, 12, 0);

    // Swing arms and legs while walking.
    for (const o of [me, ...others.values()]) {
        if (!o) continue;
        const u = o.userData;
        const moved = u.lastX === undefined ? 0 : Math.hypot(o.position.x - u.lastX, o.position.z - u.lastZ);
        u.lastX = o.position.x;
        u.lastZ = o.position.z;
        const intensity = Math.min(1, moved * 7);
        const swing = !(o === me && ride) ? Math.sin(clock.elapsedTime * 10.5) * 0.62 * intensity : 0;
        if (!(o === me && ride === 'bench')) {
            for (const [part, side, baseX] of u.limbs) part.rotation.x = baseX + swing * side;
        }
        const pose = u.couplePose;
        // Reset all arm axes every frame first. Previously only X was reset,
        // leaving old Z rotations stuck after the gesture finished.
        for (const arm of (u.armLimbs || [])) {
            const side = arm.position.x < 0 ? -1 : 1;
            arm.rotation.y = 0;
            arm.rotation.z = side * 0.08;
        }
        if (pose && clock.elapsedTime < pose.until) {
            const t = clock.elapsedTime - pose.start;
            const partner = o === me ? [...others.values()][0] : me;
            let toward = 1;
            if (partner) {
                const local = partner.position.clone().sub(o.position).applyQuaternion(o.quaternion.clone().invert());
                toward = local.x >= 0 ? 1 : -1;
            }
            if (pose.kind === 'embrace') {
                // Warm two-arm hug: both hands lift and wrap toward the chest.
                for (const arm of (u.armLimbs || [])) {
                    const side = arm.position.x < 0 ? -1 : 1;
                    arm.rotation.set(-0.52, 0, -side * 0.82);
                }
            } else if (pose.kind === 'hands') {
                // Only the arm on the partner-facing side reaches across.
                for (const arm of (u.armLimbs || [])) {
                    const side = arm.position.x < 0 ? -1 : 1;
                    arm.rotation.set(-0.12, 0, side === toward ? side * 1.12 : side * 0.02);
                }
            } else if (pose.kind === 'dance') {
                // Alternating gentle sway with one raised hand and one open arm.
                const wave = Math.sin(t * 3.8) * 0.13;
                for (const arm of (u.armLimbs || [])) {
                    const side = arm.position.x < 0 ? -1 : 1;
                    arm.rotation.set(-0.36 + wave, 0, side * (side === toward ? 0.78 : 0.42) + wave);
                }
                o.rotation.y = pose.baseYaw + Math.sin(t * 2.4) * 0.035;
            }
        } else if (pose) {
            u.couplePose = null;
        }
    }

    // Limit mobile GPU submission to ~40 FPS while keeping input/physics updates smooth.
    if (mobileQuality) {
        const now = performance.now();
        if (now - lastMobileRender < 33.3) return;
        lastMobileRender = now;
    }
    if (cakeCutDone && cakeCutProgress < 1) {
        cakeCutProgress = Math.min(1, cakeCutProgress + dt * 0.55);
        const spread = T.MathUtils.smoothstep(cakeCutProgress,0,1) * 0.34;
        cakeHalfA.position.x = -spread; cakeHalfB.position.x = spread;
        icingA.position.x = -spread; icingB.position.x = spread;
        cakeHalfA.rotation.y = -spread * 0.28; cakeHalfB.rotation.y = spread * 0.28;
        cakeFlame.visible = cakeCutProgress < 0.3;
        if(cakeCutProgress >= 1) { cakeCutProgress = 1; }
    }
    ren.render(scene, cam);
}

frame();

// Lightweight 2D character preview fallback for phones that reject a second WebGL context.
function drawCharacterPreviewFallback() {
    let canvas = $('preview');
    if (!canvas) return;
    if (canvas.dataset.preview2d !== '1') {
        const replacement = document.createElement('canvas');
        replacement.id = 'preview';
        replacement.setAttribute('aria-label', 'Character preview');
        replacement.style.cssText = canvas.style.cssText;
        replacement.className = canvas.className;
        replacement.width = 360; replacement.height = 420;
        canvas.replaceWith(replacement);
        canvas = replacement;
        canvas.dataset.preview2d = '1';
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cfg = readCharacterStudio(), girl = $('look')?.value === 'girl';
    const skin = cfg.skin || '#f2c29b', hair = cfg.hairColor || '#30251f';
    const top = cfg.topColor || (girl ? '#d85b9b' : '#4a6cf7');
    const bottom = cfg.bottomColor || '#34385e', shoe = cfg.shoeColor || '#ff7eb6';
    ctx.clearRect(0,0,360,420);
    const bg=ctx.createRadialGradient(180,150,20,180,210,250);
    bg.addColorStop(0,'#8c579d'); bg.addColorStop(1,'#211438');
    ctx.fillStyle=bg; ctx.fillRect(0,0,360,420);
    ctx.fillStyle='#140b24aa'; ctx.beginPath(); ctx.ellipse(180,382,90,17,0,0,Math.PI*2); ctx.fill();
    ctx.lineCap='round';
    ctx.strokeStyle=skin; ctx.lineWidth=25;
    ctx.beginPath();ctx.moveTo(128,210);ctx.lineTo(95,290);ctx.moveTo(232,210);ctx.lineTo(265,290);ctx.stroke();
    ctx.fillStyle=top;ctx.beginPath();ctx.roundRect(116,165,128,145,32);ctx.fill();
    ctx.fillStyle=bottom;ctx.beginPath();ctx.roundRect(126,290,49,76,12);ctx.roundRect(185,290,49,76,12);ctx.fill();
    ctx.fillStyle=shoe;ctx.beginPath();ctx.roundRect(116,355,64,22,10);ctx.roundRect(180,355,64,22,10);ctx.fill();
    ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(180,112,58,68,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=hair;ctx.beginPath();ctx.ellipse(180,77,61,42,0,Math.PI,Math.PI*2);ctx.fill();
    if (girl) { ctx.beginPath();ctx.roundRect(119,75,20,110,12);ctx.roundRect(221,75,20,110,12);ctx.fill(); }
    ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(158,119,9,12,0,0,Math.PI*2);ctx.ellipse(202,119,9,12,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=cfg.eyeColor||'#30251f';ctx.beginPath();ctx.arc(158,120,5,0,Math.PI*2);ctx.arc(202,120,5,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#8a405a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(180,139,14,.2,Math.PI-.2);ctx.stroke();
    if (cfg.accessory==='Crown') {ctx.fillStyle='#ffd166';ctx.beginPath();ctx.moveTo(137,54);ctx.lineTo(146,20);ctx.lineTo(180,43);ctx.lineTo(214,20);ctx.lineTo(223,54);ctx.closePath();ctx.fill();}
    else if (cfg.accessory==='Glasses') {ctx.strokeStyle='#272039';ctx.lineWidth=5;ctx.strokeRect(143,107,30,23);ctx.strokeRect(187,107,30,23);ctx.beginPath();ctx.moveTo(173,117);ctx.lineTo(187,117);ctx.stroke();}
    else if (cfg.accessory==='Flower') {ctx.fillStyle='#ff9fcf';for(let i=0;i<5;i++){const a=i*Math.PI*2/5;ctx.beginPath();ctx.arc(224+Math.cos(a)*10,69+Math.sin(a)*10,9,0,Math.PI*2);ctx.fill();}}
}
// Live studio preview uses a separate lightweight scene and reuses the same avatar builder.
let previewRenderer = null, previewScene = null, previewCamera = null, previewAvatar = null;
function initCharacterPreview() {
    // A 2D preview is intentional: it avoids allocating a second WebGL context
    // on mobile, so the game renderer always keeps its context for the actual park.
    drawCharacterPreviewFallback();
}

function renderCharacterPreview() {
    if (previewRenderer && previewScene && previewCamera) previewRenderer.render(previewScene, previewCamera);
}
function updateCharacterPreview() {
    drawCharacterPreviewFallback();
}

// Controls
$('interact').onclick = () => {
    if (near) mini(near[4]);
};

$('jump').addEventListener('pointerdown', e => { e.preventDefault();
    if (me && me.position.y < 0.05) {
        vy = 6;
    }
});

// Touch-first build: no keyboard controls are required.
// Keep the view correct after rotation or window resize.
addEventListener('resize', () => {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    ren.setSize(innerWidth, innerHeight);
});

// Browser-generated, copyright-free ambient soundscape. Audio starts only
// after the player taps the sound button (mobile autoplay policy).
// These are read by the animation loop before the audio UI is initialized.
var soundOn = false;
var audioContext = null;
var ambientGain = null;
var soundStartedAt = 0;
var lastBirdChirp = 0;
function startDreamlandSound(){
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if(!AudioCtx) { say('Audio is not supported on this browser'); return; }
    if(!audioContext) {
        audioContext = new AudioCtx();
        ambientGain = audioContext.createGain();
        ambientGain.gain.value = 0;
        ambientGain.connect(audioContext.destination);
        const pad = audioContext.createOscillator();
        const pad2 = audioContext.createOscillator();
        const filter = audioContext.createBiquadFilter();
        const padGain = audioContext.createGain();
        pad.type='sine'; pad.frequency.value=174.61;
        pad2.type='sine'; pad2.frequency.value=261.63;
        filter.type='lowpass'; filter.frequency.value=520;
        padGain.gain.value=.12;
        pad.connect(filter); pad2.connect(filter); filter.connect(padGain); padGain.connect(ambientGain);
        pad.start(); pad2.start();
    }
    audioContext.resume();
    ambientGain.gain.cancelScheduledValues(audioContext.currentTime);
    ambientGain.gain.setTargetAtTime(soundOn ? 0 : 0.22,audioContext.currentTime,.35);
    soundOn=!soundOn;
    $('soundToggle').textContent=soundOn?'🔊 Sound ON':'🔇 Sound OFF';
    say(soundOn?'Soft Dreamland ambience on 💗':'Sound off');
}
$('soundToggle').onclick = startDreamlandSound;

$('fxquality').textContent = cinematicEffects ? '✨ FX: ON' : '✨ FX: LOW';
$('fxquality').onclick = () => {
    cinematicEffects = !cinematicEffects;
    $('fxquality').textContent = cinematicEffects ? '✨ FX: ON' : '✨ FX: LOW';
    say(cinematicEffects ? 'Extra visual effects enabled' : 'Performance mode enabled');
};

$('heart').onclick = () => {
    if (!me) return;
    burst(me.position.x, me.position.y + 2.5, me.position.z, 0xff5fae, 2);
    socket?.emit('ride', 'a heart');
};

$('chatbtn').onclick = () => $('chat').classList.toggle('hidden');

$('getoff').onclick = endRide;
$('boom').onclick = () => {
    if (!me) return;
    wish();
    socket?.emit('ride', 'Fireworks');
};

// Unified multi-touch controls: left thumb moves, right thumb looks, two look fingers zoom.
const joyEl = $('joy');
const stick = $('stick');
const lookPointers = new Map();
let stickId = null;
let stickOrigin = null;
let pinchDistance = 0;

function updateStick(e) {
    if (!stickOrigin) return;
    let x = e.clientX - stickOrigin.x;
    let y = e.clientY - stickOrigin.y;
    const length = Math.hypot(x, y);
    const scale = Math.min(1, 42 / (length || 1));
    x *= scale;
    y *= scale;
    const dead = Math.hypot(x, y) < 6;
    joy.x = dead ? 0 : x / 42;
    joy.y = dead ? 0 : y / 42;
    stick.style.transform = `translate(${x}px,${y}px)`;
}

function endStick() {
    stickId = null;
    stickOrigin = null;
    joy.x = 0;
    joy.y = 0;
    stick.style.transform = '';
}

function onTouchDown(e) {
    if (activeCouple && e.target === ren.domElement) return;
    if (e.pointerType === 'mouse') return;
    const onStick = joyEl.contains(e.target);
    const onWorld = e.target === ren.domElement;
    if (!onStick && !onWorld) return;
    e.preventDefault();

    const lowerLeftZone = e.clientX < innerWidth * 0.30 && e.clientY > innerHeight * 0.45;
    if (stickId === null && (onStick || (onWorld && lowerLeftZone))) {
        if (onStick) {
            const r = joyEl.getBoundingClientRect();
            stickOrigin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        } else {
            stickOrigin = { x: e.clientX, y: e.clientY };
        }
        stickId = e.pointerId;
        try { (onStick ? joyEl : ren.domElement).setPointerCapture(e.pointerId); } catch {}
        updateStick(e);
        return;
    }

    if (onWorld) {
        lookPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { ren.domElement.setPointerCapture(e.pointerId); } catch {}
        pinchDistance = 0;
        cameraDrag = lookPointers.size === 1
            ? { id: e.pointerId, x: e.clientX, y: e.clientY }
            : null;
    }
}

function onTouchMove(e) {
    if (activeCouple && e.pointerId !== stickId) return;
    if (e.pointerId === stickId) {
        e.preventDefault();
        updateStick(e);
        return;
    }
    const previous = lookPointers.get(e.pointerId);
    if (!previous) return;
    lookPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (lookPointers.size >= 2) {
        const [a, b] = [...lookPointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance > 0) {
            cameraDistance = T.MathUtils.clamp(
                cameraDistance * pinchDistance / Math.max(1, distance), 6.5, 30
            );
        }
        pinchDistance = distance;
        cameraDrag = null;
        return;
    }

    if (cameraDrag?.id === e.pointerId) {
        cameraYaw -= (e.clientX - previous.x) * 0.006;
        cameraPitch = T.MathUtils.clamp(
            cameraPitch + (e.clientY - previous.y) * 0.004, -0.12, 0.82
        );
    }
}

function onTouchEnd(e) {
    if (e.pointerId === stickId) endStick();
    lookPointers.delete(e.pointerId);
    pinchDistance = 0;
    if (cameraDrag?.id === e.pointerId) cameraDrag = null;
    if (lookPointers.size === 1) {
        const [id, point] = [...lookPointers.entries()][0];
        cameraDrag = { id, x: point.x, y: point.y };
    }
}

for (const type of ['pointerdown']) {
    joyEl.addEventListener(type, onTouchDown, { passive: false });
    ren.domElement.addEventListener(type, onTouchDown, { passive: false });
}
addEventListener('pointermove', onTouchMove, { passive: false });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, onTouchEnd);
addEventListener('blur', () => { endStick(); lookPointers.clear(); cameraDrag = null; pinchDistance = 0; });

loadCharacterStudio();
function chooseAvatarType(type) {
    const look = type === 'girl' ? 'girl' : 'boy';
    $('look').value = look;
    // Give each avatar a clear, distinct starting silhouette and palette.
    const presets = look === 'girl'
        ? { hair:'Long', hairColor:'#3b2435', top:'Jacket', topColor:'#d85b9b', bottom:'Skirt', bottomColor:'#56345f', shoeColor:'#f4b2d0', eyes:'Big' }
        : { hair:'Spiky', hairColor:'#30251f', top:'Hoodie', topColor:'#4a6cf7', bottom:'Pants', bottomColor:'#34385e', shoeColor:'#ff7eb6', eyes:'Normal' };
    for (const [key, value] of Object.entries(presets)) {
        const el = $('char' + key[0].toUpperCase() + key.slice(1));
        if (el) el.value = value;
    }
    characterConfig = { ...readCharacterStudio(), ...presets };
    document.querySelectorAll('.avatarChoice').forEach(button => {
        const selected = button.dataset.look === look;
        button.classList.toggle('on', selected);
        button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    updateCharacterPreview();
}
document.querySelectorAll('.avatarChoice').forEach(button => {
    button.addEventListener('click', () => chooseAvatarType(button.dataset.look));
});
initCharacterPreview();
for (const id of ['charAccessory','charHair','charFace','charEyes','charTop','charBottom','charSkin','charHairColor','charEyeColor','charTopColor','charBottomColor','charShoeColor','look']) $(id)?.addEventListener('change', updateCharacterPreview);
$('saveCharacter')?.addEventListener('click', () => {
    characterConfig = readCharacterStudio();
    try { localStorage.setItem('dreamlandChar', JSON.stringify(characterConfig)); $('characterSaved').textContent='Saved! Your next park entry will use this look. 💗'; }
    catch { $('characterSaved').textContent='Could not save on this browser.'; }
});

// Multiplayer connection
$('join').addEventListener('click', () => {
    const joinButton = $('join'), status = $('status');
    if (!joinButton || joinButton.disabled) return;
    if (typeof window.io !== 'function') {
        status.textContent = 'Connection library not loaded';
        say('Connection library did not load. Please refresh and try again.');
        return;
    }

    if (socket) socket.disconnect();
    const name = $('name')?.value.trim() || 'Player';
    const room = $('room')?.value.trim().toUpperCase() || 'SHIVUU2027';
    const look = $('look')?.value || 'boy';
    let joined = false;
    let joinTimer = null;

    joinButton.disabled = true;
    joinButton.textContent = 'CONNECTING…';
    status.textContent = 'Connecting to Dreamland…';
    const entryStatus = $('entryStatus'); if (entryStatus) entryStatus.textContent = 'CONNECTING TO YOUR WORLD…';

    const finishJoin = data => {
        if (joined || !data || !Array.isArray(data.players)) return;
        try {
            myId = data.id || socket?.id || '';
            characterConfig = readCharacterStudio();
            const nextMe = avatar(name, look, characterConfig);
            const previous = me?.position?.clone();
            if (previous) nextMe.position.copy(previous);
            else { nextMe.position.set(-64.5, 0, 0); nextMe.rotation.y = Math.PI / 2; }

            for (const player of others.values()) scene.remove(player);
            others.clear();
            for (const player of data.players) {
                if (!player || player.id === myId) continue;
                try {
                    const remote = avatar(player.name || 'Player', player.look, player.character || {});
                    remote.position.set(Number(player.x) || 0, 0, Number(player.z) || 0);
                    remote.rotation.y = Number(player.rot) || 0;
                    others.set(player.id, remote);
                } catch (remoteError) {
                    console.error('Could not create remote player', remoteError);
                }
            }
            if (me) scene.remove(me);
            me = nextMe;
            joined = true;
            window.__dreamlandJoined = true;
            if (joinTimer) clearTimeout(joinTimer);
            status.textContent = 'Connected — ' + (others.size + 1) + ' player(s)';
            if (entryStatus) entryStatus.textContent = 'CONNECTED';
            joinButton.disabled = false;
            joinButton.textContent = 'ENTER DREAMLAND ✦';
            $('modal').classList.add('hidden');
            $('exit').classList.remove('hidden');
            say('Welcome to Dreamland, ' + name + '! 💗');
        } catch (error) {
            console.error('Dreamland player entry failed', error);
            status.textContent = 'Player setup failed: ' + (error?.message || 'unknown error').slice(0, 80);
            joinButton.disabled = false;
            joinButton.textContent = 'Try again ✨';
            if (joinTimer) clearTimeout(joinTimer);
        }
    };

    try {
        socket = window.io(window.location.origin, {
            path: '/socket.io/',
            transports: ['polling', 'websocket'],
            upgrade: true,
            rememberUpgrade: false,
            forceNew: true,
            reconnection: true,
            reconnectionAttempts: 6,
            reconnectionDelay: 1000,
            timeout: 15000
        });
        socket.on('connect', () => {
            status.textContent = 'Connected — entering the park…';
            socket.emit('join', { name, room, look, character: characterConfig }, result => {
                if (result?.ok === false) {
                    if (joinTimer) clearTimeout(joinTimer);
                    status.textContent = result.message || 'Could not join room';
                    joinButton.disabled = false;
                    joinButton.textContent = 'Try again ✨';
                    return;
                }
                // The server acknowledgement carries the same joined payload as
                // the event, so entry succeeds even if that event is missed.
                if (result?.players) finishJoin(result);
            });
            joinTimer = setTimeout(() => {
                if (joined) return;
                status.textContent = 'Server did not confirm entry — tap Try again';
                joinButton.disabled = false;
                joinButton.textContent = 'Try again ✨';
                socket.disconnect();
            }, 12000);
        });

        socket.on('joined', finishJoin);
        socket.on('connect_error', error => {
            if (joined) return;
            status.textContent = 'Connection failed: ' + (error?.message || 'server unavailable').slice(0, 70);
            joinButton.disabled = false;
            joinButton.textContent = 'TRY AGAIN ✦';
            if (joinTimer) clearTimeout(joinTimer);
        });
        socket.on('coupleRequest', request => showCoupleRequest(request));
        socket.on('coupleDeclined', info => say((info?.by || 'Your partner') + ' declined for now 💗'));
        socket.on('coupleStart', data => startCoupleSession(data));
        socket.on('coupleEnd', data => {
            if (activeCouple && data?.by !== myId) endCouple(false);
        });
        socket.on('playerJoined', player => {
            if (!player || !player.id || player.id === myId || others.has(player.id)) return;
            others.set(player.id, avatar(player.name || 'Player', player.look, player.character || {}));
            say((player.name || 'Someone') + ' joined the park!');
            status.textContent = 'Connected — ' + (others.size + 1) + ' player(s)';
        });
        socket.on('playerMove', player => {
            const remote = player && others.get(player.id);
            if (!remote) return;
            remote.userData.target = Object.assign(new T.Vector3(player.x, player.y, player.z), { rot: player.rot, sit: player.sit, ride: player.ride || '' });
            remote.scale.setScalar(player.sit ? 0.65 : 1);
        });
        socket.on('playerLeft', player => {
            const remote = player && others.get(player.id);
            if (remote) {
                scene.remove(remote);
                others.delete(player.id);
                say((player.name || 'Someone') + ' left the park');
            }
            status.textContent = 'Connected — ' + (others.size + 1) + ' player(s)';
        });
        socket.on('chat', message => {
            if (!message) return;
            if (String(message.text || '').startsWith('~')) return together(message);
            const line = document.createElement('div');
            line.textContent = (message.name || 'Player') + ': ' + (message.text || '');
            $('log').append(line);
            $('chat').classList.remove('hidden');
            $('log').scrollTop = $('log').scrollHeight;
        });
        socket.on('full', () => {
            if (joinTimer) clearTimeout(joinTimer);
            socket.disconnect();
            joinButton.disabled = false;
            joinButton.textContent = 'Try again ✨';
            status.textContent = 'Room is full';
            say('That room already has two players. Try another room code.');
        });
        socket.on('ride', message => {
            if (message?.ride === 'Fireworks') wish();
            if (message?.ride === 'New Year Voyage' && !newYearVoyageActive) startNewYearVoyage(false);
            if (message?.ride === 'Cake Cut') playCakeCut(false);
            if (message?.ride === 'Sit Bench' && !ride && me) { ride='bench'; rideOrigin={x:me.position.x,z:me.position.z}; me.position.set(-9,0,8); me.rotation.y=0.5; $('getoff').classList.remove('hidden'); }
            if (['ferris', 'coaster', 'carousel', 'coupleswing'].includes(message?.ride)) {
                $('sit').classList.remove('hidden');
                $('sit').onclick = () => {
                    if (!me) return;
                    endRide();
                    near = null;
                    startRide(message.ride);
                };
                setTimeout(() => $('sit').classList.add('hidden'), 15000);
            }
            if (message?.ride === 'a heart') {
                const o = others.values().next().value;
                if (o) burst(o.position.x, o.position.y + 2.5, o.position.z, 0xff5fae, 2);
            }
            if (message) say((message.name || 'Someone') + ' is enjoying ' + message.ride + '!');
        });
        socket.on('connect_error', error => {
            if (joinTimer) clearTimeout(joinTimer);
            status.textContent = 'Connection failed — tap Try again';
            joinButton.disabled = false;
            joinButton.textContent = 'Try again ✨';
            say('Connection failed: ' + (error.message || 'check internet and try again'));
        });
        socket.on('disconnect', reason => {
            if (joinTimer) clearTimeout(joinTimer);
            if (activeCouple) endCouple(false);
            if (!joined) {
                joinButton.disabled = false;
                joinButton.textContent = 'Try again ✨';
            }
            status.textContent = joined ? 'Not connected' : 'Connection closed — tap Try again';
            if (reason !== 'io client disconnect') say('Connection lost. Please try entering again.');
        });
    } catch (error) {
        status.textContent = 'Could not start connection';
        joinButton.disabled = false;
        joinButton.textContent = 'Try again ✨';
        say('Could not start the game connection: ' + (error?.message || 'unknown error'));
    }
});

$('exit').addEventListener('click', () => {
    if (activeCouple) endCouple(false);
    if (socket) socket.disconnect();
    socket = null;
    myId = '';
    ride = '';
    rideTime = 0;
    for (const remote of others.values()) scene.remove(remote);
    others.clear();
    if (me) scene.remove(me);
    me = null;
    $('modal').classList.remove('hidden');
    $('exit').classList.add('hidden');
    $('status').textContent = 'Not connected';
});

function sendChat() {
    const field = $('msg');
    const value = field.value.trim();
    if (!value || !socket || !socket.connected) return;
    socket.emit('chat', value);
    field.value = '';
}
$('send').addEventListener('click', sendChat);
$('msg').addEventListener('keydown', event => {
    if (event.key === 'Enter') sendChat();
});

// New Year countdown and midnight surprise.
const midnight = new Date(2027, 0, 1).getTime();
let celebrated = false;
setInterval(() => {
    if (!me) return;
    const left = Math.ceil((midnight - Date.now()) / 1000);
    const banner = $('newyear');
    banner.classList.remove('hidden');
    if (left > 0) {
        const h = Math.floor(left / 3600), min = Math.floor(left / 60) % 60, sec = left % 60;
        banner.textContent = `New Year in ${h}h ${min}m ${sec}s ✨`;
        return;
    }
    banner.classList.add('hidden');
    if (!celebrated) {
        celebrated = true;
        wish();
        setInterval(() => me && fireworks(), 12000);
    }
}, 1000);
