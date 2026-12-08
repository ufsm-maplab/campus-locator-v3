import {synonyms, units} from './search-aliases.mjs';
export const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export const canonicalCode=s=>normalize(s).replace(/[^a-z0-9]/g,'').replace(/^0+(?=\d)/,'');
// Canonical vocabulary for matching. Display names remain the catalogue labels.
export function searchText(value) {
 let text = normalize(value).replace(/\b(?:[a-z]\.){2,}/g, acronym=>acronym.replace(/\./g,''));
 for(const {term,pattern} of synonyms)text=text.replace(pattern,term);
 return text.replace(/[^a-z0-9]+/g,' ').trim();
}

const aliasesByBuilding = new Map();
for(const unit of units){
 for(const building of unit.buildings){
  const code=canonicalCode(building);
  aliasesByBuilding.set(code,[...(aliasesByBuilding.get(code)||[]),...unit.aliases]);
 }
}

function namesOf(place){
 return [place.name,...(place.aliases||[]),...(aliasesByBuilding.get(canonicalCode(place.building_code))||[])];
}

export function resolveBuildings(places, prefix){
 const name=searchText(prefix);
 const code=prefix.match(/^(?:(?:pr[eé]dio|edif[ií]cio|bloco)\s+)?(\d+[\s-]*[a-z]?)$/i)?.[1];
 return places.filter(place=>code
  ? canonicalCode(place.building_code)===canonicalCode(code)
  : namesOf(place).some(alias=>searchText(alias)===name));
}

export function findPlaces(places,query) {
 const raw=normalize(query).trim().replace(/^(?:predio|edificio|bloco)\s*(?=\d)/,'');
 const q=searchText(raw);
 const tokens=q.split(' ');
 const isCode=/^\d+[-\s]*[a-z]?$/i.test(raw);
 if(!q)return places.slice();
 return places.map(p=>{
  const code=canonicalCode(p.building_code);
  const text=namesOf(p).map(searchText).join(' ');
  const words=text.split(' ');
  if(isCode){
   const requested=canonicalCode(raw);
   if(code===requested)return {p,score:100};
   return code.startsWith(requested)?{p,score:50}:null;
  }
  if(!tokens.every(t=>t.length<3?words.includes(t):text.includes(t)||normalize(p.building_code).includes(t)))return null;
  const score=searchText(p.name)===q?90:words.includes(q)?70:40;
  return {p,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||
  a.p.building_code.localeCompare(b.p.building_code,'pt-BR',{numeric:true})||
  a.p.name.localeCompare(b.p.name,'pt-BR')).map(item=>item.p);
}
const acronyms=new Set(['UFSM','CT','CTISM','CCNE','CE','CEFD','CCS','CCSH','CAL','CCR','CPD','RU','HUSM','HCV','HVU','INPE','FATEC','CAED','PRAE','PROGRAD','PROGEP','PROINFRA','NAPO','LARP','NTE','LEQSV','LACHEM','CEU','INRI','CPC','IBAMA','CETAS','NIDAL','NESAF','DTG','ITSM','CEPETRO','I','II','III']);
export function displayName(s){return String(s).toLocaleLowerCase('pt-BR').replace(/[\p{L}]+/gu,w=>acronyms.has(w.toUpperCase())?w.toUpperCase():['de','do','da','dos','das','e','em','para'].includes(w)?w:w[0].toLocaleUpperCase('pt-BR')+w.slice(1))}
