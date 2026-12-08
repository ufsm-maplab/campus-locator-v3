import {normalize} from './search.mjs';
export function findRooms(floors,query){
 const q=normalize(query).trim().replace(/^(sala|ambiente)\s+/,''),tokens=q.split(/\s+/).filter(Boolean);
 const list=floors.flatMap(f=>f.rooms.map(r=>({f,r})));
 if(!tokens.length)return list;
 return list.map(item=>{const {r,f}=item,refs=[r.id,...r.aliases].map(normalize),text=normalize([r.name,...refs,f.title,'centro de tecnologia CT predio 07'].join(' '));if(!tokens.every(t=>/^\d+[a-z-]*$/.test(t)?refs.some(ref=>ref.includes(t)):text.includes(t)))return null;const score=refs.includes(q)?100:refs.some(ref=>ref.startsWith(q))?80:normalize(r.name).startsWith(q)?60:40;return {...item,score};}).filter(Boolean).sort((a,b)=>b.score-a.score||a.f.id.localeCompare(b.f.id)||a.r.id.localeCompare(b.r.id,'pt-BR',{numeric:true}));
}
