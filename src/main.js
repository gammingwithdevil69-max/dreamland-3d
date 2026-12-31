import * as T from '/vendor/three.module.js';

const scene = new T.Scene();
scene.background = new T.Color(0x170d35);
scene.fog = new T.Fog(0x170d35, 45, 110);

const cam = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 320);
const ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });

// Crisp rendering and softer, more natural lighting.
ren.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
ren.setSize(innerWidth, innerHeight);
ren.outputColorSpace = T.SRGBColorSpace;
ren.toneMapping = T.ACESFilmicToneMapping;
ren.toneMappingExposure = 1.22;
ren.shadowMap.enabled = true;
ren.shadowMap.type = T.PCFSoftShadowMap;
ren.domElement.style.touchAction = 'none';
ren.domElement.style.position = 'fixed';
ren.domElement.style.inset = '0';
ren.domElement.style.zIndex = '0';
document.body.append(ren.domElement);

// Keep the renderer and camera matched to phone rotation and browser resizing.
function resizeGame() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
    ren.setSize(width, height);
    ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
}
window.addEventListener('resize', resizeGame, { passive: true });
window.addEventListener('orientationchange', () => setTimeout(resizeGame, 120), { passive: true });


// Third-person orbit camera. Drag the world to look around; wheel/pinch zooms.
let cameraYaw = 0;
let cameraPitch = 0.28;
let cameraDistance = 17;
let cameraDrag = null;
let cameraTarget = new T.Vector3();
let cameraReady = false;

scene.add(new T.HemisphereLight(0xf4eaff, 0x443052, 2.15));

