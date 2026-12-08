const NS='http://www.w3.org/2000/svg';
export function bounds(poly){return {minX:Math.min(...poly.map(p=>p[0])),maxX:Math.max(...poly.map(p=>p[0])),minY:Math.min(...poly.map(p=>p[1])),maxY:Math.max(...poly.map(p=>p[1]))};}
export function roomBounds(room){return bounds(room.polygon);}
function contains(poly,x,y){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function anchor(room){const b=roomBounds(room),p=[(b.minX+b.maxX)/2,(b.minY+b.maxY)/2];if(contains(room.polygon,...p))return p;for(let y=b.minY+1;y<b.maxY;y+=(b.maxY-b.minY)/10)for(let x=b.minX+1;x<b.maxX;x+=(b.maxX-b.minX)/10)if(contains(room.polygon,x,y))return [x,y];return room.polygon[0];}
const palette={classroom:'#c2dcec',office:'#e0e8f0',service:'#f2e4c7'};
export class IndoorView{
 constructor(host,onSelect,onError,index){this.host=host;this.index=index;this.onSelect=onSelect;this.onError=onError;this.view='2d';this.rotation=false;this.drawing=false;this.angle=.26;this.elevation=.82;this.pointers=new Map();this.zoom=1;this.selected=null;this.initialFit=true;
 this.svg=document.createElementNS(NS,'svg');this.svg.classList.add('indoor-plan');this.svg.setAttribute('aria-label','Planta interativa do prédio 07');
 this.webgl=document.createElement('div');this.webgl.className='indoor-webgl';this.webgl.hidden=true;
 this.labels=document.createElement('div');this.labels.className='indoor-labels';host.replaceChildren(this.svg,this.webgl,this.labels);
 new ResizeObserver(()=>this.render()).observe(host);this.bindGestures();}
 setFloor(floor,roomId=null){const changed=this.floor?.id!==floor.id;this.floor=floor;this.selected=roomId;if(changed){this.buildSVG();this.buildIndex();if(this.renderer)this.build3D();this.fit();}else this.paint();if(roomId)this.focus(roomId);else if(!changed)this.render();}
 fit(){if(!this.floor)return;this.target={x:this.floor.width/2,y:this.floor.height/2};this.focusBounds={minX:0,maxX:this.floor.width,minY:0,maxY:this.floor.height};this.zoom=1;this.render();}
 focus(id){const room=this.floor.rooms.find(r=>r.id===id);if(!room)return;this.selected=id;const b=roomBounds(room);const pad=Math.max(48,(b.maxY-b.minY)*.75);this.focusBounds={minX:b.minX-pad,maxX:b.maxX+pad,minY:b.minY-pad,maxY:b.maxY+pad};this.target={x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2};this.zoom=1;this.paint();this.render();}
 clearSelection(){this.selected=null;this.paint();this.render();}
 setView(view){if(view==='3d'&&!this.renderer){if(!this.init3D())return false;this.build3D();}this.view=view;this.svg.style.display=view==='3d'?'none':'';this.webgl.hidden=view!=='3d';this.render();return true;}
 setDrawing(value){this.drawing=value;if(this.underlay){this.underlay.setAttribute('visibility',value?'visible':'hidden');if(value)this.underlay.setAttribute('href','indoor/'+this.floor.drawing);}this.paint();}
 svgNode(tag,attrs={}){const n=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;}
 buildSVG(){this.svg.replaceChildren();const f=this.floor;this.svg.append(this.svgNode('rect',{x:0,y:0,width:f.width,height:f.height,rx:3,fill:'#f9fbfc',stroke:'#acbecb','vector-effect':'non-scaling-stroke'}));this.underlay=this.svgNode('image',{...(this.drawing?{href:'indoor/'+f.drawing}:{}),x:0,y:0,width:f.width,height:f.height,preserveAspectRatio:'none',visibility:this.drawing?'visible':'hidden'});this.svg.append(this.underlay);this.paths=new Map();
 for(const r of f.rooms){const path=this.svgNode('path',{d:r.polygon.map((p,i)=>(i?'L':'M')+p.join(',')).join(' ')+' Z',stroke:'#8198aa','stroke-width':.8,'vector-effect':'non-scaling-stroke'});this.paths.set(r.id,path);this.svg.append(path);}
 for(const s of f.stairs){const g=this.svgNode('g',{'aria-label':'Escada'});g.append(this.svgNode('rect',{x:s.x-9,y:s.y-22,width:18,height:44,fill:'#c2cfd2',stroke:'#718a93','stroke-width':.7}));for(let y=-18;y<22;y+=5)g.append(this.svgNode('path',{d:`M ${s.x-8},${s.y+y} h 16`,stroke:'#718a93','stroke-width':.7}));this.svg.append(g);}this.paint();}
 buildIndex(){
  if(!this.index)return;
  const floor=this.floor;
  const map=this.svgNode('svg',{viewBox:`0 0 ${floor.width} ${floor.height}`,'aria-hidden':'true'});
  for(const room of floor.rooms){
   map.append(this.svgNode('polygon',{points:room.polygon.map(point=>point.join(',')).join(' '),fill:'#a8c4d8'}));
  }
  this.indexMarker=this.svgNode('rect',{y:0,height:floor.height,fill:'#005c8b25',stroke:'#005c8b','stroke-width':2,'vector-effect':'non-scaling-stroke',rx:10});
  map.append(this.indexMarker);
  this.index.replaceChildren(map);
  const labels=['Início da planta','Centro da planta','Fim da planta'];
  labels.forEach((label,section)=>{
   const button=document.createElement('button');
   button.setAttribute('aria-label',label);
   button.title=label;
   button.onclick=()=>{
    const x=floor.width*(section+.5)/3;
    this.target={x,y:floor.height/2};
    this.focusBounds={minX:x-floor.width/5,maxX:x+floor.width/5,minY:0,maxY:floor.height};
    this.zoom=1;
    this.render();
   };
   this.index.append(button);
  });
 }
 updateIndex(){
  if(!this.indexMarker)return;
  const width=Math.min(this.floor.width,2*this.half*this.width/this.height);
  this.indexMarker.setAttribute('width',width);
  this.indexMarker.setAttribute('x',Math.max(0,Math.min(this.floor.width-width,this.target.x-width/2)));
 }
 paint(){if(!this.floor)return;for(const r of this.floor.rooms){const p=this.paths?.get(r.id);if(p){p.setAttribute('fill',r.id===this.selected?'#f6a461':palette[r.kind]);p.setAttribute('fill-opacity',this.drawing ? (r.id===this.selected ? .45 : .12) : 1);p.setAttribute('stroke',r.id===this.selected?'#925020':'#8198aa');p.setAttribute('stroke-width',r.id===this.selected?2:1);}const mesh=this.meshes?.find(m=>m.userData.room===r.id);if(mesh)mesh.material.color.set(r.id===this.selected?'#f6a461':palette[r.kind]);}}
 init3D(){try{const T=window.THREE;if(!T)throw Error('Biblioteca 3D indisponível.');this.renderer=new T.WebGLRenderer({antialias:true,alpha:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));this.webgl.append(this.renderer.domElement);this.scene=new T.Scene();this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,20000);this.scene.add(new T.HemisphereLight(0xffffff,0x82969a,2));const light=new T.DirectionalLight(0xffffff,1.7);light.position.set(-300,900,300);this.scene.add(light);this.group=new T.Group();this.scene.add(this.group);this.raycaster=new T.Raycaster();return true;}catch(e){this.onError('3D indisponível neste dispositivo. A planta 2D continua disponível.');return false;}}
 build3D(){const T=window.THREE;while(this.group.children.length){const c=this.group.children[0];this.group.remove(c);c.geometry?.dispose();c.material?.dispose();}this.meshes=[];const f=this.floor;const base=new T.Mesh(new T.BoxGeometry(f.width,1,f.height),new T.MeshStandardMaterial({color:'#f9fbfc'}));base.position.set(f.width/2,-.6,f.height/2);this.group.add(base);
 for(const r of f.rooms){const shape=new T.Shape();r.polygon.forEach((p,i)=>shape[i?'lineTo':'moveTo'](p[0],-p[1]));shape.closePath();const geom=new T.ShapeGeometry(shape);geom.rotateX(-Math.PI/2);const mesh=new T.Mesh(geom,new T.MeshStandardMaterial({color:palette[r.kind],side:T.DoubleSide,roughness:1}));mesh.position.y=.05;mesh.userData.room=r.id;this.group.add(mesh);this.meshes.push(mesh);
 r.polygon.forEach((a,i)=>{const b=r.polygon[(i+1)%r.polygon.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);let spans=[[0,len]];for(const d of r.doors.filter(d=>d.edge===i)){const c=d.t*len,w=Math.min(d.width,len*.9);spans=spans.flatMap(([lo,hi])=>c+w/2<=lo||c-w/2>=hi?[[lo,hi]]:[[lo,Math.max(lo,c-w/2)],[Math.min(hi,c+w/2),hi]].filter(([a,b])=>b-a>.01));}for(const [lo,hi]of spans){const mid=(lo+hi)/2;const wall=new T.Mesh(new T.BoxGeometry(hi-lo,f.wallHeight,1.1),new T.MeshStandardMaterial({color:'#f5f8f8',roughness:1}));wall.position.set(a[0]+dx*mid/len,f.wallHeight/2,a[1]+dz*mid/len);wall.rotation.y=-Math.atan2(dz,dx);this.group.add(wall);}});
 }this.paint();}
 get width(){return this.host.clientWidth;}get height(){return this.host.clientHeight;}
 render(){if(!this.floor||this.host.hidden||this.width<2||this.height<2)return;const w=this.width,h=this.height,b=this.focusBounds,aspect=w/h;
 if(this.view==='2d'){const half=Math.max((b.maxY-b.minY)/2,(b.maxX-b.minX)/aspect/2)*1.1/this.zoom;this.half=half;this.svg.setAttribute('viewBox',`${this.target.x-half*aspect} ${this.target.y-half} ${2*half*aspect} ${2*half}`);this.svg.setAttribute('preserveAspectRatio','none');}
 else{const T=window.THREE,dist=Math.max(this.floor.width,this.floor.height)*3,cam=this.camera;cam.position.set(this.target.x+dist*Math.cos(this.elevation)*Math.sin(this.angle),dist*Math.sin(this.elevation),this.target.y+dist*Math.cos(this.elevation)*Math.cos(this.angle));cam.lookAt(this.target.x,0,this.target.y);cam.updateMatrixWorld(true);
 let maxX=0,maxY=0;for(const x of [this.target.x-(b.maxX-b.minX)/2,this.target.x+(b.maxX-b.minX)/2])for(const z of [this.target.y-(b.maxY-b.minY)/2,this.target.y+(b.maxY-b.minY)/2])for(const y of [0,this.floor.wallHeight]){const p=new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse);maxX=Math.max(maxX,Math.abs(p.x));maxY=Math.max(maxY,Math.abs(p.y));}
 const half=Math.max(maxY,maxX/aspect)*1.1/this.zoom;this.half=half;cam.left=-half*aspect;cam.right=half*aspect;cam.top=half;cam.bottom=-half;cam.near=.1;cam.far=dist+Math.max(this.floor.width,this.floor.height)*4;cam.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.renderer.render(this.scene,cam);}
 this.renderLabels();this.updateIndex();}
 screenPoint(p,y=0){if(this.view==='2d')return {x:this.width/2+(p[0]-this.target.x)*this.height/(2*this.half),y:this.height/2+(p[1]-this.target.y)*this.height/(2*this.half)};const q=new THREE.Vector3(p[0],y,p[1]).project(this.camera);return {x:(q.x+1)*this.width/2,y:(1-q.y)*this.height/2};}
 renderLabels(){this.labels.replaceChildren();const occupied=[];const rooms=[...this.floor.rooms].sort((a,b)=>Number(b.id===this.selected)-Number(a.id===this.selected));for(const r of rooms){const p=this.screenPoint(anchor(r),this.view==='3d'?this.floor.wallHeight+1:0),bb=roomBounds(r),pixels=Math.min(bb.maxX-bb.minX,bb.maxY-bb.minY)*this.height/(2*this.half);if(r.id!==this.selected&&pixels<27)continue;const labelWidth=Math.max(30,r.id.length*7+14),rect=[p.x-labelWidth/2,p.y-14,p.x+labelWidth/2,p.y+14];if(rect[0]<0||rect[2]>this.width||rect[1]<0||rect[3]>this.height)continue;if(r.id!==this.selected&&occupied.some(q=>rect[0]<q[2]+3&&rect[2]>q[0]-3&&rect[1]<q[3]+3&&rect[3]>q[1]-3))continue;occupied.push(rect);const button=document.createElement('button');button.className='room-label'+(r.id===this.selected?' active':'');button.textContent=r.id;button.title=r.name;button.setAttribute('aria-label',r.id+' · '+r.name);button.style.left=p.x+'px';button.style.top=p.y+'px';button.onclick=()=>this.onSelect(r.id);this.labels.append(button);}}
 worldPoint(x,y){if(this.view==='2d')return {x:this.target.x+(x-this.width/2)*2*this.half/this.height,y:this.target.y+(y-this.height/2)*2*this.half/this.height};this.raycaster.setFromCamera(new THREE.Vector2(x/this.width*2-1,1-y/this.height*2),this.camera);const point=new THREE.Vector3();const hit=this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),point);return hit?{x:point.x,y:point.z}:this.target;}
 zoomBy(factor,x=this.width/2,y=this.height/2){if(!this.floor)return;const before=this.worldPoint(x,y);this.zoom=Math.min(40,Math.max(.3,this.zoom*factor));this.render();const after=this.worldPoint(x,y);this.target.x+=before.x-after.x;this.target.y+=before.y-after.y;this.render();}
 pick(x,y){if(this.view==='3d'){this.raycaster.setFromCamera(new THREE.Vector2(x/this.width*2-1,1-y/this.height*2),this.camera);const hit=this.raycaster.intersectObjects(this.meshes)[0];if(hit)this.onSelect(hit.object.userData.room);}else{const p=this.worldPoint(x,y);const r=this.floor.rooms.find(r=>contains(r.polygon,p.x,p.y));if(r)this.onSelect(r.id);}}
 bindGestures(){const h=this.host;h.addEventListener('contextmenu',e=>e.preventDefault());h.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();h.setPointerCapture(e.pointerId);const r=h.getBoundingClientRect();this.pointers.set(e.pointerId,{x:e.clientX-r.left,y:e.clientY-r.top});this.gestureStart={x:e.clientX,y:e.clientY};if(this.pointers.size===1)this.moved=false;else this.moved=true;});
 h.addEventListener('pointermove',e=>{const old=this.pointers.get(e.pointerId);if(!old)return;const r=h.getBoundingClientRect(),p={x:e.clientX-r.left,y:e.clientY-r.top};const before=[...this.pointers.values()];this.pointers.set(e.pointerId,p);if(Math.hypot(e.clientX-this.gestureStart.x,e.clientY-this.gestureStart.y)>5)this.moved=true;
 if(this.pointers.size===2){const after=[...this.pointers.values()],d0=Math.hypot(before[0].x-before[1].x,before[0].y-before[1].y),d1=Math.hypot(after[0].x-after[1].x,after[0].y-after[1].y),cx=(before[0].x+before[1].x)/2,cy=(before[0].y+before[1].y)/2;const world0=this.worldPoint(cx,cy);if(d0>2)this.zoom=Math.max(.3,Math.min(40,this.zoom*d1/d0));this.render();const world1=this.worldPoint((after[0].x+after[1].x)/2,(after[0].y+after[1].y)/2);this.target.x+=world0.x-world1.x;this.target.y+=world0.y-world1.y;}
 else if(this.view==='3d'&&(this.rotation||e.buttons===2||e.shiftKey)){this.angle-=(p.x-old.x)*.008;this.elevation=Math.max(.3,Math.min(1.56,this.elevation+(p.y-old.y)*.006));}
 else{const a=this.worldPoint(old.x,old.y),b=this.worldPoint(p.x,p.y);this.target.x+=a.x-b.x;this.target.y+=a.y-b.y;}this.render();});
 h.addEventListener('pointerup',e=>{if(!this.pointers.has(e.pointerId))return;const p=this.pointers.get(e.pointerId);if(!this.moved&&this.pointers.size===1)this.pick(p.x,p.y);this.pointers.delete(e.pointerId);});for(const event of ['pointercancel','lostpointercapture'])h.addEventListener(event,e=>this.pointers.delete(e.pointerId));h.addEventListener('wheel',e=>{e.preventDefault();const r=h.getBoundingClientRect();this.zoomBy(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top);},{passive:false});}
}
