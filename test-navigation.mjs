// Integration test using a minimal DOM/Leaflet harness, without a browser or GPU.
import assert from 'node:assert/strict';
import fs from 'node:fs';
class Element{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.attributes={};this.hidden=false;this.value='';this.textContent='';this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}};this.events={};this.clientWidth=302;this.clientHeight=420;}
 append(...children){this.children.push(...children);}replaceChildren(...children){this.children=[...children];}
 setAttribute(k,v){this.attributes[k]=String(v);}getAttribute(k){return this.attributes[k]??null;}
 addEventListener(k,v){this.events[k]=v;}getBoundingClientRect(){return {left:12,top:119,width:302,height:this.id==='sheet'?205:420};}
 focus(){}blur(){}closest(){return null;}setPointerCapture(){}showModal(){this.open=true;}close(){this.open=false;}
}
const elements=new Map();const get=id=>{if(!elements.has(id)){const e=new Element();e.id=id;elements.set(id,e);}return elements.get(id);};
globalThis.document={querySelector:s=>s==='#results button'?get('results').children[0]:get(s.slice(1)),createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),body:new Element('body')};
globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=fn=>fn();globalThis.innerWidth=390;globalThis.devicePixelRatio=1;
const handlers={};globalThis.window={addEventListener:(name,fn)=>handlers[name]=fn};globalThis.location={pathname:'/index.html',hash:'',href:'http://localhost/index.html'};
globalThis.history={state:null,pushState(s,_,url){this.state=s;location.hash=url.includes('#')?url.slice(url.indexOf('#')):'';},replaceState(s,_,url){this.pushState(s,_,url);}};
const map={setView(){return this;},invalidateSize(){},panBy(){},fitBounds(){},zoomIn(){},zoomOut(){}};
globalThis.L={map:()=>map,tileLayer:()=>({addTo:()=>({on(){}})}),divIcon:x=>x,marker:()=>({addTo(){return this;},bindTooltip(){},on(){},setIcon(){}}),latLngBounds:x=>x};
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('./dist/'+path,import.meta.url)))});
await import('./dist/mobile.js');
const search=q=>{get('searchOpen').onclick();get('query').value=q;get('query').oninput();};
assert.equal(history.state.kind,'campus');
search('07');assert(get('results').children.length>0);get('results').children[0].onclick();assert.equal(history.state.kind,'building');assert.equal(get('sheetActions').children[0].getAttribute('aria-label'),'Ver pavimentos');
get('sheetActions').children[0].onclick();assert.equal(history.state.floor,'ground');assert.equal(get('floors').children.length,3);
get('back').onclick();assert.equal(history.state.kind,'building');get('back').onclick();assert.equal(history.state.kind,'campus');
search('pérsio');assert.equal(get('results').children.length,1);get('results').children[0].onclick();assert.equal(history.state.room,'143');assert.equal(history.state.floor,'ground');assert.match(get('sheetTitle').textContent,/Pérsio/);
get('view3d').onclick();assert.equal(get('view2d').getAttribute('aria-pressed'),'true');assert.match(get('toast').textContent,/2D continua disponível/);
get('back').onclick();get('floors').children[1].onclick();assert.equal(history.state.floor,'second');
search('337-B');get('results').children[0].onclick();assert.equal(history.state.floor,'third');assert.equal(history.state.room,'337');
location.hash='#kind=room&floor=second&room=228';handlers.popstate({state:null});assert.match(get('sheetTitle').textContent,/informatizada/);
location.hash='#kind=room&floor=third&room=not-found';handlers.popstate({state:null});assert.equal(history.state.kind,'indoor');assert.equal(history.state.floor,'third');
get('back').onclick();assert.equal(history.state.kind,'building');get('back').onclick();assert.equal(history.state.kind,'campus');
console.log('Navigation integration passed: building entry, unified search, aliases across floors, room deep links, invalid link recovery, back navigation, and WebGL fallback.');

for(const query of ['CT sala 334','CT 334','C.T. 334a','Centro de Tecnologia 334-A','Prédio 07 sala 334']){
 search(query);
 assert(get('results').children.length > 0, query);
 get('results').children[0].onclick();
 assert.equal(history.state.floor,'third',query);
 assert.equal(history.state.room,'334',query);
 get('back').onclick();
 get('back').onclick();
 get('back').onclick();
}
search('CCSH sala 334');
assert.equal(get('results').children.length,0);