let sun = new T.DirectionalLight(0xffe4f5, 3.0);
sun.position.set(-15, 28, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 55;
sun.shadow.camera.bottom = -55;
sun.shadow.bias = -0.00025;
scene.add(sun);

let glow = new T.PointLight(0xff70c7, 100, 60);
glow.position.set(0, 10, 0);
scene.add(glow);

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

// Soft landscaped park ground with a subtle procedural grass texture.
const groundCanvas = document.createElement('canvas');
groundCanvas.width = groundCanvas.height = 512;
const groundCtx = groundCanvas.getContext('2d');
groundCtx.fillStyle = '#426b5d';
groundCtx.fillRect(0, 0, 512, 512);
for (let i = 0; i < 14500; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const shade = ['#8eaa78', '#244b3d', '#b0bd83', '#416d4e', '#d0c58b'][i % 5];
    groundCtx.strokeStyle = shade;
    groundCtx.globalAlpha = 0.24 + Math.random() * 0.38;
    groundCtx.lineWidth = 1 + Math.random() * 1.5;
    groundCtx.beginPath();
    groundCtx.moveTo(x, y);
    groundCtx.lineTo(x + (Math.random() - .5) * 5, y - 2 - Math.random() * 5);
    groundCtx.stroke();
}
groundCtx.globalAlpha = 1;
const groundTexture = new T.CanvasTexture(groundCanvas);
groundTexture.wrapS = groundTexture.wrapT = T.RepeatWrapping;
groundTexture.repeat.set(7, 7);
const groundMaterial = new T.MeshStandardMaterial({ map: groundTexture, color: 0xffffff, roughness: 1 });
let floor = mesh(scene, new T.CircleGeometry(58, 120), groundMaterial, 0, -0.2, 0);
floor.rotation.x = -Math.PI / 2;

let ring = mesh(scene, new T.RingGeometry(10, 13, 80), M(0x80577f), 0, 0.01, 0);
ring.rotation.x = -Math.PI / 2;

// Landscaped trees: tapered trunks, layered natural canopies and soft leaf tones.
const bark = M(0x604334);
const canopyMats = [M(0x285b49), M(0x39775a), M(0x4b8967), M(0x6b9b70)];
for (let i = 0; i < 34; i++) {
    const a = i * 2.399;
    const r = 21 + (i % 5) * 3.1;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const trunk = mesh(scene, new T.CylinderGeometry(0.2, 0.34, 2.7, 12), bark, x, 1.35, z);
    trunk.castShadow = true;
    const crown = new T.Group();
    crown.position.set(x, 3.0, z);
    scene.add(crown);
    const mat = canopyMats[i % canopyMats.length];
    ball(crown, 0, 0.35, 0, 1.55, mat);
    ball(crown, -0.82, -0.05, 0.18, 1.05, mat);
    ball(crown, 0.78, -0.02, -0.12, 1.12, mat);
    ball(crown, 0.05, 0.95, -0.08, 1.02, canopyMats[(i + 1) % canopyMats.length]);
}

// Player character
function avatar(name, body, hair) {
    const g = new T.Group();
    const skin = M(0xffd1bd);
    const outfit = M(body);
    const hairMat = M(hair);

    // Rounded proportions, layered outfit and proper shoes.
    mesh(g, new T.CapsuleGeometry(0.34, 0.48, 5, 12), outfit, 0, 0.93, 0);
    ball(g, 0, 1.66, 0, 0.39, skin);
    ball(g, 0, 1.91, -0.035, 0.42, hairMat);
    ball(g, -0.31, 1.66, -0.01, 0.15, hairMat);
    ball(g, 0.31, 1.66, -0.01, 0.15, hairMat);

    // Eyes, highlights and a tiny smile.
    for (const x of [-0.135, 0.135]) {
        ball(g, x, 1.68, 0.345, 0.065, white);
        ball(g, x, 1.68, 0.397, 0.033, dark);
        ball(g, x - 0.01, 1.70, 0.423, 0.012, white);
    }
    const smile = mesh(g, new T.TorusGeometry(0.075, 0.012, 6, 16, Math.PI), dark, 0, 1.53, 0.365);
    smile.rotation.z = Math.PI;

    // Arms angled slightly outward; hands and shoes add a finished silhouette.
    for (const side of [-1, 1]) {
        const arm = mesh(g, new T.CapsuleGeometry(0.095, 0.35, 4, 8), skin, side * 0.43, 0.98, 0);
        arm.rotation.z = side * -0.18;
        ball(g, side * 0.48, 0.69, 0.02, 0.105, skin);
        mesh(g, new T.CapsuleGeometry(0.115, 0.22, 4, 8), dark, side * 0.17, 0.22, 0.035);
        ball(g, side * 0.17, 0.12, 0.12, 0.14, dark);
    }

    // Collar and a small glowing heart badge.
    ball(g, 0, 1.24, 0.29, 0.105, gold).scale.set(1.2, 0.5, 0.35);
    ball(g, 0, 1.02, 0.337, 0.055, pink);

    // Floating player nameplate.
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 128;
    const ctx = labelCanvas.getContext('2d');
    ctx.fillStyle = 'rgba(25,12,43,.78)';
    ctx.beginPath();
    ctx.roundRect(20, 12, 472, 104, 48);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,239,.85)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffe5f4';
    ctx.font = 'bold 46px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(name || 'Player').slice(0, 18), 256, 65);
    const labelTexture = new T.CanvasTexture(labelCanvas);
    const label = new T.Sprite(new T.SpriteMaterial({ map: labelTexture, transparent: true, depthWrite: false }));
    label.position.set(0, 2.55, 0);
    label.scale.set(2.15, 0.54, 1);
    g.add(label);

    scene.add(g);
    g.userData.name = name;
    return g;
}

// Ferris wheel
function buildWheel() {
    let g = new T.Group();
    g.position.set(-19, 0, -17);
    scene.add(g);

    cyl(g, 0, 3, 0, 0.35, 6, dark);

    let w = new T.Group();
    w.position.y = 6.2;
    g.add(w);

    mesh(w, new T.TorusGeometry(5.2, 0.14, 10, 60), pink, 0, 0, 0);

    for (let i = 0; i < 12; i++) {
        let a = i * Math.PI / 6;
        let s = box(
            w,
            Math.cos(a) * 2.6,
            Math.sin(a) * 2.6,
            0,
            0.07,
            5.2,
            0.07,
            gold
        );

        s.rotation.z = a;

        let c = new T.Group();
        c.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0);
        box(c, 0, -0.35, 0, 0.9, 0.7, 0.8, purple);
        w.add(c);
    }

    return w;
}

let wheel = buildWheel();

// Roller coaster
let coaster = new T.Group();
coaster.position.set(18, 0, -18);
scene.add(coaster);

let pts = [];

for (let i = 0; i <= 100; i++) {
    let a = i / 100 * Math.PI * 2;
    pts.push(
        new T.Vector3(
            Math.cos(a) * 7,
            2.4 + Math.sin(a * 2) * 1.5,
            Math.sin(a) * 5
        )
    );
}

let curve = new T.CatmullRomCurve3(pts, true);

