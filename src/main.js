import * as THREE from 'three';
import './style.css';

const mount=document.querySelector('#viewport'),status=document.querySelector('#status');
const scene=new THREE.Scene();scene.background=new THREE.Color(0xc8d3c4);
// Third-person perspective camera for the playable city (not the map-editor top view).
const camera=new THREE.PerspectiveCamera(55,1,.1,1800);
const CAMERA_HEIGHT=34,CAMERA_BACK=40;
const cameraTarget=new THREE.Vector3(0,4,-12);
camera.position.set(0,CAMERA_HEIGHT,CAMERA_BACK);camera.up.set(0,1,0);camera.lookAt(cameraTarget);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff,0x77816e,2.2));
const sun=new THREE.DirectionalLight(0xffffff,2.1);sun.position.set(-100,180,80);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
const city=new THREE.Group();scene.add(city);
const mat=(c,rough=1)=>new THREE.MeshStandardMaterial({color:c,roughness:rough});
const M={grass:mat('#9caf83'),park:mat('#80a96d'),road:mat('#343b42'),side:mat('#b9b8ad'),line:mat('#e9dfad'),white:mat('#f4f1e8'),roof:mat('#8e6554'),wall:mat('#d9d0bd'),blue:mat('#8caeb7'),glass:mat('#60929b'),tree:mat('#397b4a'),bush:mat('#5c914c'),trunk:mat('#79553b'),market:mat('#e0b65d'),red:mat('#bd5145'),sign:mat('#176b75'),dark:mat('#28343a')};
const objects=[];let activeTool='select',selected=null,drag=null,pan=null,zoom=1;
const districts={
 'thai-prakan':{label:'เมืองไทยประกัน',minX:-280,maxX:-70,centerX:-175},
 'kheha':{label:'เมืองเคหะบางพลี',minX:-70,maxX:70,centerX:0},
 'lift-kaew':{label:'เมืองลิฟท์แก้ว',minX:70,maxX:280,centerX:175}
};
let currentDistrict='thai-prakan';
let houseNumber=1;
function belongsToDistrict(o,id=currentDistrict){const d=districts[id];return o.position.x>=d.minX&&o.position.x<=d.maxX}
function clampToDistrict(x,z,id=currentDistrict){const d=districts[id];return {x:Math.max(d.minX+3,Math.min(d.maxX-3,x)),z:Math.max(-300,Math.min(300,z))}}
function focusDistrict(id){const d=districts[id];cameraTarget.set(d.centerX,0,0);camera.position.set(d.centerX,CAMERA_HEIGHT,CAMERA_BACK);camera.up.set(0,1,0);camera.lookAt(cameraTarget);zoom=1;camera.zoom=1;camera.updateProjectionMatrix()}
function setDistrict(id){if(!districts[id])return;currentDistrict=id;selected=null;drag=null;document.querySelectorAll('[data-district]').forEach(b=>b.classList.toggle('active',b.dataset.district===id));document.querySelector('#district-hint').textContent='กำลังแก้ไข: '+districts[id].label;focusDistrict(id);status.textContent='เลือกพื้นที่ '+districts[id].label+' · อำเภอเคหะบางพลี';}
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
 if(!['building','shop','house'].includes(kind)){const label=textSprite(name,'#fff','#33444a',Math.min(1.1,w/15));label.position.set(0,8.3,0);g.add(label);}
 return add(g,kind,name)
}
function roadH(z,x1,x2,width=10){const len=x2-x1;flat((x1+x2)/2,z,len,width,M.road,'road','ถนนลาดยาง');flat((x1+x2)/2,z-width/2-1,len,2,M.side,'sidewalk','ฟุตบาท');flat((x1+x2)/2,z+width/2+1,len,2,M.side,'sidewalk','ฟุตบาท');for(let x=x1+8;x<x2-4;x+=16)flat(x,z,.9,.6,M.line,'roadmark','เส้นแบ่งเลน');return objects[objects.length-1]??null}
function roadV(x,z1,z2,width=10){const len=z2-z1;flat(x,(z1+z2)/2,width,len,M.road,'road','ถนนลาดยาง');flat(x-width/2-1,(z1+z2)/2,2,len,M.side,'sidewalk','ฟุตบาท');flat(x+width/2+1,(z1+z2)/2,2,len,M.side,'sidewalk','ฟุตบาท');for(let z=z1+8;z<z2-4;z+=16)flat(x,z,.6,.9,M.line,'roadmark','เส้นแบ่งเลน');return objects[objects.length-1]??null}
function park(x,z,w,d){const ground=flat(x,z,w,d,M.park,'park','สวนสาธารณะ');for(let i=-1;i<=1;i++){tree(x+i*w*.28,z-d*.25);tree(x+i*w*.28,z+d*.25);tree(x+i*w*.28,z,true)}return ground}
function special(x,z,w,d,title,kind,color=M.wall){
 flat(x,z,w+5,d+5,M.side,'sidewalk','ลานอาคาร');flat(x,z,w,d,M.park,'yard','พื้นที่ภายใน');const b=building(x,z,w*.7,d*.65,title,color,M.roof,kind);return b
}
function vendor(x,z,title='รถพ่วงขายของริมทาง'){const g=new THREE.Group();g.position.set(x,0,z);const body=new THREE.Mesh(new THREE.BoxGeometry(7,3,4),M.market);body.position.y=2;g.add(body);const canopy=new THREE.Mesh(new THREE.BoxGeometry(8,.5,5),M.red);canopy.position.y=4;g.add(canopy);for(const xx of [-2.5,2.5]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,.5,12),M.dark);wheel.rotation.z=Math.PI/2;wheel.position.set(xx,.8,2);g.add(wheel)}const lab=textSprite(title,'#fff','#a13e32',.55);lab.position.y=4.5;g.add(lab);return add(g,'vendor',title)}
function extinguisher(x,z){const g=new THREE.Group();g.position.set(x,0,z);const b=new THREE.Mesh(new THREE.CylinderGeometry(.45,.5,2,12),M.red);b.position.y=1;g.add(b);const h=new THREE.Mesh(new THREE.TorusGeometry(.35,.08,6,12),M.dark);h.position.y=2;g.add(h);return add(g,'fire-extinguisher','ถังดับเพลิง')}
function billboard(x,z,txt){const g=new THREE.Group();g.position.set(x,0,z);const p=new THREE.Mesh(new THREE.BoxGeometry(9,5,.5),M.sign);p.position.y=7;g.add(p);const t=textSprite(txt,'#ffe9a8','#14535d',.55);t.position.set(0,7.1,.3);g.add(t);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.3,.4,6,8),M.dark);pole.position.y=3;g.add(pole);return add(g,'billboard',txt)}
// Map base: large connected urban area
flat(0,0,650,650,M.grass,'terrain','Khaha Bangphil City');
// Soft district tint overlays, kept beneath the road/building layers.
const zoneMat=(c)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.16,depthWrite:false});
flat(-145,0,126,570,zoneMat('#d5a77d'),'district-zone','เมืองไทยประกัน');
flat(0,0,144,570,zoneMat('#7ca8c9'),'district-zone','เมืองเคหะบางพลี');
flat(150,0,126,570,zoneMat('#8dbb87'),'district-zone','เมืองลิฟท์แก้ว');

