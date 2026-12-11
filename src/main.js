import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import './style.css';

const mount=document.querySelector('#viewport');
const status=document.querySelector('#status');
await RAPIER.init();
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9cc8d9);
scene.fog=new THREE.Fog(0x9cc8d9,90,260);
const camera=new THREE.PerspectiveCamera(42,1,.1,600);
camera.position.set(42,48,55);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe4f5ff,0x52634a,2));
const sun=new THREE.DirectionalLight(0xffedcf,3);sun.position.set(-35,65,25);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshStandardMaterial({color:0x64834f,roughness:1}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const grid=new THREE.GridHelper(260,52,0x91aa8b,0x819b78);grid.position.y=.025;scene.add(grid);

const world=new THREE.Group();scene.add(world);
const objects=[];let selected=null,tool='select',yaw=Math.PI/4,zoom=1;
const mats={
 road:new THREE.MeshStandardMaterial({color:0x343b42,roughness:.95}),
 wall:new THREE.MeshStandardMaterial({color:0xd7cbb6,roughness:.85}),
 roof:new THREE.MeshStandardMaterial({color:0x76564b,roughness:.9}),
 glass:new THREE.MeshStandardMaterial({color:0x5c8e9c,metalness:.25,roughness:.25}),
 green:new THREE.MeshStandardMaterial({color:0x347044,roughness:1}),
 wood:new THREE.MeshStandardMaterial({color:0x76513a,roughness:.9})
};
function add(mesh,type){mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.editorType=type;world.add(mesh);objects.push(mesh);return mesh}
function building(x=0,z=0){
 const g=new THREE.Group();g.position.set(x,0,z);
 const body=new THREE.Mesh(new THREE.BoxGeometry(9,7,8),mats.wall);body.position.y=3.5;g.add(body);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(6.8,3.2,4),mats.roof);roof.position.y=8.4;roof.rotation.y=Math.PI/4;g.add(roof);
 for(const sx of [-2.7,2.7]){const w=new THREE.Mesh(new THREE.BoxGeometry(1.5,1.8,.15),mats.glass);w.position.set(sx,4.3,4.08);g.add(w)}
 return add(g,'building');
}
function tree(x=0,z=0){
 const g=new THREE.Group();g.position.set(x,0,z);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.35,.5,3,7),mats.wood);trunk.position.y=1.5;g.add(trunk);
 const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(2.2,1),mats.green);crown.position.y=4;g.add(crown);
 return add(g,'tree');
}
function lamp(x=0,z=0){
 const g=new THREE.Group();g.position.set(x,0,z);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,5,8),new THREE.MeshStandardMaterial({color:0x404b51,metalness:.65,roughness:.35}));pole.position.y=2.5;g.add(pole);
 const head=new THREE.Mesh(new THREE.BoxGeometry(1.2,.25,.5),new THREE.MeshStandardMaterial({color:0xffe6a1,emissive:0xffc85c,emissiveIntensity:1.5}));head.position.set(.45,5,.0);g.add(head);
 return add(g,'lamp');
}
function road(x=0,z=0){
 const m=new THREE.Mesh(new THREE.BoxGeometry(14,.08,7),mats.road);m.position.set(x,.06,z);return add(m,'road');
}
for(let i=-2;i<=2;i++)road(i*16,0);
for(let i=-2;i<=2;i++){const r=new THREE.Mesh(new THREE.BoxGeometry(7,.08,14),mats.road);r.position.set(0,.065,i*16);add(r,'road')}
building(-20,-18);building(20,-18);building(-20,20);building(20,20);
building(-38,2);tree(-10,-10);tree(11,12);tree(34,12);lamp(-8,-5);lamp(8,5);

const spirit=new THREE.Group();scene.add(spirit);
const skin=new THREE.MeshStandardMaterial({color:0x5dd9d0,roughness:.5,metalness:.12});
const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.65,1.1,5,10),skin);torso.position.y=2.2;spirit.add(torso);
const head=new THREE.Mesh(new THREE.SphereGeometry(.48,20,16),new THREE.MeshStandardMaterial({color:0xf0c9a7,roughness:.8}));head.position.y=3.45;spirit.add(head);
const aura=new THREE.Mesh(new THREE.TorusGeometry(.95,.045,8,48),new THREE.MeshBasicMaterial({color:0x67f3df,transparent:true,opacity:.8}));aura.rotation.x=Math.PI/2;aura.position.y=.1;spirit.add(aura);
const legs=[];
for(const x of [-.28,.28]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.85,4,8),new THREE.MeshStandardMaterial({color:0x253b56}));leg.position.set(x,.85,0);spirit.add(leg);legs.push(leg)}
spirit.position.set(0,0,9);spirit.traverse(o=>{if(o.isMesh)o.castShadow=true});