mesh(
    coaster,
    new T.TubeGeometry(curve, 160, 0.13, 8, true),
    pink,
    0,
    0,
    0
);

let cart = new T.Group();
box(cart, 0, 0, 0, 1.4, 0.5, 1, purple);
coaster.add(cart);

// Carousel
let carousel = new T.Group();
carousel.position.set(0, 0, 20);
scene.add(carousel);

cyl(carousel, 0, 0.3, 0, 5, 0.6, purple);
cyl(carousel, 0, 3, 0, 0.18, 5, gold);

mesh(
    carousel,
    new T.ConeGeometry(5.3, 2, 32),
    pink,
    0,
    5.7,
    0
);

for (let i = 0; i < 8; i++) {
    let a = i * Math.PI / 4;
    let x = Math.cos(a) * 3.5;
    let z = Math.sin(a) * 3.5;

    cyl(carousel, x, 2, z, 0.07, 3.8, gold);
    ball(carousel, x, 1, z, 0.5, white);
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

arcade(16, -1, 0x9c4f9e, 'LOVE TEST');
arcade(19, -1, 0x5356a4, 'HOOPS');
arcade(22, -1, 0x9e5b87, 'CLAW');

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

sign('DREAMLAND', 0, -10);
sign('MOON GARDEN', -27, 13);

// Multiplayer and player state
let me = null;
let socket = null;
let myId = '';
let others = new Map();
let remoteRides = new Map();
let rideSceneType = '';
let rideSceneTime = 0;
let keys = {};
let joy = { x: 0, y: 0 };
let near = null;
let ride = '';
let rideTime = 0;
let rideOrigin = { x: 0, z: 0 };
let vy = 0;
let last = 0;

const points = [
    ['Ferris Wheel 🎡', -19, -17, 8, 'ferris'],
    ['Roller Coaster 🎢', 18, -18, 9, 'coaster'],
    ['Carousel 🎠', 0, 20, 7, 'carousel'],
    ['Love Test 💗', 16, -1, 3, 'love'],
    ['Basketball 🏀', 19, -1, 3, 'hoops'],
    ['Claw Machine 🎁', 22, -1, 3, 'claw'],
    ['Moon Garden 🌸', -27, 13, 8, 'garden'],
    ['New Year Fireworks 🎆', 0, -34, 9, 'fireworks']
];

// Keep the locally-built park as the reliable default. No external model can
// erase the rides, paths, or interaction points when a CDN is unavailable.
let premiumParkReady = true;
function loadPremiumPark() {
    $('hint').textContent = 'Explore Dreamland. Walk near a ride and tap INTERACT.';
}
loadPremiumPark();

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

// Attraction interactions
function mini(id) {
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

    if (id === 'fireworks') {
        popup(
            'New Year Fireworks',
            '🎆',
            'Ready to light up the sky?',
            [[
                'Launch fireworks 🎇',
                () => {
                    for (let i = 0; i < 10; i++) {
                        setTimeout(() => {
                            let l = new T.PointLight(
                                [0xff80c8, 0x9c8aff, 0xffd58a][i % 3],
                                220,
                                35
                            );

                            l.position.set(
                                (Math.random() - 0.5) * 35,
                                8 + Math.random() * 12,
                                -28
                            );

                            scene.add(l);
                            setTimeout(() => scene.remove(l), 800);
                        }, i * 160);
                    }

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
                    if (!socket || !socket.connected) {
                        say('Join the park with both players before starting a ride.');
                        return;
                    }
                    socket.emit('ride', { ride: id, x: me.position.x, z: me.position.z });
                    $('popup').classList.add('hidden');
                    say('You are seated! Waiting for your partner to join this ride. 💗');
                }
            ]]
        );
    }
}

const motes = [];


/* DREAMLAND VISUAL PASS — paths, sky, garden details and landmarks */
{
    const stone = M(0x8d719f);
    const pathCanvas = document.createElement('canvas');
    pathCanvas.width = pathCanvas.height = 512;
    const pc = pathCanvas.getContext('2d');
    pc.fillStyle = '#a99d91'; pc.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 38) for (let x = 0; x < 512; x += 58) {
        const v = Math.floor(145 + Math.random() * 48);
        pc.fillStyle = `rgb(${v},${v-8},${v-15})`;
        pc.fillRect(x+2,y+2,54,34);
        pc.strokeStyle = 'rgba(65,49,47,.35)'; pc.lineWidth = 2; pc.strokeRect(x+2,y+2,54,34);
    }
    const pathTexture = new T.CanvasTexture(pathCanvas);
    pathTexture.wrapS = pathTexture.wrapT = T.RepeatWrapping;
    pathTexture.repeat.set(2, 1);
    const pathMat = new T.MeshStandardMaterial({ map: pathTexture, color: 0xffffff, roughness: 0.9 });
    const leaf = M(0x477d70);
    const flowerMats = [M(0xff9fcf), M(0xc9a5ff), M(0xffdf9f)];
    const glowMat = new T.MeshBasicMaterial({ color: 0xffb8e2 });

    // A softly glowing moon and a star field make the skyline feel intentional.
    const moon = ball(scene, 0, 27, -49, 5.2, new T.MeshBasicMaterial({ color: 0xffe5f3 }));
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
        sizeAttenuation: true
    }));
    scene.add(stars);

    // Wide, flat promenades: a walkable ribbon instead of raised tube-shaped paths.
    function walkway(points, width = 2.8) {
        const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], 0.018, p[1])));
        const divisions = 100;
        const vertices = [];
        const indices = [];
        for (let i = 0; i <= divisions; i++) {
            const t = i / divisions;
            const p = path.getPoint(t);
            const tangent = path.getTangent(t).normalize();
            const nx = -tangent.z, nz = tangent.x;
            vertices.push(p.x + nx * width * 0.5, p.y, p.z + nz * width * 0.5);
            vertices.push(p.x - nx * width * 0.5, p.y, p.z - nz * width * 0.5);
            if (i < divisions) {
                const a = i * 2;
                indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            }
        }
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const road = new T.Mesh(geometry, pathMat);
        road.receiveShadow = true;
        road.castShadow = false;
        scene.add(road);
        return road;
    }
    walkway([[0, -5], [-1, -10], [-8, -14], [-15, -17]]);
    walkway([[0, -5], [5, -9], [12, -13], [18, -18]]);
    walkway([[0, 5], [0, 10], [0, 15], [0, 20]]);
    walkway([[-4, 0], [-11, 3], [-19, 8], [-27, 13]]);
    walkway([[4, 0], [10, 0], [16, -1], [22, -1]]);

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
    arch.rotation.z = Math.PI;
    const heart = ball(gate, 0, 4.15, 0, 0.65, pink);
    heart.scale.set(1, 0.8, 0.45);

    // Benches give the garden a lived-in, date-park feeling.
    function bench(x, z, rot) {
        const g = new T.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rot;
        scene.add(g);
        box(g, 0, 0.62, 0, 2.5, 0.18, 0.72, stone);
        box(g, 0, 1.12, -0.28, 2.5, 0.9, 0.16, stone);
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


/* PREMIUM PARK ENVIRONMENT — richer material detail and sculpted landmarks. */
{
    // High-frequency, non-repeating stone texture for the promenades.
    const stoneCanvas = document.createElement('canvas');
    stoneCanvas.width = stoneCanvas.height = 512;
    const sc = stoneCanvas.getContext('2d');
    sc.fillStyle = '#a99c91'; sc.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 42) for (let x = 0; x < 512; x += 62) {
        const n = Math.random() * 28 - 14;
        sc.fillStyle = `rgb(${Math.max(0,165+n)},${Math.max(0,153+n)},${Math.max(0,141+n)})`;
        sc.fillRect(x + 2, y + 2, 58, 38);
        sc.strokeStyle = 'rgba(55,43,42,.28)'; sc.lineWidth = 2;
        sc.strokeRect(x + 2, y + 2, 58, 38);
    }
    const stoneTex = new T.CanvasTexture(stoneCanvas);
    stoneTex.wrapS = stoneTex.wrapT = T.RepeatWrapping;
    stoneTex.repeat.set(2, 2);
    const detailedStone = new T.MeshStandardMaterial({ map: stoneTex, roughness: .88 });
    // Textured plaza medallion with concentric brass inlays.
    const plaza = mesh(scene, new T.CircleGeometry(8.2, 96), detailedStone, 0, .035, 0);
    plaza.rotation.x = -Math.PI / 2;
    for (const radius of [6.8, 7.5]) {
        const inlay = mesh(scene, new T.TorusGeometry(radius, .055, 8, 96), gold, 0, .075, 0);
        inlay.rotation.x = Math.PI / 2;
    }

    // Moonlit pond with a layered shoreline and a softly animated fountain.
    const pondEdge = mesh(scene, new T.CircleGeometry(6.6, 80), M(0x5c7770), -27, .04, -9);
    pondEdge.scale.set(1.35, .72, 1);
    pondEdge.rotation.x = -Math.PI / 2;
    const waterMat = new T.MeshPhysicalMaterial({
        color: 0x3f9baf, roughness: .18, metalness: .18,
        transparent: true, opacity: .88, clearcoat: 1, clearcoatRoughness: .08
    });
    const water = mesh(scene, new T.CircleGeometry(6.15, 80), waterMat, -27, .13, -9);
    water.scale.set(1.35, .72, 1);
    water.rotation.x = -Math.PI / 2;
    const waterRing = mesh(scene, new T.TorusGeometry(6.18, .11, 10, 80), gold, -27, .18, -9);
    waterRing.scale.set(1.35, .72, 1); waterRing.rotation.x = Math.PI / 2;
    const fountain = new T.Group(); fountain.position.set(-27, .2, -9); scene.add(fountain);
    cyl(fountain, 0, .22, 0, 1.0, .38, M(0x9aabb0));
    cyl(fountain, 0, .55, 0, .62, .3, M(0xc7d2d0));
    ball(fountain, 0, .92, 0, .28, new T.MeshStandardMaterial({color:0xaeeeff, emissive:0x247caa, emissiveIntensity:1.1}));
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        const stream = mesh(fountain, new T.CylinderGeometry(.025, .07, 1.1, 8), new T.MeshStandardMaterial({color:0x9eeaff, transparent:true, opacity:.7}), Math.cos(a)*.55, 1.05, Math.sin(a)*.55);
        stream.rotation.z = Math.cos(a) * -.45;
        stream.rotation.x = Math.sin(a) * .45;
    }

    // Flowering shrubs and rounded hedges along the park perimeter.
    const shrubMats = [M(0x315f45), M(0x3d704b), M(0x527f53)];
    for (let i = 0; i < 46; i++) {
        const a = i * 2.4, r = 16 + (i % 4) * 2.2;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (Math.hypot(x, z) < 14) continue;
        const shrub = ball(scene, x, .48, z, .72, shrubMats[i % shrubMats.length]);
        shrub.scale.set(1.35, .72, 1.05);
        for (let j = 0; j < 3; j++) {
            const flower = ball(scene, x + (Math.random()-.5)*.8, .9 + Math.random()*.2, z + (Math.random()-.5)*.8, .12, flowerMats[(i+j)%flowerMats.length]);
            flower.castShadow = false;
        }
    }

    // Decorative pergola in the quiet garden.
    const pergola = new T.Group(); pergola.position.set(-29, 0, 17); scene.add(pergola);
    const wood = M(0x72503f), roof = M(0x385c50);
    for (const x of [-3,3]) for (const z of [-2.3,2.3]) {
        box(pergola, x, 1.8, z, .28, 3.6, .28, wood);
        ball(pergola, x, 3.7, z, .2, gold);
    }
    box(pergola, 0, 3.55, -2.3, 6.4, .24, .3, wood);
    box(pergola, 0, 3.55, 2.3, 6.4, .24, .3, wood);
    for (let x = -2.5; x <= 2.5; x += .65) box(pergola, x, 3.55, 0, .13, .2, 4.9, roof);

    // Warm bollard lights and stone edging make paths feel built into a park.
    for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12, r = 10.4;
        const x = Math.cos(a)*r, z = Math.sin(a)*r;
        const base = cyl(scene, x, .28, z, .19, .56, M(0x857d83));
        const orb = ball(scene, x, .68, z, .17, new T.MeshBasicMaterial({color:0xffd5a0}));
        const light = new T.PointLight(0xffc98c, 5, 5); light.position.set(x,.8,z); scene.add(light);
    }

    // More atmospheric lighting: cool fill and warm attraction accents.
    const coolFill = new T.DirectionalLight(0x9ebdff, .75);
    coolFill.position.set(25, 18, -20); scene.add(coolFill);
    const warm = new T.PointLight(0xffb56e, 42, 34);
    warm.position.set(-27, 7, -9); scene.add(warm);
    scene.background = new T.Color(0x111b32);
    scene.fog = new T.FogExp2(0x111b32, .008);
}


