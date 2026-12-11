import * as THREE from 'three';
import { GLTFLoader } from './GLTFLoader.js';
import { clone as skeletonClone } from './SkeletonUtils.js';

/* ================= MATCH (three.js) ================= */
var canvas = document.getElementById('cv');
window.__renderer = null;
var renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(1600, 720, false);
renderer.shadowMap.enabled = true;
window.__renderer = renderer;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;

var scene = new THREE.Scene();
var skyCanvas = document.createElement('canvas');
skyCanvas.width = 8; skyCanvas.height = 256;
(function(){
  var g = skyCanvas.getContext('2d');
  var grd = g.createLinearGradient(0,0,0,256);
  grd.addColorStop(0,'#04070e'); grd.addColorStop(0.55,'#0a1526'); grd.addColorStop(1,'#16263c');
  g.fillStyle = grd; g.fillRect(0,0,8,256);
})();
scene.background = new THREE.CanvasTexture(skyCanvas);
scene.fog = new THREE.Fog(0x0a1524, 170, 460);

var camera = new THREE.PerspectiveCamera(40, 1600/720, 0.4, 900);
camera.position.set(-66, 22, PITCH_L_HINT);
camera.lookAt(0, 1.0, 72);

/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight(0x9dbcf0, 0x16301c, 0.55));
var sun = new THREE.DirectionalLight(0xfff2d8, 1.35);
sun.position.set(70, 95, 40);
sun.castShadow = true;
sun.shadow.mapSize.width = 1024; sun.shadow.mapSize.height = 1024;
sun.shadow.camera.left = -95; sun.shadow.camera.right = 95;
sun.shadow.camera.top = 95; sun.shadow.camera.bottom = -95;
sun.shadow.camera.near = 20; sun.shadow.camera.far = 320;
sun.shadow.bias = -0.0006;
scene.add(sun);
var fill = new THREE.DirectionalLight(0x9fbcf0, 0.30);
fill.position.set(-70, 50, -50);
scene.add(fill);

var PITCH_L = 105, PITCH_W = 68, HALF = PITCH_W/2, PITCH_L_HINT = 36;

/* ---------- pitch texture (stripes + markings) ---------- */
function pitchTexture(){
  var W = 1024, H = 1580, c = document.createElement('canvas');
  c.width = W; c.height = H;
  var g = c.getContext('2d');
  var bands = 16;
  for(var i=0;i<bands;i++){
    g.fillStyle = i%2 ? '#255f2d' : '#2d6b35';
    g.fillRect(0, i*H/bands, W, H/bands + 1);
  }
  /* grass grain */
  for(var k=0;k<9000;k++){
    g.fillStyle = 'rgba(255,255,255,' + (Math.random()*0.05) + ')';
    g.fillRect(Math.random()*W, Math.random()*H, 2, 2);
  }
  var sx = W/PITCH_W, sz = H/PITCH_L;
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 4;
  function rect(x0,z0,x1,z1){ g.strokeRect(x0*sx, z0*sz, (x1-x0)*sx, (z1-z0)*sz); }
  /* touchlines + goal lines */
  rect(0,0,W,PITCH_L);
  /* halfway */
  g.beginPath(); g.moveTo(0, PITCH_L/2*sz); g.lineTo(W, PITCH_L/2*sz); g.stroke();
  /* centre circle */
  g.beginPath(); g.arc(W/2, PITCH_L/2*sz, 9.15*sx, 0, 6.2832); g.stroke();
  g.beginPath(); g.arc(W/2, PITCH_L/2*sz, 6, 0, 6.2832); g.fillStyle='#fff'; g.fill();
  /* boxes both ends */
  function boxes(zEdge, dir){
    var d = dir;
    g.strokeRect((HALF-20.16)*sx, Math.min(zEdge*sz, (zEdge+16.5*d)*sz), 40.32*sx, 16.5*sz);
    g.strokeRect((HALF-9.16)*sx, Math.min(zEdge*sz, (zEdge+5.5*d)*sz), 18.32*sx, 5.5*sz);
    g.beginPath(); g.arc(W/2, (zEdge+11*d)*sz, 3, 0, 6.2832); g.fillStyle='#fff'; g.fill();
  }
  boxes(0, 1); boxes(PITCH_L, -1);
  /* penalty arcs */
  g.beginPath(); g.arc(W/2, 11*sz, 9.15*sx, -Math.PI*0.32, Math.PI*0.32); g.stroke();
  g.beginPath(); g.arc(W/2, (PITCH_L-11)*sz, 9.15*sx, Math.PI-Math.PI*0.32, Math.PI+Math.PI*0.32); g.stroke();
  /* corner arcs */
  [[0,0,0],[W,0,1],[0,H,2],[W,H,3]].forEach(function(p){
    g.beginPath(); g.arc(p[0], p[1], 1.0*sx, 0, 6.2832); g.stroke();
  });
  var t = new THREE.CanvasTexture(c);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.encoding = THREE.sRGBEncoding;
  return t;
}

