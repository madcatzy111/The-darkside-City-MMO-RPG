import * as THREE from 'three';
import './style.css';

const mount=document.querySelector('#viewport'),status=document.querySelector('#status');
const scene=new THREE.Scene();scene.background=new THREE.Color(0xc8d3c4);
const camera=new THREE.OrthographicCamera(-90,90,90,-90,.1,1200);camera.position.set(0,360,0);camera.lookAt(0,0,0);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff,0x77816e,2.2));
const sun=new THREE.DirectionalLight(0xffffff,2.1);sun.position.set(-100,180,80);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const city=new THREE.Group();scene.add(city);
const mat=(c,rough=1)=>new THREE.MeshStandardMaterial({color:c,roughness:rough});
const M={grass:mat('#9caf83'),park:mat('#80a96d'),road:mat('#343b42'),side:mat('#b9b8ad'),line:mat('#e9dfad'),white:mat('#f4f1e8'),roof:mat('#8e6554'),wall:mat('#d9d0bd'),blue:mat('#8caeb7'),glass:mat('#60929b'),tree:mat('#397b4a'),bush:mat('#5c914c'),trunk:mat('#79553b'),market:mat('#e0b65d'),red:mat('#bd5145'),sign:mat('#176b75'),dark:mat('#28343a')};
const objects=[];let activeTool='select',selected=null,drag=null,pan=null,zoom=1;
function add(mesh,type,label=''){mesh.userData={type,label};mesh.castShadow=true;mesh.receiveShadow=true;city.add(mesh);objects.push(mesh);return mesh}
function slab(x,z,w,d,y,h,material,type='prop',label=''){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y+h/2,z);return add(m,type,label)}
function flat(x,z,w,d,material,type='surface',label=''){return slab(x,z,w,d,.05,.1,material,type,label)}
function textSprite(txt,color='#fff',bg='#26343b',scale=1){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.strokeStyle='#ffffff';ctx.lineWidth=8;ctx.strokeRect(4,4,504,120);ctx.fillStyle=color;ctx.font='bold 48px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,256,64,480);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(15*scale,3.75*scale),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;return m}
function sign(x,z,txt,color='#fff',bg='#176b75',w=1){const g=new THREE.Group();g.position.set(x,3,z);const p=textSprite(txt,color,bg,w);g.add(p);return add(g,'sign',txt)}
function tree(x,z,bush=false){const g=new THREE.Group();g.position.set(x,0,z);if(!bush){const t=new THREE.Mesh(new THREE.CylinderGeometry(.55,.8,3,7),M.trunk);t.position.y=1.5;g.add(t)}const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(bush?1.8:3,1),bush?M.bush:M.tree);crown.position.y=bush?1.5:4;g.add(crown);return add(g,bush?'bush':'tree',bush?'พุ่มไม้':'ต้นไม้')}
function building(x,z,w=15,d=12,name='อาคารพาณิชย์',color=M.wall,roof=M.roof,kind='building'){
 const g=new THREE.Group();g.position.set(x,0,z);
 const base=new THREE.Mesh(new THREE.BoxGeometry(w,7,d),color);base.position.y=3.5;g.add(base);
 const top=new THREE.Mesh(new THREE.BoxGeometry(w+1,1,d+1),roof);top.position.y=7.5;g.add(top);
 const front=new THREE.Mesh(new THREE.BoxGeometry(w*.62,2.6,.25),M.glass);front.position.set(0,2.1,d/2+.14);g.add(front);
 const label=textSprite(name,'#fff','#33444a',Math.min(1.1,w/15));label.position.set(0,8.3,0);g.add(label);
 return add(g,kind,name)
}
function roadH(z,x1,x2,width=10){const len=x2-x1;flat((x1+x2)/2,z,len,width,M.road,'road','ถนนลาดยาง');flat((x1+x2)/2,z-width/2-1,len,2,M.side,'sidewalk','ฟุตบาท');flat((x1+x2)/2,z+width/2+1,len,2,M.side,'sidewalk','ฟุตบาท');for(let x=x1+8;x<x2-4;x+=16)flat(x,z,.9,.6,M.line,'roadmark','เส้นแบ่งเลน')}
function roadV(x,z1,z2,width=10){const len=z2-z1;flat(x,(z1+z2)/2,width,len,M.road,'road','ถนนลาดยาง');flat(x-width/2-1,(z1+z2)/2,2,len,M.side,'sidewalk','ฟุตบาท');flat(x+width/2+1,(z1+z2)/2,2,len,M.side,'sidewalk','ฟุตบาท');for(let z=z1+8;z<z2-4;z+=16)flat(x,z,.6,.9,M.line,'roadmark','เส้นแบ่งเลน')}
function park(x,z,w,d){flat(x,z,w,d,M.park,'park','สวนสาธารณะ');for(let i=-1;i<=1;i++){tree(x+i*w*.28,z-d*.25);tree(x+i*w*.28,z+d*.25);tree(x+i*w*.28,z,true)}}
function special(x,z,w,d,title,kind,color=M.wall){
 flat(x,z,w+5,d+5,M.side,'sidewalk','ลานอาคาร');flat(x,z,w,d,M.park,'yard','พื้นที่ภายใน');const b=building(x,z,w*.7,d*.65,title,color,M.roof,kind);return b
}
function vendor(x,z,title='รถพ่วงขายของริมทาง'){const g=new THREE.Group();g.position.set(x,0,z);const body=new THREE.Mesh(new THREE.BoxGeometry(7,3,4),M.market);body.position.y=2;g.add(body);const canopy=new THREE.Mesh(new THREE.BoxGeometry(8,.5,5),M.red);canopy.position.y=4;g.add(canopy);for(const xx of [-2.5,2.5]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,.5,12),M.dark);wheel.rotation.z=Math.PI/2;wheel.position.set(xx,.8,2);g.add(wheel)}const lab=textSprite(title,'#fff','#a13e32',.55);lab.position.y=4.5;g.add(lab);return add(g,'vendor',title)}
function extinguisher(x,z){const g=new THREE.Group();g.position.set(x,0,z);const b=new THREE.Mesh(new THREE.CylinderGeometry(.45,.5,2,12),M.red);b.position.y=1;g.add(b);const h=new THREE.Mesh(new THREE.TorusGeometry(.35,.08,6,12),M.dark);h.position.y=2;g.add(h);return add(g,'fire-extinguisher','ถังดับเพลิง')}
function billboard(x,z,txt){const g=new THREE.Group();g.position.set(x,0,z);const p=new THREE.Mesh(new THREE.BoxGeometry(9,5,.5),M.sign);p.position.y=7;g.add(p);const t=textSprite(txt,'#ffe9a8','#14535d',.55);t.position.set(0,7.1,.3);g.add(t);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.3,.4,6,8),M.dark);pole.position.y=3;g.add(pole);return add(g,'billboard',txt)}
// Map base: large connected urban area
flat(0,0,650,650,M.grass,'terrain','Khaha Bangphil City');
const bounds=[-280,-210,-140,-70,0,70,140,210,280];
for(let i=0;i<bounds.length;i++){roadH(bounds[i],-300,300, i===0||i===8?14:10);roadV(bounds[i],-300,300,i===0||i===8?14:10)}
// arterial boulevards and Thai road details
roadH(-210,-300,300,18);roadH(0,-300,300,18);roadV(-140,-300,300,18);roadV(140,-300,300,18);
sign(-135,-205,'ถนนเทพารักษ์','#fff','#176b75',1.3);sign(145,10,'ถนนบางพลี','#fff','#176b75',1.2);
for(let x=-260;x<=260;x+=35){tree(x,-220);tree(x,220);tree(x,-210,true);tree(x,210,true)}
// District zones - one district, three named urban sub-areas
flat(-145,0,125,580,mat('#c8c5ae'),'zone','เมืองไทยประกัน');
flat(0,0,145,580,mat('#c7cbb4'),'zone','เมืองเคหะบางพลี');
flat(150,0,125,580,mat('#c6cbb2'),'zone','เมืองลิฟท์แก้ว');
sign(-145,-270,'เมืองไทยประกัน','#fff','#315f69',1.5);
sign(0,-270,'เมืองเคหะบางพลี','#fff','#315f69',1.5);
sign(150,-270,'เมืองลิฟท์แก้ว','#fff','#315f69',1.5);
// Residential and commercial blocks, Thai shop-houses and compounds
for(let z=-175;z<=175;z+=70){for(let x=-250;x<=250;x+=70){
 if((Math.abs(x)<100&&Math.abs(z)<60)||(Math.abs(x+140)<50&&Math.abs(z+210)<25))continue;
 const w=11+(Math.abs(x+z)%4),d=10+(Math.abs(x-z)%4);
 building(x+18,z+18,w,d,(Math.abs(x+z)%3===0)?'บ้านพักอาศัย':'อาคารพาณิชย์',M.wall,M.roof,'building');
 if(Math.abs(x)%140<40)building(x+38,z+18,8,9,'ร้านค้า',M.white,M.red,'shop');
}}
 // School, hospital, police, sport, market, recreation