// Main animation
const clock = new T.Clock();

function frame() {
    requestAnimationFrame(frame);

    let dt = Math.min(clock.getDelta(), 0.04);

    if (rideSceneType) {
        rideSceneTime += dt;
        if (rideSceneType === 'ferris') wheel.rotation.z += dt * 0.32;
        if (rideSceneType === 'carousel') carousel.rotation.y += dt * 0.35;
        if (rideSceneType === 'coaster') {
            cart.position.copy(curve.getPoint((rideSceneTime * 0.16) % 1));
            cart.lookAt(curve.getPoint((rideSceneTime * 0.16 + 0.01) % 1));
        }
        if (rideSceneTime > 22) {
            rideSceneType = '';
            rideSceneTime = 0;
        }
    }
    for (const mote of motes) mote.position.y = mote.userData.baseY + Math.sin(clock.elapsedTime * 1.5 + mote.userData.phase) * 0.22;

    // Mirror ride animations for the other player so shared rides feel shared.
    for (const [id, state] of remoteRides) {
        const remote = others.get(id);
        if (!remote) { remoteRides.delete(id); continue; }
        state.elapsed += dt;
        if (state.elapsed > 22) {
            if (state.latest) {
                remote.position.set(state.latest.x, state.latest.y, state.latest.z);
                remote.rotation.y = state.latest.rot;
            }
            remoteRides.delete(id);
            continue;
        }
        if (state.type === 'ferris') {
            remote.position.set(state.origin.x + Math.sin(state.elapsed * 0.32) * 2.4,
                Math.max(0, 3.8 + Math.cos(state.elapsed * 0.32) * 2.2), state.origin.z);
        } else if (state.type === 'coaster') {
            const p = curve.getPoint((state.elapsed * 0.16) % 1);
            remote.position.set(state.origin.x + p.x * 0.45, Math.max(0, p.y * 0.5), state.origin.z + p.z * 0.45);
        } else if (state.type === 'carousel') {
            remote.position.set(state.origin.x + Math.cos(state.elapsed * 0.7) * 2.3, 0,
                state.origin.z + Math.sin(state.elapsed * 0.7) * 2.3);
        }
    }

    if (me) {
        if (ride === 'ferris') {
            rideTime += dt;
            me.position.set(
                rideOrigin.x + Math.sin(rideTime * 0.32) * 2.4,
                Math.max(0, 3.8 + Math.cos(rideTime * 0.32) * 2.2),
                rideOrigin.z
            );
        } else if (ride === 'coaster') {
            rideTime += dt;
            const p = curve.getPoint((rideTime * 0.16) % 1);
            me.position.set(
                rideOrigin.x + p.x * 0.45,
                Math.max(0, p.y * 0.5),
                rideOrigin.z + p.z * 0.45
            );
        } else if (ride === 'carousel') {
            rideTime += dt;
            me.position.set(
                rideOrigin.x + Math.cos(rideTime * 0.7) * 2.3,
                0,
                rideOrigin.z + Math.sin(rideTime * 0.7) * 2.3
            );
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

            let x = side * Math.cos(cameraYaw) + forward * Math.sin(cameraYaw);
            let z = -side * Math.sin(cameraYaw) - forward * Math.cos(cameraYaw);

            if (Math.abs(x) + Math.abs(z) > 0.01) {
                me.rotation.y = Math.atan2(x, z);
                me.position.x += x * 6 * dt;
                me.position.z += z * 6 * dt;
            }

            if (keys.Space && me.position.y < 0.03) {
                vy = 6;
            }

            vy -= 18 * dt;
            me.position.y = Math.max(0, me.position.y + vy * dt);

            if (!me.position.y) {
                vy = 0;
            }
        }

        if (ride && rideTime > 22) {
            ride = '';
            rideTime = 0;
            say('Ride finished! Hope you enjoyed it 💗');
        }

        me.position.x = T.MathUtils.clamp(me.position.x, -55, 55);
        me.position.z = T.MathUtils.clamp(me.position.z, -48, 48);

        cameraTarget.set(me.position.x, me.position.y + 1.25, me.position.z);
        const horizontal = Math.cos(cameraPitch) * cameraDistance;
        const desiredCamera = new T.Vector3(
            cameraTarget.x + Math.sin(cameraYaw) * horizontal,
            cameraTarget.y + Math.sin(cameraPitch) * cameraDistance + 0.45,
            cameraTarget.z + Math.cos(cameraYaw) * horizontal
        );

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

        $('interact').classList.toggle('hidden', !near);

        $('hint').textContent = near
            ? 'Nearby: ' + near[0] + ' — tap INTERACT'
            : premiumParkReady
                ? 'Explore the full park. Walk near a ride and tap INTERACT.'
                : 'Loading your 3D park… please wait a moment.';

        if (socket && socket.connected && performance.now() - last > 90) {
            socket.volatile.emit('move', {
                x: me.position.x,
                y: me.position.y,
                z: me.position.z,
                rot: me.rotation.y
            });

            last = performance.now();
        }
    }

    ren.render(scene, cam);
}