var pitchGeo = new THREE.PlaneGeometry(PITCH_W, PITCH_L);
pitchGeo.rotateX(-Math.PI/2);
var pitch = new THREE.Mesh(pitchGeo, new THREE.MeshStandardMaterial({map:pitchTexture(), roughness:0.95, metalness:0}));
pitch.position.set(0, 0, PITCH_L/2);
pitch.receiveShadow = true;
scene.add(pitch);

/* run-off grass */
function grassTile(){
  var c = document.createElement('canvas'); c.width = 256; c.height = 256;
  var g = c.getContext('2d');
  g.fillStyle = '#1b4a23'; g.fillRect(0,0,256,256);
  for(var i=0;i<2600;i++){
    g.fillStyle = 'rgba(255,255,255,' + (Math.random()*0.05) + ')';
    g.fillRect(Math.random()*256, Math.random()*256, 2, 2);
  }
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26);
  t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return t;
}
var outGeo = new THREE.PlaneGeometry(190, 240);
outGeo.rotateX(-Math.PI/2);
var outer = new THREE.Mesh(outGeo, new THREE.MeshStandardMaterial({map:grassTile(), roughness:1}));
outer.position.set(0, -0.03, PITCH_L/2);
outer.receiveShadow = true;
scene.add(outer);

/* ---------- goals ---------- */
function goalTexture(){
  var c = document.createElement('canvas'); c.width = 256; c.height = 128;
  var g = c.getContext('2d');
  g.clearRect(0,0,256,128);
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5;
  for(var x=0;x<=256;x+=12){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,128); g.stroke(); }
  for(var y=0;y<=128;y+=12){ g.beginPath(); g.moveTo(0,y); g.lineTo(256,y); g.stroke(); }
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
var netTex = goalTexture();
function makeGoal(zPos, dir){
  var g = new THREE.Group();
  var postMat = new THREE.MeshStandardMaterial({color:0xf2f4f8, roughness:0.4});
  var postGeo = new THREE.CylinderGeometry(0.07, 0.07, 2.44, 10);
  var p1 = new THREE.Mesh(postGeo, postMat); p1.position.set(-3.66, 1.22, 0);
  var p2 = new THREE.Mesh(postGeo, postMat); p2.position.set(3.66, 1.22, 0);
  var barGeo = new THREE.CylinderGeometry(0.07, 0.07, 7.32, 10);
  var bar = new THREE.Mesh(barGeo, postMat); bar.rotation.z = Math.PI/2; bar.position.set(0, 2.44, 0);
  [p1,p2,bar].forEach(function(m){ m.castShadow = true; g.add(m); });
  var depth = 1.9;
  var netMat = new THREE.MeshStandardMaterial({map:netTex, transparent:true, opacity:0.55, side:THREE.DoubleSide, roughness:1, depthWrite:false});
  netTex.repeat.set(1,1);
  var back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44), netMat);
  back.position.set(0, 1.22, dir*depth); g.add(back);
  var top = new THREE.Mesh(new THREE.PlaneGeometry(7.32, depth), netMat);
  top.rotation.x = Math.PI/2; top.position.set(0, 2.44, dir*depth/2); g.add(top);
  var sideGeo = new THREE.PlaneGeometry(depth, 2.44);
  var s1 = new THREE.Mesh(sideGeo, netMat); s1.rotation.y = Math.PI/2; s1.position.set(-3.66, 1.22, dir*depth/2); g.add(s1);
  var s2 = new THREE.Mesh(sideGeo, netMat); s2.rotation.y = Math.PI/2; s2.position.set(3.66, 1.22, dir*depth/2); g.add(s2);
  g.position.z = zPos;
  return g;
}
scene.add(makeGoal(0, -1));
scene.add(makeGoal(PITCH_L, 1));