// Canal network inspired by the waterways around Bang Phli. Water is laid below roads.
const waterMat=new THREE.MeshStandardMaterial({color:'#438f9b',roughness:.22,metalness:.12});
const bankMat=mat('#b5a58b');
function canalH(z,x1,x2,width=12){
 const len=x2-x1;flat((x1+x2)/2,z,len+8,width+6,bankMat,'canal-bank','ตลิ่งคลอง');
 flat((x1+x2)/2,z,len,width,waterMat,'canal','คลองชลประทาน');
 for(let x=x1+24;x<x2-20;x+=82){
   const reed=new THREE.Group();reed.position.set(x,0,z+width*.42);
   for(let i=0;i<4;i++){const stem=new THREE.Mesh(new THREE.CylinderGeometry(.08,.12,2.2,5),M.tree);stem.position.set(i*.5,1,0);stem.rotation.z=-.18;reed.add(stem)}
   add(reed,'canal-reeds','กอหญ้าริมคลอง');
 }
}
function canalV(x,z1,z2,width=12){
 const len=z2-z1;flat(x,(z1+z2)/2,width+6,len+8,bankMat,'canal-bank','ตลิ่งคลอง');
 flat(x,(z1+z2)/2,width,len,waterMat,'canal','คลองชลประทาน');
}
canalV(70,-300,300,11);canalH(105,-300,300,10);canalH(-105,-300,300,8);
// Small bridges reconnect streets crossing the canal.
function bridge(x,z,w=18,d=16,vertical=false){
 const deck=new THREE.Mesh(new THREE.BoxGeometry(vertical?d:w,.8,vertical?w:d),mat('#b7a58a'));
 deck.position.set(x,.65,z);add(deck,'bridge','สะพานข้ามคลอง');
 for(const side of [-1,1]){
   const rail=new THREE.Mesh(new THREE.BoxGeometry(vertical?d:.45,1.2,vertical?.45:d),M.white);
   rail.position.set(x,.95,z+side*(vertical?w/2:d/2));add(rail,'bridge-rail','ราวสะพาน');
 }
}
bridge(70,-210,18,16,true);bridge(70,0,18,16,true);bridge(70,210,18,16,true);
bridge(-140,105,18,16,false);bridge(140,105,18,16,false);