frame();

// Controls
$('interact').onclick = () => {
    if (near) mini(near[4]);
};

$('heart').onclick = () => {
    if (!socket || !socket.connected) {
        say('Join the park first to send a heart. 💗');
        return;
    }
    socket.emit('chat', '💗 sent a heart!');
    say('A heart is on its way! 💗');
};

$('jump').onclick = () => {
    if (me && me.position.y < 0.05) {
        vy = 6;
    }
};

addEventListener('keydown', e => {
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    keys[e.code] = true;

    if (e.code === 'KeyE' && near) {
        mini(near[4]);
    }
});

addEventListener('keyup', e => {
    keys[e.code] = false;
});

// Mobile joystick
let joyEl = $('joy');
let stick = $('stick');
let pid = null;

joyEl.onpointerdown = e => {
    e.preventDefault();
    pid = e.pointerId;
    joyEl.setPointerCapture(pid);
    joyMove(e);
};

joyEl.onpointermove = e => {
    if (pid === e.pointerId) {
        e.preventDefault();
        joyMove(e);
    }
};

function joyMove(e) {
    let r = joyEl.getBoundingClientRect();

    let x = e.clientX - r.left - r.width / 2;
    let y = e.clientY - r.top - r.height / 2;

    let l = Math.hypot(x, y) || 1;

    x *= Math.min(1, 42 / l);
    y *= Math.min(1, 42 / l);

    joy.x = x / 42;
    joy.y = y / 42;

    stick.style.transform = `translate(${x}px,${y}px)`;
}