/* ---------- ad boards ---------- */
function boardTexture(text, bg){
  var c = document.createElement('canvas'); c.width = 512; c.height = 96;
  var g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0,0,512,96);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0,0,512,10);
  g.fillStyle = '#ffffff'; g.font = '900 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 50);
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  return t;
}
var boardDefs = [
  ['CAREER FC', '#16265a'], ['AL AHLY', '#c8322b'], ['ZAMALEK', '#e8e8e8'],
  ['CAREER FC', '#0e1a38'], ['EGYPT 2026', '#1d3a7a'], ['CAREER FC', '#b8892a']
];
for(var bi=0; bi<boardDefs.length; bi++){
  var bd = boardDefs[bi];
  var seg = PITCH_L/boardDefs.length;
  var tex = boardTexture(bd[0], bd[1]);
  var bmat = new THREE.MeshStandardMaterial({map:tex, roughness:0.85, side:THREE.DoubleSide});
  var board = new THREE.Mesh(new THREE.PlaneGeometry(seg-0.5, 1.2), bmat);
  board.rotation.y = -Math.PI/2;
  board.position.set(34.4, 0.62, seg*bi + seg/2);
  scene.add(board);
}


/* ---------- stands + crowd ---------- */
function buildStands(){
  var structMat = new THREE.MeshStandardMaterial({color:0x0d1626, roughness:0.95});
  var stepMat = new THREE.MeshStandardMaterial({color:0x152036, roughness:0.95});
  var steps = 14, x0 = 37, dx = 1.9, zLen = 130, zc = PITCH_L/2;
  for(var i=0;i<steps;i++){
    var h = 1.8 + i*1.15;
    var box = new THREE.Mesh(new THREE.BoxGeometry(dx+0.05, h, zLen), i%2 ? stepMat : structMat);
    box.position.set(x0 + i*dx, h/2, zc);
    box.receiveShadow = true;
    scene.add(box);
  }

  /* crowd: one instanced mesh, side stand + both end stands */
  var count = 5200;
  var crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.5, 0.34),
      new THREE.MeshStandardMaterial({roughness:0.95}), count);
  var dummy = new THREE.Object3D();
  var palette = [0xb9c6d8, 0xc9a877, 0x8fa3bd, 0xb07a63, 0x6f89a8, 0xa9b6c6, 0x9c4a55, 0x4b6b8f, 0xd6dde8];
  var col = new THREE.Color();
  var endSteps = 10;
  for(var n=0;n<count;n++){
    var onSide = Math.random() < 0.72;
    if(onSide){
      var si = Math.floor(Math.random()*steps);
      dummy.position.set(x0 + si*dx + (Math.random()-0.5)*dx*0.85,
                         1.8 + si*1.15 + 0.25 + Math.random()*0.1,
                         zc - zLen/2 + Math.random()*zLen);
    } else {
      var side = Math.random() < 0.5 ? -1 : 1;
      var ei = Math.floor(Math.random()*endSteps);
      var hh = 1.6 + ei*1.1;
      dummy.position.set(-39 + Math.random()*78,
                         hh + 0.25 + Math.random()*0.1,
                         (side < 0 ? -8 : PITCH_L + 8) + side*ei*1.9 + (Math.random()-0.5)*1.2);
    }
    dummy.rotation.y = (Math.random()-0.5)*0.7;
    dummy.scale.setScalar(0.85 + Math.random()*0.4);
    dummy.updateMatrix();
    crowd.setMatrixAt(n, dummy.matrix);
    col.setHex(palette[Math.floor(Math.random()*palette.length)]);
    crowd.setColorAt(n, col);
  }
  crowd.instanceMatrix.needsUpdate = true;
  if(crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  scene.add(crowd);

  /* end stands */
  [-1, 1].forEach(function(side){
    for(var i=0;i<10;i++){
      var h = 1.6 + i*1.1;
      var box = new THREE.Mesh(new THREE.BoxGeometry(80, h, 1.9), i%2 ? stepMat : structMat);
      box.position.set(0, h/2, (side<0 ? -8 : PITCH_L+8) + side*i*1.9);
      scene.add(box);
    }
  });

  /* roof, back wall, floodlights */
  var roof = new THREE.Mesh(new THREE.BoxGeometry(20, 1.4, 136), structMat);
  roof.position.set(60, 18.6, PITCH_L/2);
  scene.add(roof);
  var wall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 26, 136), structMat);
  wall.position.set(66, 12, PITCH_L/2);
  scene.add(wall);
  var poleMat = new THREE.MeshStandardMaterial({color:0x2a3550, roughness:0.6});
  var lampMat = new THREE.MeshStandardMaterial({color:0xe8f4ff, emissive:0xbfe0ff, emissiveIntensity:1.6});
  [-16, 121].forEach(function(zz){
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 32, 8), poleMat);
    pole.position.set(48, 16, zz);
    scene.add(pole);
    var head = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 2.6), lampMat);
    head.position.set(48, 32, zz);
    scene.add(head);
  });
}
buildStands();