const bounds=[-280,-210,-140,-70,0,70,140,210,280];
for(let i=0;i<bounds.length;i++){roadH(bounds[i],-300,300, i===0||i===8?14:10);roadV(bounds[i],-300,300,i===0||i===8?14:10)}
// arterial boulevards and Thai road details
roadH(-210,-300,300,18);roadH(0,-300,300,18);roadV(-140,-300,300,18);roadV(140,-300,300,18);
sign(-135,-205,'ถนนเทพารักษ์','#fff','#176b75',1.3);sign(145,10,'ถนนบางพลี','#fff','#176b75',1.2);
for(let x=-260;x<=260;x+=35){tree(x,-220);tree(x,220);tree(x,-210,true);tree(x,210,true)}
// District zones - one district, three named urban sub-areas
// Districts are identified by boundary signage; road surfaces remain visible.
sign(-145,-270,'เมืองไทยประกัน','#fff','#315f69',1.5);
sign(0,-270,'เมืองเคหะบางพลี','#fff','#315f69',1.5);
sign(150,-270,'เมืองลิฟท์แก้ว','#fff','#315f69',1.5);
// Dense Thai neighbourhood blocks: detached homes, row houses and shopfronts.
function house(x,z,w=10,d=9,roofMat=M.roof){
 const g=new THREE.Group();g.position.set(x,0,z);
 const body=new THREE.Mesh(new THREE.BoxGeometry(w,4.2,d),M.white);body.position.y=2.1;g.add(body);
 const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.72,2.4,4),roofMat);roof.position.y=5.2;roof.rotation.y=Math.PI/4;g.add(roof);
 const door=new THREE.Mesh(new THREE.BoxGeometry(1.5,2.5,.18),M.trunk);door.position.set(0,1.25,d/2+.12);g.add(door);
 const winMat=M.glass;
 for(const xx of [-w*.27,w*.27]){const win=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.25,.16),winMat);win.position.set(xx,2.65,d/2+.13);g.add(win)}
 const num=houseNumber++;const plaque=textSprite('เลขที่ '+String(num).padStart(3,'0'),'#fff','#31545a',.25);plaque.position.set(w*.32,2.1,d/2+.24);g.add(plaque);
 return add(g,'house','บ้านเลขที่ '+String(num).padStart(3,'0'));
}
for(let z=-175;z<=175;z+=70){for(let x=-245;x<=245;x+=70){
 const nearSpecial=(Math.abs(x+225)<42&&Math.abs(z+150)<38)||(Math.abs(x-65)<42&&Math.abs(z+150)<38)||(Math.abs(x-225)<40&&Math.abs(z+150)<34)||(Math.abs(x+225)<48&&Math.abs(z-140)<42)||(Math.abs(x-70)<46&&Math.abs(z-140)<40)||(Math.abs(x-220)<52&&Math.abs(z-140)<46)||(Math.abs(x+225)<48&&Math.abs(z-30)<42)||(Math.abs(x-70)<42&&Math.abs(z-30)<40);
 if(nearSpecial)continue;
 const offsets=[[-17,-16],[0,-16],[17,-16],[-17,3],[0,3],[17,3],[-17,21],[0,21],[17,21]];
 offsets.forEach(([ox,oz],i)=>{
   if((Math.abs(x)<90&&Math.abs(z)<55)&&i%2===0)return;
   house(x+ox,z+oz,8+(i%3),7+(i%2),i%2?M.roof:M.red);
 });
 if(Math.abs(x)%140<45){building(x+28,z+3,10,12,'ร้านค้า',M.white,M.red,'shop')}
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

// Thai road furniture and markings: zebra crossings, stop bars, bus shelters and traffic signals.
function crosswalkH(x,z){
 for(let i=-4;i<=4;i++)flat(x+i*2,z,1.1,5,M.white,'crosswalk','ทางม้าลาย');
 flat(x,z-4,20,.55,M.white,'stop-line','เส้นหยุด');
}
function crosswalkV(x,z){
 for(let i=-4;i<=4;i++)flat(x,z+i*2,5,1.1,M.white,'crosswalk','ทางม้าลาย');
 flat(x-4,z,.55,20,M.white,'stop-line','เส้นหยุด');
}
for(const [x,z] of [[-140,-210],[-140,0],[140,0],[0,-210],[0,140]]){crosswalkH(x,z);crosswalkV(x,z)}
function trafficLight(x,z){
 const g=new THREE.Group();g.position.set(x,0,z);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,5,8),M.dark);pole.position.y=2.5;g.add(pole);
 const box=new THREE.Mesh(new THREE.BoxGeometry(.9,2.3,.7),M.dark);box.position.set(.35,4.4,0);g.add(box);
 for(let i=0;i<3;i++){const bulb=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),mat(['#d64b42','#e3bd45','#43a76b'][i],.4));bulb.position.set(.35,5.1-i*.7,.4);g.add(bulb)}
 return add(g,'traffic-light','สัญญาณไฟจราจร');
}
for(const [x,z] of [[-132,-202],[-132,8],[148,8],[8,-202],[8,148]])trafficLight(x,z);
function busStop(x,z){
 const g=new THREE.Group();g.position.set(x,0,z);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(8,.5,3),M.sign);roof.position.y=4;g.add(roof);
 for(const xx of [-3.4,3.4]){const p=new THREE.Mesh(new THREE.BoxGeometry(.25,4,.25),M.dark);p.position.set(xx,2,0);g.add(p)}
 const bench=new THREE.Mesh(new THREE.BoxGeometry(5,.5,1),M.trunk);bench.position.set(0,1.2,.8);g.add(bench);
 const board=textSprite('ป้ายรถเมล์','#fff','#176b75',.42);board.position.set(0,4.3,-.2);g.add(board);
 return add(g,'bus-stop','ป้ายรถเมล์');
}
busStop(-118,-195);busStop(162,20);busStop(-162,195);
function roadArrow(x,z,rotation=0){
 const a=new THREE.Mesh(new THREE.ConeGeometry(1.1,2.8,3),M.white);a.rotation.x=Math.PI/2;a.rotation.z=rotation;a.position.set(x,.35,z);return add(a,'road-arrow','ลูกศรจราจร');
}
for(let x=-250;x<=250;x+=70){roadArrow(x,-4,0);roadArrow(x,4,Math.PI)}