function joyEnd() {
    pid = null;
    joy.x = 0;
    joy.y = 0;
    stick.style.transform = '';
}

joyEl.onpointerup = joyEnd;
joyEl.onpointercancel = joyEnd;

// Camera touch/mouse controls. Drag on the 3D world to orbit.
ren.domElement.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cameraDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    ren.domElement.setPointerCapture(e.pointerId);
});

ren.domElement.addEventListener('pointermove', e => {
    if (!cameraDrag || cameraDrag.id !== e.pointerId) return;
    const dx = e.clientX - cameraDrag.x;
    const dy = e.clientY - cameraDrag.y;
    cameraDrag.x = e.clientX;
    cameraDrag.y = e.clientY;
    cameraYaw -= dx * 0.006;
    cameraPitch = T.MathUtils.clamp(cameraPitch + dy * 0.004, -0.12, 0.82);
});

function endCameraDrag(e) {
    if (cameraDrag && cameraDrag.id === e.pointerId) cameraDrag = null;
}
ren.domElement.addEventListener('pointerup', endCameraDrag);
ren.domElement.addEventListener('pointercancel', endCameraDrag);

ren.domElement.addEventListener('wheel', e => {
    cameraDistance = T.MathUtils.clamp(cameraDistance + e.deltaY * 0.008, 7, 32);
}, { passive: true });