/* ---------- players ---------- */
var KITS = {
  A: {shirt:0xd42b2b, shorts:0xf2f2f2, sock:0xd42b2b, skin:0xc98d5e, hair:0x241a12},
  B: {shirt:0xf2f2f2, shorts:0x1b2440, sock:0xf2f2f2, skin:0xd8a97c, hair:0x3a2a1c}
};
function makePlayer(kit){
  var g = new THREE.Group();
  var skin = new THREE.MeshStandardMaterial({color:kit.skin, roughness:0.85});
  var hairM = new THREE.MeshStandardMaterial({color:kit.hair, roughness:0.95});
  var shirt = new THREE.MeshStandardMaterial({color:kit.shirt, roughness:0.62});
  var shorts = new THREE.MeshStandardMaterial({color:kit.shorts, roughness:0.7});
  var sock = new THREE.MeshStandardMaterial({color:kit.sock, roughness:0.85});
  var boot = new THREE.MeshStandardMaterial({color:0x14181f, roughness:0.45});

  var hips = new THREE.Group(); hips.position.y = 0.92; g.add(hips);

  var torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.30, 4, 10), shirt);
  torso.position.y = 0.30; torso.scale.set(1.18, 1, 0.78); torso.castShadow = true; hips.add(torso);

  var shortM = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.185, 0.26, 10), shorts);
  shortM.position.y = -0.02; shortM.scale.set(1.1, 1, 0.85); shortM.castShadow = true; hips.add(shortM);

  function leg(sx){
    var hip = new THREE.Group(); hip.position.set(sx*0.115, -0.06, 0); hips.add(hip);
    var thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.24, 4, 8), skin);
    thigh.position.y = -0.19; thigh.castShadow = true; hip.add(thigh);
    var knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
    var shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 4, 8), sock);
    shin.position.y = -0.19; shin.castShadow = true; knee.add(shin);
    var b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.26), boot);
    b.position.set(0, -0.40, 0.05); b.castShadow = true; knee.add(b);
    return {hip:hip, knee:knee};
  }
  var L = leg(-1), R = leg(1);

  function arm(sx){
    var sh = new THREE.Group(); sh.position.set(sx*0.215, 0.50, 0); hips.add(sh);
    var upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.20, 4, 8), shirt);
    upper.position.y = -0.13; upper.castShadow = true; sh.add(upper);
    var el = new THREE.Group(); el.position.y = -0.27; sh.add(el);
    var fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.20, 4, 8), skin);
    fore.position.y = -0.13; fore.castShadow = true; el.add(fore);
    return {sh:sh, el:el};
  }
  var AL = arm(-1), AR = arm(1);

  var head = new THREE.Group(); head.position.y = 0.60; hips.add(head);
  var skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skin);
  skull.position.y = 0.12; skull.castShadow = true; head.add(skull);
  var cap = new THREE.Mesh(new THREE.SphereGeometry(0.119, 14, 10, 0, Math.PI*2, 0, Math.PI*0.58), hairM);
  cap.position.y = 0.128; cap.castShadow = true; head.add(cap);
  var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.10, 8), skin);
  neck.position.y = 0.02; head.add(neck);

  g.userData = {hips:hips, L:L, R:R, AL:AL, AR:AR, head:head};
  return g;
}

