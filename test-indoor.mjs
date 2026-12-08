import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {findRooms} from './dist/room-search.mjs';
import {IndoorView} from './dist/indoor-view.js';
const data=JSON.parse(fs.readFileSync(new URL('./dist/indoor/rooms.json',import.meta.url)));
assert.deepEqual(data.floors.map(f=>f.rooms.length),[29,36,39]);
assert.equal(findRooms(data.floors,'pérsio')[0].r.id,'143');
assert.deepEqual(findRooms(data.floors,'persio').map(x=>x.r.id),findRooms(data.floors,'pérsio').map(x=>x.r.id));
assert.equal(findRooms(data.floors,'sala 143')[0].f.id,'ground');
assert.equal(findRooms(data.floors,'337-B')[0].r.id,'337');
assert.equal(findRooms(data.floors,'Érico Henn')[0].r.id,'305-A');
assert.equal(findRooms(data.floors,'not-a-real-place').length,0);
const tc={window:{},console};vm.createContext(tc);vm.runInContext(fs.readFileSync(new URL('./dist/vendor/three.js',import.meta.url),'utf8'),tc);globalThis.THREE=tc.window.THREE;globalThis.window={THREE};
for(const f of data.floors){
 assert.equal(new Set(f.rooms.map(r=>r.id)).size,f.rooms.length);
 for(const r of f.rooms){
  assert(r.polygon.every(p=>p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]>=0&&p[0]<=f.width&&p[1]<=f.height));
  const shape=new THREE.Shape();r.polygon.forEach((p,i)=>shape[i?'lineTo':'moveTo'](p[0],-p[1]));shape.closePath();const g=new THREE.ShapeGeometry(shape);assert(g.index.count>0);
 }
 // Exercise actual camera code at portrait/landscape/desktop sizes and several angles.
 for(const [width,height]of [[302,420],[700,270],[1000,650]])for(const angle of [0,.6,1.57,2.4])for(const elevation of [.3,.95,1.56]){
  const v=Object.create(IndoorView.prototype);Object.assign(v,{floor:f,host:{hidden:false,clientWidth:width,clientHeight:height},target:{x:f.width/2,y:f.height/2},focusBounds:{minX:0,maxX:f.width,minY:0,maxY:f.height},zoom:1,view:'3d',angle,elevation,camera:new THREE.OrthographicCamera(-1,1,1,-1,.1,3000),renderer:{setSize(){},render(){}},renderLabels(){}});
  v.render();
  for(const x of [0,f.width])for(const z of [0,f.height])for(const y of [0,f.wallHeight]){const p=new THREE.Vector3(x,y,z).project(v.camera);assert(Math.abs(p.x)<=1.001&&Math.abs(p.y)<=1.001&&p.z>=-1&&p.z<=1,`Camera clipping ${f.id} ${width}/${height}`);}
  const oldHalf=v.half;v.target.x+=150;v.target.y+=80;v.render();assert(Math.abs(oldHalf-v.half)<.0001,'Pan should not change zoom.');
 }
 for(const file of [f.pdf,f.drawing])assert(fs.existsSync(new URL('./dist/indoor/'+file,import.meta.url)));
}
console.log('104 rooms: search, aliases, polygon triangulation and 108 camera framing configurations passed.');