const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
let dragging=false,dragOffset=new THREE.Vector3(),rightDrag=false,lastX=0,lastY=0;
function pointOnGround(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,camera);const p=new THREE.Vector3();return ray.ray.intersectPlane(plane,p)?p:null}
renderer.domElement.addEventListener('pointerdown',e=>{
 if(e.button===2){rightDrag=true;lastX=e.clientX;lastY=e.clientY;return}
 const p=pointOnGround(e);if(!p)return;
 if(tool==='building'){building(p.x,p.z);return}
 if(tool==='tree'){tree(p.x,p.z);return}
 if(tool==='lamp'){lamp(p.x,p.z);return}
 if(tool==='road'){road(Math.round(p.x/2)*2,Math.round(p.z/2)*2);return}
 ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(objects,true);
 selected=hits.length?hits[0].object:null;
 while(selected&&!selected.userData.editorType)selected=selected.parent;
 if(selected){const root=selected;while(root.parent&&root.parent!==world)selected=root.parent;dragOffset.set(p.x-selected.position.x,0,p.z-selected.position.z);dragging=true}
});
renderer.domElement.addEventListener('pointermove',e=>{
 if(rightDrag){yaw+=(e.clientX-lastX)*.008;lastX=e.clientX;lastY=e.clientY;return}
 if(!dragging||!selected)return;const p=pointOnGround(e);if(!p)return;
 selected.position.set(Math.round((p.x-dragOffset.x)/2)*2,selected.position.y,Math.round((p.z-dragOffset.z)/2)*2);
});
addEventListener('pointerup',()=>{dragging=false;rightDrag=false});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('wheel',e=>{zoom=Math.max(.55,Math.min(2.4,zoom+e.deltaY*.001));},{passive:true});
const keys=new Set();addEventListener('keydown',e=>keys.add(e.key.toLowerCase()));addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>{tool=b.dataset.tool;document.querySelectorAll('[data-tool]').forEach(x=>x.classList.toggle('active',x===b));status.textContent='เครื่องมือ: '+b.textContent}));
document.querySelector('#rotate').onclick=()=>yaw+=Math.PI/4;
document.querySelector('#save').onclick=()=>{const data=objects.map(o=>({type:o.userData.editorType,x:o.position.x,z:o.position.z,ry:o.rotation.y}));localStorage.setItem('arty-world-map-v01',JSON.stringify(data));status.textContent='บันทึกแผนที่แล้ว · '+data.length+' objects'};
document.querySelector('#load').onclick=()=>{const data=JSON.parse(localStorage.getItem('arty-world-map-v01')||'[]');world.clear();objects.length=0;for(const o of data){const m=o.type==='building'?building(o.x,o.z):o.type==='tree'?tree(o.x,o.z):o.type==='lamp'?lamp(o.x,o.z):road(o.x,o.z);m.rotation.y=o.ry||0}status.textContent='โหลดแผนที่แล้ว · '+data.length+' objects'};
let prev=performance.now(),walk=0;
function resize(){const w=mount.clientWidth,h=mount.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)}
new ResizeObserver(resize).observe(mount);resize();
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-prev)/1000,.05);prev=now;
 const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),side=new THREE.Vector3(forward.z,0,-forward.x),move=new THREE.Vector3();
 if(keys.has('w'))move.add(forward);if(keys.has('s'))move.sub(forward);if(keys.has('a'))move.sub(side);if(keys.has('d'))move.add(side);
 if(move.lengthSq()){move.normalize();spirit.position.addScaledVector(move,dt*7);spirit.rotation.y=Math.atan2(move.x,move.z);walk+=dt*10;legs[0].rotation.x=Math.sin(walk)*.55;legs[1].rotation.x=-Math.sin(walk)*.55}else{legs.forEach(l=>l.rotation.x*=.8)}
 const target=new THREE.Vector3(spirit.position.x,1,spirit.position.z);
 const offset=new THREE.Vector3(Math.sin(yaw)*48,48,Math.cos(yaw)*48).multiplyScalar(zoom);
 camera.position.lerp(target.clone().add(offset),.08);camera.lookAt(target);
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);status.textContent='โลกตัวอย่างพร้อมใช้งาน · '+objects.length+' objects';