function mkTeam(kit, dir){
  var base = [{x:0,z:3},{x:-24,z:24},{x:-8,z:21},{x:8,z:21},{x:24,z:24},
              {x:-26,z:45},{x:-9,z:48},{x:9,z:48},{x:26,z:45},{x:-11,z:66},{x:12,z:66}];
  return base.map(function(p,i){
    var z = dir > 0 ? p.z : PITCH_L - p.z;
    var m = makePlayer(kit);
    m.position.set(p.x, 0, z);
    scene.add(m);
    return {mesh:m, x:p.x, z:z, hx:p.x, hz:z, dir:dir, phase:Math.random()*6.28, team: dir>0?'A':'B', keeper: i===0};
  });
}
var teamA = mkTeam(KITS.A, 1), teamB = mkTeam(KITS.B, -1);
var players = teamA.concat(teamB);

/* ---------- ball ---------- */
function ballTexture(){
  var c = document.createElement('canvas'); c.width = 128; c.height = 128;
  var g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0,0,128,128);
  g.fillStyle = '#1a1a1a';
  for(var i=0;i<7;i++){
    g.beginPath(); g.arc(18 + (i%3)*44, 24 + Math.floor(i/3)*44, 11, 0, 6.28); g.fill();
  }
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
var ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14),
  new THREE.MeshStandardMaterial({map:ballTexture(), roughness:0.5}));
ballMesh.castShadow = true;
scene.add(ballMesh);

var ball = {x:0, y:0, z:PITCH_L/2, vx:0, vy:0, vz:0, carrier:null, passTimer:1.2};


/* ---------- GLB player models (inlined) ---------- */
var glbReady = false, glbClips = {run:null, idle:null};
function b64ToBuf(b64){
  var s = atob(b64), a = new Uint8Array(s.length);
  for(var i=0;i<s.length;i++) a[i] = s.charCodeAt(i);
  return a.buffer;
}
function attachGLBPlayers(gltf){
  var src = gltf.scene, base = {};
  src.traverse(function(o){ if(o.isMesh && o.material && o.material.name) base[o.material.name] = o.material; });
  function variant(colors){
    var v = {};
    for(var k in base){
      var m = base[k].clone();
      if(colors[k] !== undefined) m.color = new THREE.Color(colors[k]);
      v[k] = m;
    }
    return v;
  }
  var SETS = {
    A:  variant({}),
    B:  variant({Kit_Red:0x1c3fa8, Sock_Red:0x1c3fa8}),
    KA: variant({Kit_Red:0x0d6b34, Sock_Red:0x0d6b34, Kit_White:0x0d6b34}),
    KB: variant({Kit_Red:0xb8a415, Sock_Red:0xb8a415, Kit_White:0xb8a415})
  };
  window.__kitSets = SETS;
  for(var i=0;i<players.length;i++){
    var p = players[i];
    var key = p.team === 'A' ? (p.keeper ? 'KA' : 'A') : (p.keeper ? 'KB' : 'B');
    var set = SETS[key];
    var c = skeletonClone(src);
    p.meshList = [];
    c.traverse(function(o){
      if(o.isMesh){
        o.castShadow = true; o.receiveShadow = false;
        if(o.material && o.material.name && set[o.material.name]) o.material = set[o.material.name];
        p.meshList.push(o);
      }
    });
    c.position.set(p.x, 0, p.z);
    c.rotation.y = p.mesh.rotation.y;
    scene.add(c);
    scene.remove(p.mesh);
    p.mesh = c;
    p.glb = true;
    var mixer = new THREE.AnimationMixer(c);
    p.mixer = mixer;
    p.runA = mixer.clipAction(glbClips.run);
    p.idleA = mixer.clipAction(glbClips.idle);
    p.runA.play(); p.idleA.play();
    p.runA.setEffectiveWeight(1); p.idleA.setEffectiveWeight(0);
    p.w = 1;
  }
  glbReady = true;
}
(function(){
  var loader = new GLTFLoader();
  loader.load('./player.glb', function(gltf){
    var an = gltf.animations || [];
    glbClips.run  = an.filter(function(a){return /run/i.test(a.name)})[0]  || an[0];
    glbClips.idle = an.filter(function(a){return /idle/i.test(a.name)})[0] || an[0];
    attachGLBPlayers(gltf);
  }, function(err){ console.warn('GLB parse failed', err); });
})();