// Sub-area identity: local landmarks and distinct streetscape details.
function districtGateway(x,z,title,accent){
 const g=new THREE.Group();g.position.set(x,0,z);
 const left=new THREE.Mesh(new THREE.BoxGeometry(1.4,8,1.4),mat(accent));left.position.set(-7,4,0);g.add(left);
 const right=left.clone();right.position.x=7;g.add(right);
 const beam=new THREE.Mesh(new THREE.BoxGeometry(16,1.6,1.6),mat(accent));beam.position.y=8;g.add(beam);
 const plaque=textSprite(title,'#fff',accent,.78);plaque.position.set(0,9,0);g.add(plaque);
 return add(g,'district-gateway',title);
}
districtGateway(-145,-252,'ไทยประกัน','#9b6746');
districtGateway(0,-252,'เคหะบางพลี','#326c88');
districtGateway(150,-252,'ลิฟท์แก้ว','#477c54');
// Signature clusters: Thai Prakan commercial row, Kheha housing courts, Lift Kaew market lane.
for(let i=0;i<5;i++){
 building(-235+i*20,-55,13,10,'ร้านค้าไทยประกัน',M.white,i%2?M.red:M.roof,'shop');
}
for(let i=0;i<4;i++){
 house(-52+i*17,85,11,10,i%2?M.roof:M.red);
 tree(-52+i*17+5,95,true);
}
for(let i=0;i<5;i++){
 vendor(178+(i%2)*14,65+Math.floor(i/2)*13,'แผงตลาดลิฟท์แก้ว');
}

