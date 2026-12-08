import {findPlaces,displayName,canonicalCode} from './search.mjs';
import {findRooms, parseRoomQuery} from './room-search.mjs';
import {IndoorView} from './indoor-view.js';
import {campusMap} from './campus-map.js';
import {decorate, icon} from './icons.js';
const $=s=>document.querySelector(s);
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
let places=[],indoor,mode='campus',floor,room,building,timer,results=[],current={kind:'campus'};
const map=campusMap($('#campusMap'),message=>{if(mode==='campus')toast(message);});
const coords=p=>p.location.coordinates;
const panorama=document.querySelector('#panorama');
async function openPanorama(button, title){
 const state=current;
 button.disabled=true;
 try {
  const {showPanorama}=await import('./panorama.js');
  if(current===state&&!$('#sheet').hidden)showPanorama(panorama,title,'./indoor/panoramas/ct-202.jpg');
 } catch {
  toast('Não foi possível abrir a vista 360°.');
 } finally {
  button.disabled=false;
 }
}
for(const [id,name,label] of [
 ['back','back','Voltar'],['about','info','Sobre o mapa'],['closeAbout','close','Fechar'],
 ['closeSheet','close','Fechar ficha'],['closeSearch','back','Fechar busca'],['clear','close','Limpar busca'],
 ['locate','locate','Minha localização'],['overview','frame','Enquadrar mapa'],
 ['zoomIn','plus','Ampliar'],['zoomOut','minus','Reduzir'],
 ['drawingToggle','layers','Sobrepor planta original'],['rotate','rotate','Arrastar para girar']
]) decorate($('#'+id),name,label);
$('#searchIcon').innerHTML=icon('search');
const view=new IndoorView($('#indoorView'),id=>route({kind:'room',floor:floor.id,room:id}),toast,$('#planIndex'));
function toast(text){clearTimeout(timer);$('#toast').textContent=text;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,4500);}
function route(state,replace=false){history[replace?'replaceState':'pushState'](state,'',state.kind==='campus'?location.pathname:('#'+new URLSearchParams(state)));apply(state);}
function closeSearch(){const wasOpen=!$('#searchPanel').hidden;$('#searchPanel').hidden=true;if(wasOpen){$('#query').blur();$('#searchOpen').focus({preventScroll:true});}}
function measureSheet(){document.body.style.setProperty('--sheet-height',$('#sheet').hidden?'0px':$('#sheet').getBoundingClientRect().height+'px');}
function dismissSheet(){$('#sheet').hidden=true;document.body.classList.remove('has-sheet');measureSheet();view.render();}
function showSheet(eyebrow,title,sub){$('#sheetEyebrow').textContent=eyebrow;$('#sheetTitle').textContent=title;$('#sheetSub').textContent=sub;$('#sheetActions').replaceChildren();$('#sheetInfo').replaceChildren();$('#sheetMore').open=false;$('#sheetMore').hidden=false;$('#sheet').hidden=false;document.body.classList.add('has-sheet');measureSheet();}
new ResizeObserver(()=>{measureSheet();view.render();}).observe($('#sheet'));
function action(name,label,fn,visible=false) {
 const button=decorate(node('button'),name,label);
 if(visible){button.className='primary';button.append(node('span',label));}
 button.onclick=fn;
 $('#sheetActions').append(button);
}
function link(name,label,url) {
 const anchor=decorate(node('a'),name,label);
 anchor.href=url;
 anchor.target='_blank';
 anchor.rel='noopener';
 $('#sheetActions').append(anchor);
}
async function share(){try{await navigator.clipboard.writeText(location.href);toast('Link copiado.');}catch{toast('Copie o link na barra de endereço.');}}
function syncViewControls(){
 const is3d=view.view==='3d';
 $('#view2d').setAttribute('aria-pressed',String(!is3d));
 $('#view3d').setAttribute('aria-pressed',String(is3d));
 $('#rotate').hidden=!is3d;
 $('#drawingToggle').hidden=is3d;
 $('#rotate').setAttribute('aria-pressed',String(view.rotation));
 $('#drawingToggle').setAttribute('aria-pressed',String(view.drawing));
}
function apply(state){
 if(panorama?.open)panorama.close();
 closeSearch();dismissSheet();$('#toast').hidden=true;current=state;
 mode=['indoor','room'].includes(state.kind)?'indoor':'campus';
 const inside=mode==='indoor';
 document.body.classList.toggle('indoors',inside);
 $('#campusMap').hidden=inside;
 $('#indoorView').hidden=!inside;
 $('#attribution').hidden=inside;
 $('#modeControls').hidden=!inside;
 $('#back').hidden=state.kind==='campus';
 $('#locate').hidden=inside;
 $('#floors').hidden=!inside;
 $('#planIndex').hidden=!inside;
 $('#searchPrompt').textContent=inside?'Buscar sala no CT':'Buscar prédio ou sala';
 map.select(state.kind==='building'?state.id:null);
 if(!inside){
  room=null;
  map.resize();
  $('#context').textContent='UFSM · Campus sede';
  if(state.kind!=='building')return;
  building=places.find(p=>p.id===state.id);
  if(!building){route({kind:'campus'},true);return;}
  const isCT=canonicalCode(building.building_code)==='7';
  const previewFloor=isCT&&indoor.floors.find(f=>f.id===state.floor);
  const previewRoom=previewFloor&&previewFloor.rooms.find(r=>r.id===state.room);
  showSheet('Prédio '+building.building_code,displayName(building.name),
   previewRoom?'Sala '+previewRoom.id+' · '+previewFloor.title:'Campus sede · Camobi');
  if(isCT)action('plan',previewRoom?'Ver sala':'Ver pavimentos',()=>route(previewRoom?
   {kind:'room',floor:previewFloor.id,room:previewRoom.id}:{kind:'indoor',floor:'ground'}),true);
  link('directions','Abrir trajeto externo','https://www.google.com/maps/dir/?api=1&destination='+[...coords(building)].reverse().join(',')+'&travelmode=walking');
  action('share','Copiar link',share);
  $('#sheetInfo').append(node('p','O ponto indica o prédio. A entrada ainda precisa ser verificada.'));
  map.center(coords(building),18.5,innerWidth<760?$('#sheet').getBoundingClientRect().height:0);
  return;
 }
 building=places.find(p=>canonicalCode(p.building_code)==='7');
 floor=indoor.floors.find(f=>f.id===state.floor)||indoor.floors[0];
 room=state.kind==='room'?floor.rooms.find(r=>r.id===state.room):null;
 if(state.kind==='room'&&!room){toast('Ambiente não encontrado neste pavimento.');route({kind:'indoor',floor:floor.id},true);return;}
 $('#context').replaceChildren(node('strong','07 · Centro de Tecnologia'),node('span',' · '+floor.title));
 $('#floors').replaceChildren();
 for(const f of [...indoor.floors].reverse()){
  const button=node('button',f.id==='ground'?'T':f.id==='second'?'2':'3');
  button.title=f.title;
  button.setAttribute('aria-label',f.title);
  button.setAttribute('aria-pressed',String(f.id===floor.id));
  button.onclick=()=>{if(f.id!==floor.id)route({kind:'indoor',floor:f.id});};
  $('#floors').append(button);
 }
 if(room){
  showSheet('Sala '+room.id+' · '+floor.title,room.name,'Prédio 07 · Centro de Tecnologia');
  action('map','Ver no campus',()=>route({kind:'building',id:building.id,floor:floor.id,room:room.id}),true);
  if(floor.id==='second'&&room.id==='202'){
   const button=node('button','360°');
   button.className='panorama-action';
   button.setAttribute('aria-label','Abrir vista 360° da sala 202');
   const title='Sala '+room.id+' · '+room.name;
   button.onclick=()=>openPanorama(button,title);
   $('#sheetActions').append(button);
  }
  action('share','Copiar link da sala',share);
  link('pdf','Abrir PDF do pavimento','indoor/'+floor.pdf);
  const details=[room.aliases.length?'Referências na planta: '+room.aliases.join(', ')+'.':'',room.notes].filter(Boolean);
  $('#sheetMore').hidden=!details.length;
  $('#sheetInfo').append(...details.map(detail=>node('p',detail)));
 }
 syncViewControls();
 measureSheet();
 view.setFloor(floor,room?.id??null);
 requestAnimationFrame(()=>{measureSheet();view.render();});
}
function search(){
 const q=$('#query').value.trim();
 const scope=parseRoomQuery(q,places);
 const matchesIndoor=!scope.buildings.length||scope.buildings.some(
  place=>canonicalCode(place.building_code)===canonicalCode(indoor.buildingCode));
 const rooms=matchesIndoor?findRooms(indoor.floors,q,scope).map(item=>({...item,type:'room'})):[];
 if(mode==='indoor'||scope.roomOnly)results=rooms;
 else if(q){
  const buildings=findPlaces(places,q).map(p=>({p,type:'building'}));
  const exact=p=>canonicalCode(p.building_code)===canonicalCode(q);
  const codeQuery=/^\d+[\s-]*[a-z]?$/i.test(q);
  results=codeQuery?[...buildings.filter(({p})=>exact(p)),...rooms,...buildings.filter(({p})=>!exact(p))]:
   [...buildings,...rooms];
 } else results=['07','30','47','74C','13'].flatMap(code=>places.filter(p=>p.building_code===code).map(p=>({p,type:'building'})));
 const count=results.length;results=results.slice(0,60);
 $('#searchMeta').textContent=!count?'Nenhum resultado.':count>60?'Mostrando 60 resultados. Refine a busca.':'';$('#results').replaceChildren();
 for(const item of results){const isRoom=item.type==='room';const b=node('button');b.className='result';const code=node('span',isRoom?item.r.id:item.p.building_code);code.className='result-code';const text=node('span');text.className='result-text';text.append(node('span',isRoom?item.r.name:displayName(item.p.name)),node('small',isRoom?'07 · CT · '+item.f.title:'Prédio · Campus sede'));const arrow=node('span');arrow.className='result-arrow';arrow.innerHTML=icon('next');b.append(code,text,arrow);b.onclick=()=>isRoom?route({kind:'room',floor:item.f.id,room:item.r.id}):route({kind:'building',id:item.p.id});$('#results').append(b);}
}
function openSearch(){$('#searchPanel').hidden=false;$('#query').value='';$('#query').placeholder=mode==='campus'?'Prédio, sala, nome ou sigla':'Nome, número ou sigla do ambiente';search();$('#query').focus();}
$('#searchOpen').onclick=openSearch;$('#closeSearch').onclick=closeSearch;$('#query').oninput=search;$('#clear').onclick=()=>{$('#query').value='';search();$('#query').focus();};$('#searchForm').onsubmit=e=>{e.preventDefault();$('#results button')?.click();};
$('#closeSheet').onclick=()=>dismissSheet();
$('#back').onclick=()=>{if(current.kind==='room')route({kind:'indoor',floor:floor.id});else if(mode==='indoor'&&building)route({kind:'building',id:building.id});else route({kind:'campus'});};
$('#overview').onclick=()=>mode==='indoor'?view.fit():map.fit(places);
$('#view2d').onclick=()=>{view.setView('2d');syncViewControls();};
$('#view3d').onclick=()=>{view.setView('3d');syncViewControls();};
$('#rotate').onclick=()=>{view.rotation=!view.rotation;syncViewControls();};
$('#drawingToggle').onclick=()=>{view.setDrawing(!view.drawing);syncViewControls();};
$('#zoomIn').onclick=()=>mode==='campus'?map.zoom(1):view.zoomBy(1.4);
$('#zoomOut').onclick=()=>mode==='campus'?map.zoom(-1):view.zoomBy(1/1.4);
$('#locate').onclick=()=>{
 if(!navigator.geolocation){toast('Localização indisponível neste navegador.');return;}
 navigator.geolocation.getCurrentPosition(p=>{if(mode==='campus')map.locate([p.coords.longitude,p.coords.latitude]);},
  ()=>toast('Não foi possível obter a localização.'));
};
$('#about').onclick=()=>$('#aboutDialog').showModal();$('#closeAbout').onclick=()=>$('#aboutDialog').close();window.addEventListener('popstate',e=>{const state=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));apply(e.state??(state.kind?state:{kind:'campus'}));});window.addEventListener('resize',()=>{measureSheet();map.resize();view.render();});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panorama?.open&&e.target?.closest?.('#panorama')==null){if(!$('#searchPanel').hidden)closeSearch();else if($('#aboutDialog').open)$('#aboutDialog').close();else dismissSheet();}});
try{
 const [p,i]=await Promise.all([fetch('data/places.json'),fetch('indoor/rooms.json')]);if(!p.ok||!i.ok)throw Error('Dados indisponíveis.');places=await p.json();indoor=await i.json();
 map.populate(places,p=>route({kind:'building',id:p.id}));
 fetch('data/buildings.geojson').then(response=>response.ok?response.json():null).then(data=>{if(data)map.footprints(data);}).catch(console.warn);
 const ct=places.find(p=>canonicalCode(p.building_code)==='7');if(ct)map.center(coords(ct),16.9);
 const state=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));if(!['campus','building','indoor','room'].includes(state.kind))state.kind='campus';route(state,true);
}catch(e){toast('Falha ao carregar os dados. Abra usando um servidor HTTP local.');console.error(e);}