/* ---------- simulation ---------- */
function dist(a,b){ var dx=a.x-b.x, dz=a.z-b.z; return Math.sqrt(dx*dx+dz*dz); }
function pickTeammate(from){
  var mates = from.team === 'A' ? teamA : teamB, best = null, bd = 1e9;
  for(var i=0;i<mates.length;i++){
    var m = mates[i];
    if(m === from || i === 0) continue;
    var d = dist(m, from);
    if(d < 9 || d > 42) continue;
    if(d < bd){ bd = d; best = m; }
  }
  return best || mates[Math.floor(Math.random()*mates.length)];
}

function step(dt){
  if(ball.carrier){
    var c = ball.carrier;
    ball.x = c.x; ball.z = c.z + c.dir*0.7; ball.y = 0.11;
    c.x += Math.cos(c.phase*0.6)*dt*1.1;
    c.z += c.dir*dt*3.2;
    c.x = Math.max(-HALF+2, Math.min(HALF-2, c.x));
    c.z = Math.max(2, Math.min(PITCH_L-2, c.z));
    ball.passTimer -= dt;
    if(ball.passTimer <= 0){
      var t = pickTeammate(c);
      var dx = t.x-ball.x, dz = t.z-ball.z, d = Math.sqrt(dx*dx+dz*dz) || 1;
      var sp = 15 + Math.random()*6;
      ball.vx = dx/d*sp; ball.vz = dz/d*sp; ball.vy = 2.0 + Math.random()*1.4;
      ball.carrier = null;
      ball.passTimer = 1.5 + Math.random()*1.6;
    }
  } else {
    ball.x += ball.vx*dt; ball.z += ball.vz*dt; ball.y += ball.vy*dt;
    ball.vy -= 12*dt;
    if(ball.y < 0.11){ ball.y = 0.11; ball.vy = -ball.vy*0.5; ball.vx *= 0.88; ball.vz *= 0.88; }
    ball.vx *= 0.996; ball.vz *= 0.996;
    if(ball.x < -HALF+0.4){ ball.x = -HALF+0.4; ball.vx = -ball.vx*0.6; }
    if(ball.x > HALF-0.4){ ball.x = HALF-0.4; ball.vx = -ball.vx*0.6; }
    if(ball.z < 0.6){ ball.z = 0.6; ball.vz = -ball.vz*0.6; }
    if(ball.z > PITCH_L-0.6){ ball.z = PITCH_L-0.6; ball.vz = -ball.vz*0.6; }
    var best = null, bd = 1.7;
    for(var i=0;i<players.length;i++){
      var p = players[i];
      var d = Math.hypot(p.x-ball.x, p.z-ball.z);
      if(d < bd){ bd = d; best = p; }
    }
    if(best && ball.y < 1.1){ ball.carrier = best; ball.vx = ball.vz = ball.vy = 0; ball.passTimer = 1.2 + Math.random()*1.3; }
  }

  for(var i=0;i<players.length;i++){
    var p = players[i];
    if(p === ball.carrier) continue;
    var tx = p.hx + (ball.x - p.hx)*0.17;
    var tz = p.hz + (ball.z - p.hz)*0.20;
    var ox = p.x, oz = p.z;
    p.x += (tx - p.x)*dt*0.6;
    p.z += (tz - p.z)*dt*0.6;
    p.x = Math.max(-HALF+1.5, Math.min(HALF-1.5, p.x));
    p.z = Math.max(1.5, Math.min(PITCH_L-1.5, p.z));
    p.moving = Math.abs(p.x-ox) + Math.abs(p.z-oz) > 0.004;
  }
}