// roadside vendors and street furniture
for(const [x,z] of [[-105,-90],[-35,-90],[105,-90],[175,-90],[-105,80],[0,80],[175,80],[-250,0]])vendor(x,z);
for(let x=-260;x<=260;x+=35){extinguisher(x,-7);billboard(x+9,5,'โปรโมชันชุมชน');}
for(let x=-245;x<=245;x+=35){for(const z of [-196,196]){tree(x,z,true);}}
for(let x=-255;x<=255;x+=55){for(const z of [-245,245]){const g=new THREE.Group();g.position.set(x,0,z);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,5,8),M.dark);pole.position.y=2.5;g.add(pole);const head=new THREE.Mesh(new THREE.SphereGeometry(.7,8,8),mat('#ffe7a0'));head.position.y=5;g.add(head);add(g,'streetlight','ไฟถนน')}}
sign(0,285,'KHAHA BANGPHIL CITY · อำเภอเคหะบางพลี','#fff','#153c48',2.1);
// Playable low-poly avatar: head, torso, arms and legs with walk-cycle pivots.
const spirit=new THREE.Group();scene.add(spirit);
const skin=mat('#e8b995'),shirt=mat('#16a6a0'),pants=mat('#263b62'),shoe=mat('#252a30');
const torso=new THREE.Mesh(new THREE.BoxGeometry(3.2,4.1,1.8),shirt);torso.position.y=4.3;spirit.add(torso);
const head=new THREE.Mesh(new THREE.SphereGeometry(1.25,10,8),skin);head.position.set(0,7.35,0);spirit.add(head);
const hair=new THREE.Mesh(new THREE.SphereGeometry(1.28,10,6,0,Math.PI*2,0,Math.PI*.55),mat('#292321'));hair.position.set(0,7.75,0);spirit.add(hair);
const limb=(w,h,d,material)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
const arms=[],legs=[];
for(const side of [-1,1]){const a=new THREE.Group();a.position.set(side*2,5.8,0);const am=limb(1,3.1,1,skin);am.position.y=-1.35;a.add(am);spirit.add(a);arms.push(a);
const l=new THREE.Group();l.position.set(side*.85,2.35,0);const lm=limb(1.15,3.2,1.35,pants);lm.position.y=-1.35;l.add(lm);const foot=limb(1.25,.65,2,shoe);foot.position.set(0,-2.85,-.35);l.add(foot);spirit.add(l);legs.push(l)}
spirit.position.set(0,0,0);spirit.rotation.y=0;
let walkPhase=0;
function movePlayer(dt){let dx=0,dz=0;if(keys.has('w')||keys.has('arrowup'))dz-=1;if(keys.has('s')||keys.has('arrowdown'))dz+=1;if(keys.has('a')||keys.has('arrowleft'))dx-=1;if(keys.has('d')||keys.has('arrowright'))dx+=1;
const moving=dx!==0||dz!==0;if(moving){const len=Math.hypot(dx,dz);dx/=len;dz/=len;const speed=keys.has('shift')?52:34;const nx=spirit.position.x+dx*speed*dt,nz=spirit.position.z+dz*speed*dt;
const blocked=objects.some(o=>{const t=o.userData.type;if(!['house','building','shop','school','hospital','police','fresh-market','market','stadium','vendor'].includes(t))return false;const radius=t==='house'?6.2:t==='vendor'?4.8:8;return Math.hypot(nx-o.position.x,nz-o.position.z)<radius});
if(!blocked&&Math.abs(nx)<290&&Math.abs(nz)<290){spirit.position.x=nx;spirit.position.z=nz}spirit.rotation.y=Math.atan2(dx,dz);walkPhase+=dt*10}else walkPhase=0;
arms.forEach((a,i)=>a.rotation.x=moving?Math.sin(walkPhase+(i*Math.PI))*0.55:0);legs.forEach((l,i)=>l.rotation.x=moving?Math.sin(walkPhase+(i*Math.PI))*0.65:0);
}
const keys=new Set();addEventListener('keydown',e=>keys.add(e.key.toLowerCase()));addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();keys.add(k);b.setPointerCapture(e.pointerId)});const release=e=>{e.preventDefault();keys.delete(k)};b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release)});
addEventListener('keydown',e=>{if(e.key==='Delete'||e.key==='Backspace')removeSelected();if(e.key.toLowerCase()==='r'&&selected)selected.rotation.y+=Math.PI/12;});
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function groundPoint(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const p=new THREE.Vector3();return ray.ray.intersectPlane(groundPlane,p)?p:null}
function setTool(t){activeTool=t;selected=null;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));status.textContent='เครื่องมือ: '+t}
function placeObject(type,x,z){
 let o;
 if(type==='road')o=roadH(z,x-18,x+18,10);
 else if(type==='alley')o=roadH(z,x-13,x+13,6);
 else if(type==='sidewalk')o=flat(x,z,28,3,M.side,'sidewalk','ฟุตบาทใหม่');
 else if(type==='crosswalk'){for(let i=-4;i<=4;i++)flat(x+i*2,z,1.1,5,M.white,'crosswalk','ทางม้าลาย');o=objects[objects.length-1]}
 else if(type==='extinguisher')o=extinguisher(x,z);
 else if(type==='sign')o=sign(x,z,'ป้ายชุมชน');
 else if(type==='house')o=house(x,z,11,9);
 else if(type==='building')o=building(x,z,16,13,'อาคารใหม่',M.wall,M.roof,'building');
 else if(type==='tree')o=tree(x,z);
 else if(type==='bush')o=tree(x,z,true);
 else if(type==='vendor')o=vendor(x,z);
 else if(type==='park')o=park(x,z,28,24);
 else if(type==='lamp'){
   const g=new THREE.Group();g.position.set(x,0,z);
   const p=new THREE.Mesh(new THREE.CylinderGeometry(.2,.28,6,8),M.dark);p.position.y=3;g.add(p);
   const head=new THREE.Mesh(new THREE.SphereGeometry(.8,10,8),mat('#ffe6a0'));head.position.y=6.2;g.add(head);
   o=add(g,'streetlight','ไฟถนน');
 }
 if(o){o.position.x=x;o.position.z=z;selected=o;status.textContent='วาง '+(o.userData.label||type)+' แล้ว';}
 return o;
}
function removeSelected(){
 if(!selected)return;const i=objects.indexOf(selected);if(i>=0)objects.splice(i,1);
 city.remove(selected);selected=null;status.textContent='ลบวัตถุแล้ว';
}
document.querySelector('#rotate').onclick=()=>{if(selected){selected.rotation.y+=Math.PI/12;status.textContent='หมุนวัตถุ 15° แล้ว'}};
document.querySelector('#delete').onclick=removeSelected;
document.querySelector('#duplicate').onclick=()=>{
 if(!selected)return;const copy=selected.clone(true);const q=clampToDistrict(copy.position.x+8,copy.position.z+8);copy.position.x=q.x;copy.position.z=q.z;
 copy.userData={...selected.userData};city.add(copy);objects.push(copy);selected=copy;status.textContent='คัดลอกวัตถุแล้ว';
};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button===2){pan={x:e.clientX,y:e.clientY,tx:cameraTarget.x,tz:cameraTarget.z};return}const p=groundPoint(e);if(!p)return;
 if(activeTool!=='select'){placeObject(activeTool,Math.round(p.x/2)*2,Math.round(p.z/2)*2);return}
 ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(city.children,true);selected=hits.length?hits[0].object:null;
 while(selected&&!selected.userData.type)selected=selected.parent;
 if(selected){let root=selected;while(root.parent&&root.parent!==city)root=root.parent;selected=root;if(!belongsToDistrict(selected)){selected=null;status.textContent='วัตถุอยู่นอกเขตเมืองที่กำลังแก้ไข';return}drag={x:p.x-selected.position.x,z:p.z-selected.position.z};status.textContent='เลือก: '+(selected.userData.label||selected.userData.type)}
});
renderer.domElement.addEventListener('pointermove',e=>{if(pan){const k=1/zoom;cameraTarget.set(pan.tx-(e.clientX-pan.x)*k*.8,0,pan.tz+(e.clientY-pan.y)*k*.8);camera.position.set(cameraTarget.x,CAMERA_HEIGHT,cameraTarget.z+CAMERA_BACK);camera.up.set(0,1,0);camera.lookAt(cameraTarget);return}if(drag&&selected){const p=groundPoint(e);if(p){const q=clampToDistrict(Math.round((p.x-drag.x)/2)*2,Math.round((p.z-drag.z)/2)*2);selected.position.set(q.x,selected.position.y,q.z)}}});
addEventListener('pointerup',()=>{pan=null;drag=null});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('wheel',e=>{zoom=Math.max(.35,Math.min(2.8,zoom*Math.exp(-e.deltaY*.001)));camera.zoom=zoom;camera.updateProjectionMatrix()},{passive:true});
document.querySelector('#zoom-in').onclick=()=>{zoom=Math.min(2.8,zoom*1.2);camera.zoom=zoom;camera.updateProjectionMatrix()};
document.querySelector('#zoom-out').onclick=()=>{zoom=Math.max(.35,zoom/1.2);camera.zoom=zoom;camera.updateProjectionMatrix()};
document.querySelector('#home-view').onclick=()=>{cameraTarget.set(0,0,0);camera.position.set(0,CAMERA_HEIGHT,CAMERA_BACK);camera.up.set(0,1,0);camera.lookAt(cameraTarget);zoom=1;camera.zoom=1;camera.updateProjectionMatrix()};
document.querySelector('#save').onclick=()=>{
 const transforms=objects.map((o,index)=>({index,p:o.position.toArray(),r:o.rotation.toArray(),s:o.scale.toArray()})).filter(t=>belongsToDistrict(objects[t.index]));
 const snapshot={version:4,city:'KHAHA BANGPHIL CITY',district:'อำเภอเคหะบางพลี',subcity:currentDistrict,subcityName:districts[currentDistrict].label,transforms};
 localStorage.setItem('darkside-city-'+currentDistrict,JSON.stringify(snapshot));
 status.textContent='บันทึก '+snapshot.subcityName+' แล้ว · '+transforms.length+' วัตถุ';
};
document.querySelector('#load').onclick=()=>{
 const raw=localStorage.getItem('darkside-city-'+currentDistrict);if(!raw){status.textContent='ยังไม่มีข้อมูลบันทึกของ '+districts[currentDistrict].label;return}
 const snapshot=JSON.parse(raw);snapshot.transforms.forEach(t=>{const o=objects[t.index];if(!o)return;o.position.fromArray(t.p);o.rotation.fromArray(t.r);o.scale.fromArray(t.s)});
 status.textContent='โหลด '+snapshot.subcityName+' สำเร็จ · '+snapshot.transforms.length+' วัตถุ';
};
document.querySelectorAll('[data-district]').forEach(b=>b.onclick=()=>setDistrict(b.dataset.district));
document.querySelector('#district').onclick=()=>{setDistrict(currentDistrict);status.textContent='อำเภอเคหะบางพลี · '+districts[currentDistrict].label+' · มี 3 เมืองย่อย'};
document.querySelector('#action-button').onclick=()=>{status.textContent='กำลังสำรวจเมือง KHАHA BANGPHIL CITY'};
document.querySelector('#character-button').onclick=()=>{status.textContent='ตัวละคร: ผู้เล่นใหม่ · เลเวล 1 · HP 100 · MP 50'};
function resize(){const w=mount.clientWidth,h=mount.clientHeight;camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();renderer.setSize(w,h)}
new ResizeObserver(resize).observe(mount);resize();
let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;movePlayer(dt);
// Keep the avatar near the lower screen edge and reveal the world ahead, Ragnarok/Ran-style.
cameraTarget.set(spirit.position.x,4,spirit.position.z-12);
camera.position.set(spirit.position.x,spirit.position.y+CAMERA_HEIGHT,spirit.position.z+CAMERA_BACK);
camera.up.set(0,1,0);camera.lookAt(cameraTarget);
renderer.render(scene,camera)}requestAnimationFrame(animate);
setDistrict('thai-prakan');status.textContent='KHAHA BANGPHIL CITY · 1 อำเภอ · 3 เมืองย่อย · '+objects.length+' วัตถุเมือง · คลองและสะพาน';