special(-225,-150,36,28,'โรงเรียนเคหะบางพลี','school',M.white);sign(-225,-128,'โรงเรียน','#fff','#285b9a');
special(65,-150,35,30,'โรงพยาบาลบางพลี','hospital',M.white);sign(65,-128,'โรงพยาบาล','#fff','#b84444');
special(225,-150,30,25,'สถานีตำรวจ','police',M.white);sign(225,-130,'สถานีตำรวจ','#fff','#285b9a');
special(-225,140,40,32,'ตลาดสดเคหะ','fresh-market',M.market);sign(-225,120,'ตลาดสด','#fff','#a66c27');
special(70,140,38,30,'ตลาดชุมชน','market',M.market);sign(70,120,'ตลาดชุมชน','#fff','#a66c27');
special(220,140,44,35,'สนามกีฬาเมือง','stadium',M.white);
flat(220,140,34,22,mat('#3d9b64'),'sports-field','สนามฟุตบอล');flat(220,140,18,22,mat('#5eaa6e'),'sports-field','สนามบอล');
for(const x of [204,236]){flat(x,140,1,20,M.white,'sports-line','เส้นสนาม')}flat(220,140,34,.6,M.white,'sports-line','เส้นกลาง');
park(-225,30,38,34);sign(-225,10,'สวนสาธารณะ','#fff','#37794c');
park(70,30,35,32);sign(70,10,'สนามเด็กเล่น','#fff','#37794c');
flat(70,30,16,12,mat('#e6bc63'),'playground','สนามเด็กเล่น');for(let i=0;i<4;i++)tree(58+i*8,35,true);
// roadside vendors and street furniture
for(const [x,z] of [[-105,-90],[-35,-90],[105,-90],[175,-90],[-105,80],[0,80],[175,80],[-250,0]])vendor(x,z);
for(let x=-260;x<=260;x+=35){extinguisher(x,-7);billboard(x+9,5,'โปรโมชันชุมชน');}
for(let x=-245;x<=245;x+=35){for(const z of [-196,196]){tree(x,z,true);}}
for(let x=-255;x<=255;x+=55){for(const z of [-245,245]){const g=new THREE.Group();g.position.set(x,0,z);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,5,8),M.dark);pole.position.y=2.5;g.add(pole);const head=new THREE.Mesh(new THREE.SphereGeometry(.7,8,8),mat('#ffe7a0'));head.position.y=5;g.add(head);add(g,'streetlight','ไฟถนน')}}
sign(0,285,'KHAHA BANGPHIL CITY · อำเภอเคหะบางพลี','#fff','#153c48',2.1);
const spirit=new THREE.Group();scene.add(spirit);const torso=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.8,4,8),mat('#1aa7a2'));torso.position.y=2;spirit.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(1.2,12,10),mat('#efc6a2'));head.position.y=4.8;spirit.add(head);spirit.position.set(0,0,0);
const keys=new Set();addEventListener('keydown',e=>keys.add(e.key.toLowerCase()));addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function groundPoint(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const p=new THREE.Vector3();return ray.ray.intersectPlane(groundPlane,p)?p:null}
function setTool(t){activeTool=t;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));status.textContent='เครื่องมือ: '+t}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button===2){pan={x:e.clientX,y:e.clientY,cx:camera.position.x,cz:camera.position.z};return}const p=groundPoint(e);if(!p)return;if(activeTool==='select'){ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(city.children,true);selected=hits.length?hits[0].object:null;while(selected&&!selected.userData.type)selected=selected.parent;if(selected){let root=selected;while(root.parent&&root.parent!==city)root=root.parent;selected=root;drag={x:p.x-selected.position.x,z:p.z-selected.position.z}}}});
renderer.domElement.addEventListener('pointermove',e=>{if(pan){const k=1/zoom;camera.position.x=pan.cx-(e.clientX-pan.x)*k*.8;camera.position.z=pan.cz+(e.clientY-pan.y)*k*.8;camera.lookAt(camera.position.x,0,camera.position.z);return}if(drag&&selected){const p=groundPoint(e);if(p)selected.position.set(Math.round((p.x-drag.x)/2)*2,selected.position.y,Math.round((p.z-drag.z)/2)*2)}});
addEventListener('pointerup',()=>{pan=null;drag=null});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('wheel',e=>{zoom=Math.max(.35,Math.min(2.8,zoom*Math.exp(-e.deltaY*.001)));camera.zoom=zoom;camera.updateProjectionMatrix()},{passive:true});
document.querySelector('#zoom-in').onclick=()=>{zoom=Math.min(2.8,zoom*1.2);camera.zoom=zoom;camera.updateProjectionMatrix()};
document.querySelector('#zoom-out').onclick=()=>{zoom=Math.max(.35,zoom/1.2);camera.zoom=zoom;camera.updateProjectionMatrix()};
document.querySelector('#home-view').onclick=()=>{camera.position.set(0,360,0);camera.lookAt(0,0,0);zoom=1;camera.zoom=1;camera.updateProjectionMatrix()};
document.querySelector('#save').onclick=()=>{localStorage.setItem('darkside-city-layout-v02',JSON.stringify({version:2,city:'Khaha Bangphil City',district:'อำเภอเคหะบางพลี',subcities:['ไทยประกัน','เคหะบางพลี','ลิฟท์แก้ว']}));status.textContent='บันทึกผังเมืองตั้งต้นแล้ว'};
document.querySelector('#load').onclick=()=>{status.textContent='โหลดผังเมือง Khaha Bangphil City แล้ว'};
document.querySelector('#district').onclick=()=>{status.textContent='อำเภอเคหะบางพลี · เมืองไทยประกัน · เมืองเคหะบางพลี · เมืองลิฟท์แก้ว'};
function resize(){const w=mount.clientWidth,h=mount.clientHeight;camera.left=-90*w/Math.min(w,h);camera.right=90*w/Math.min(w,h);camera.top=90*h/Math.min(w,h);camera.bottom=-90*h/Math.min(w,h);camera.updateProjectionMatrix();renderer.setSize(w,h)}
new ResizeObserver(resize).observe(mount);resize();
let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;const speed=45*dt;if(keys.has('w'))spirit.position.z-=speed;if(keys.has('s'))spirit.position.z+=speed;if(keys.has('a'))spirit.position.x-=speed;if(keys.has('d'))spirit.position.x+=speed;renderer.render(scene,camera)}requestAnimationFrame(animate);
status.textContent='KHAHA BANGPHIL CITY · อำเภอเคหะบางพลี · '+objects.length+' วัตถุเมือง';