function animPlayer(p, dt){
  var moving = p === ball.carrier ? true : !!p.moving;
  if(p.glb){
    var tgt = moving ? 1 : 0;
    p.w += (tgt - p.w) * Math.min(1, dt*6);
    p.runA.setEffectiveWeight(p.w);
    p.idleA.setEffectiveWeight(1 - p.w);
    p.runA.timeScale = 1.15;
    p.mixer.update(dt);
    p.mesh.position.set(p.x, 0, p.z);
    var ang0 = Math.atan2(ball.x - p.x, ball.z - p.z);
    var d0 = ang0 - p.mesh.rotation.y;
    while(d0 > Math.PI) d0 -= Math.PI*2;
    while(d0 < -Math.PI) d0 += Math.PI*2;
    p.mesh.rotation.y += d0*Math.min(1, dt*7);
    return;
  }
  var u = p.mesh.userData;
  p.phase += dt*(moving ? 9.5 : 1.8);
  var s = Math.sin(p.phase), c = Math.cos(p.phase);
  var amp = moving ? 0.85 : 0.10;
  u.L.hip.rotation.x = s*amp;
  u.R.hip.rotation.x = -s*amp;
  u.L.knee.rotation.x = Math.max(0, -s)*amp*1.4;
  u.R.knee.rotation.x = Math.max(0, s)*amp*1.4;
  u.AL.sh.rotation.x = -s*amp*0.85;
  u.AR.sh.rotation.x = s*amp*0.85;
  u.AL.el.rotation.x = -0.25 - Math.max(0, -s)*0.45;
  u.AR.el.rotation.x = -0.25 - Math.max(0, s)*0.45;
  u.hips.position.y = 0.92 + Math.abs(c)*0.03;
  p.mesh.position.set(p.x, 0, p.z);
  var ang = Math.atan2(ball.x - p.x, ball.z - p.z);
  var d = ang - p.mesh.rotation.y;
  while(d > Math.PI) d -= Math.PI*2;
  while(d < -Math.PI) d += Math.PI*2;
  p.mesh.rotation.y += d*Math.min(1, dt*7);
}

/* ---------- camera ---------- */
var lookAt = new THREE.Vector3(0, 0.6, PITCH_L/2 + 6);
var camFreeze = false;
window.__cam = function(x,y,z,tx,ty,tz){ camFreeze = true; camera.position.set(x,y,z); lookAt.set(tx,ty,tz); camera.lookAt(lookAt); };
window.__stats = function(){ return {tris:renderer.info.render.triangles, calls:renderer.info.render.calls, glb:glbReady}; };
function updateCamera(dt){
  if(camFreeze){ camera.lookAt(lookAt); return; }
  var tz = ball.z*0.55 + (PITCH_L/2)*0.45;
  var k = Math.min(1, dt*1.6);
  camera.position.x += (-52 - camera.position.x)*k;
  camera.position.y += (15.5 - camera.position.y)*k;
  camera.position.z += (tz - 13 - camera.position.z)*k;
  lookAt.x += (ball.x*0.45 - lookAt.x)*k;
  lookAt.y += (1.0 - lookAt.y)*k;
  lookAt.z += (tz + 12 - lookAt.z)*k;
  camera.lookAt(lookAt);
}

/* ---------- shadow LOD ---------- */
var shadowT = 0;
function updateShadowLOD(dt){
  shadowT += dt; if(shadowT < 0.4) return; shadowT = 0;
  for(var i=0;i<players.length;i++){
    var p = players[i]; if(!p.meshList) continue;
    var near = dist(p, ball) < 38;
    if(p.shadowOn === near) continue;
    p.shadowOn = near;
    for(var j=0;j<p.meshList.length;j++) p.meshList[j].castShadow = near;
  }
}

/* ---------- loop ---------- */
var last = 0, rafId = null, clockSec = 0;
function frame(ts){
  if(!last) last = ts;
  var dt = Math.min(0.05, (ts-last)/1000);
  last = ts;
  step(dt);
  for(var i=0;i<players.length;i++) animPlayer(players[i], dt);
  ballMesh.position.set(ball.x, ball.y, ball.z);
  updateCamera(dt);
  updateShadowLOD(dt);
  renderer.render(scene, camera);
  clockSec += dt;
  var mm = Math.floor(clockSec/60), ss = Math.floor(clockSec%60);
  document.getElementById('mclock').textContent = (mm<10?'0':'')+mm+':'+(ss<10?'0':'')+ss;
  rafId = requestAnimationFrame(frame);
}