// Multiplayer connection
$('join').addEventListener('click', () => {
    if (typeof window.io !== 'function') {
        $('status').textContent = 'Connection library not loaded';
        say('Socket.IO script did not load. Refresh the page and try again.');
        return;
    }

    if (socket) socket.disconnect();

    const name = $('name').value.trim() || 'Player';
    const room = $('room').value.trim().toUpperCase() || 'SHIVUU2027';

    $('status').textContent = 'Connecting...';
    socket = window.io({
        path: '/socket.io',
        transports: ['polling', 'websocket'],
        upgrade: true,
        rememberUpgrade: false,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 800,
        reconnectionDelayMax: 5000,
        timeout: 15000,
        forceNew: true
    });

    socket.on('connect', () => {
        console.info('[DREAMLAND] connected via', socket.io.engine.transport.name, 'id=', socket.id);
        $('status').textContent = 'Connected — joining park...';
        socket.emit('join', { name, room });
    });

    socket.on('full', () => {
        $('status').textContent = 'Room is full';
        say('This room already has two players. Try another room.');
    });
    socket.on('invalidRoom', () => {
        $('status').textContent = 'Invalid room code';
        say('Use 3–16 letters, numbers, _ or - for the room code.');
    });

    socket.on('joined', data => {
        myId = data.id || socket.id;
        if (me) scene.remove(me);
        me = avatar(name, 0xff8fcf, 0x56336e);
        me.position.set(0, 0, 0);

        for (const [id, player] of others) {
            scene.remove(

            player);
        }
        others.clear();
        for (const player of (data.players || [])) {
            if (!player || player.id === myId) continue;
            const remote = avatar(player.name || 'Player', 0x9d7be7, 0x56336e);
            remote.position.set(Number(player.x) || 0, Math.max(0, Number(player.y) || 0), Number(player.z) || 0);
            remote.rotation.y = Number(player.rot) || 0;
            others.set(player.id, remote);
        }
        $('status').textContent = 'Connected — ' + (data.players || []).length + ' player(s)';
        $('modal').classList.add('hidden');
        $('exit').classList.remove('hidden');
        say('Welcome to Dreamland, ' + name + '! 💗');
    });

    socket.on('playerJoined', player => {
        if (!player || !player.id || player.id === myId || others.has(player.id)) return;
        others.set(player.id, avatar(player.name || 'Player', 0x9d7be7, 0x56336e));
        say((player.name || 'Someone') + ' joined the park!');
    });
    socket.on('playerMove', player => {
        const remote = player && others.get(player.id);
        if (!remote) return;
        const latest = {
            x: Number(player.x) || 0,
            y: Math.max(0, Number(player.y) || 0),
            z: Number(player.z) || 0,
            rot: Number(player.rot) || 0
        };
        const activeRide = remoteRides.get(player.id);
        if (activeRide) {
            // Keep receiving authoritative movement while showing the ride animation.
            activeRide.latest = latest;
        } else {
            remote.position.set(latest.x, latest.y, latest.z);
            remote.rotation.y = latest.rot;
        }
    });
    socket.on('playerLeft', player => {
        const remote = player && others.get(player.id);
        if (remote) scene.remove(remote);
        if (player) {
            others.delete(player.id);
            remoteRides.delete(player.id);
        }
    });
    socket.on('chat', message => {
        if (!message) return;
        const line = document.createElement('div');
        line.textContent = (message.name || 'Player') + ': ' + (message.text || '');
        $('log').append(line);
        $('log').scrollTop = $('log').scrollHeight;
    });
    socket.on('rideWaiting', message => {
        say('You are seated. Waiting for your partner to sit on the same ride. 💗');
    });
    socket.on('rideTooFar', () => {
        say('Walk closer to the ride entrance first. 💗');
    });
    socket.on('rideStart', message => {
        if (!message || !['ferris', 'coaster', 'carousel'].includes(message.ride)) return;
        rideSceneType = message.ride;
        rideSceneTime = 0;
        rideTime = 0;
        const point = points.find(p => p[4] === message.ride);
        const origin = point ? { x: point[1], z: point[2] } : { x: me?.position.x || 0, z: me?.position.z || 0 };
        const ids = Array.isArray(message.ids) ? message.ids : [];
        if (ids.includes(myId)) {
            ride = message.ride;
            rideOrigin = { ...origin };
            say('Your partner joined! The ride is starting! 💗');
        }
        for (const id of ids) {
            if (id === myId) continue;
            const remote = others.get(id);
            if (remote) remoteRides.set(id, { type: message.ride, elapsed: 0, origin: { ...origin } });
        }
    });
    socket.on('connect_error', error => {
        $('status').textContent = 'Connection failed — ' + (error.message || 'retrying');
        say('Connection error: ' + (error.message || 'unknown') + '. Retrying...');
        console.error('[DREAMLAND] Socket connection error:', error);
    });
    socket.on('disconnect', reason => {
        $('status').textContent = 'Not connected';
        if (reason !== 'io client disconnect') say('Connection lost. Reconnecting...');
    });
});

$('exit').addEventListener('click', () => {
    if (socket) socket.disconnect();
    socket = null;
    myId = '';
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