function openMatch(){
  document.getElementById('stage').classList.add('hidden');
  document.getElementById('match').classList.remove('hidden');

  last = 0; clockSec = 0;
  camera.position.set(-52, 15.5, PITCH_L/2 - 13);
  lookAt.set(0, 1.0, PITCH_L/2 + 12);
  if(rafId === null) rafId = requestAnimationFrame(frame);
}
function closeMatch(){
  document.getElementById('match').classList.add('hidden');
  document.getElementById('stage').classList.remove('hidden');
  if(rafId !== null){ cancelAnimationFrame(rafId); rafId = null; }
}
window.__openMatch = openMatch; window.__closeMatch = closeMatch;
document.getElementById('mback').addEventListener('click', closeMatch);
canvas.addEventListener('pointerdown', function(ev){
  var r = canvas.getBoundingClientRect();
  var y = (ev.clientY - r.top)/r.height;
  var tx = (Math.random()-0.5)*8, tz = PITCH_L - 1;
  var dx = tx-ball.x, dz = tz-ball.z, d = Math.sqrt(dx*dx+dz*dz) || 1;
  var sp = 26;
  ball.carrier = null;
  ball.vx = dx/d*sp; ball.vz = dz/d*sp; ball.vy = 3.0 + y*3.5;
});
/* ---------- integration with the Football League 27 UI ---------- */
var CLUBS = {
  manu: {abbr:'MUN', dot:'#da291c', shirt:0xda291c, shorts:0xffffff, sock:0xda291c},
  real: {abbr:'RMA', dot:'#f2f2f2', shirt:0xf4f4f4, shorts:0xf4f4f4, sock:0xf4f4f4},
  barca:{abbr:'BAR', dot:'#a50044', shirt:0x0a3f8f, shorts:0x0a1f4a, sock:0x0a3f8f},
  psg:  {abbr:'PSG', dot:'#0a3f8f', shirt:0x0b2a5e, shorts:0x0b2a5e, sock:0x0b2a5e}
};
var mstageEl = document.getElementById('mstage');
function fitStage(){
  var s = Math.min(window.innerWidth/1600, window.innerHeight/720);
  mstageEl.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
}
window.addEventListener('resize', fitStage);
fitStage();

function applyKit(which, club){
  var sets = window.__kitSets; if(!sets) return;
  var set = sets[which]; if(!set) return;
  if(set.Kit_Red){ set.Kit_Red.color = new THREE.Color(club.shirt); }
  if(set.Sock_Red){ set.Sock_Red.color = new THREE.Color(club.sock); }
  if(set.Kit_White){ set.Kit_White.color = new THREE.Color(club.shorts); }
}

window.startMatch = function(homeId, awayId){
  var home = CLUBS[homeId] || {abbr:(homeId||'HME').slice(0,3).toUpperCase(), dot:'#d42b2b', shirt:0xd42b2b, shorts:0xffffff, sock:0xd42b2b};
  var away = CLUBS[awayId] || {abbr:(awayId||'AWY').slice(0,3).toUpperCase(), dot:'#e8e8e8', shirt:0x1b3fa8, shorts:0x0a2a5e, sock:0x1b3fa8};
  var set = function(id, txt){ var el=document.getElementById(id); if(el) el.textContent = txt; };
  set('mhome', home.abbr); set('maway', away.abbr);
  var dh=document.getElementById('mhomedot'); if(dh) dh.style.background = home.dot;
  var da=document.getElementById('mawaydot'); if(da) da.style.background = away.dot;
  applyKit('A', home); applyKit('B', away);
  document.getElementById('scrim').classList.remove('open');
  fitStage();
  openMatch();
};

/* add the "enter the pitch" button to his kick-off panel when it appears */
var panelEl = document.getElementById('panel');
new MutationObserver(function(){
  if(!panelEl.querySelector('.lineup')) return;
  if(panelEl.querySelector('.enter-pitch')) return;
  var btn = document.createElement('button');
  btn.className = 'cta enter-pitch';
  btn.style.marginTop = '12px';
  btn.textContent = 'دخول الملعب \u26BD';
  btn.addEventListener('click', function(){
    var p = window.pick || {};
    if(p.home && p.away) window.startMatch(p.home, p.away);
  });
  panelEl.appendChild(btn);
}).observe(panelEl, {childList:true});
