import {canonicalCode, normalize, resolveBuildings, searchText} from './search.mjs';

const roomPrefix = /^(?:sala|ambiente)(?=$|[\s,:/])/;
const separators = /^[\s,:/]+/;
const identifier = /\b\d+(?:\s*-\s*[a-z0-9]+)*/g;

export function parseRoomQuery(query, places = []) {
 let value = normalize(query).replace(/[‐‑‒–—]/g, '-').trim();
 let buildings = [];
 if (!roomPrefix.test(value)) {
  // Prefer the longest exact catalogue name, unit alias or building code.
  const words = [...value.matchAll(/[\s,:/]+/g)].reverse();
  for (const separator of words) {
   const prefix = value.slice(0, separator.index);
   const remainder = value.slice(separator.index + separator[0].length);
   if (!remainder || /^\d+[\s-]*[a-z]$/.test(value)) continue;
   buildings = resolveBuildings(places, prefix);
   if (!buildings.length) continue;
   value = remainder;
   break;
  }
 }
 const room = value.match(roomPrefix)?.[0];
 if (room) value = value.slice(room.length).replace(separators, '');
 value = value.replace(identifier, ref => ref.replace(/[\s-]/g, ''));
 const text = searchText(value);
 return {text, buildings, roomOnly: Boolean(room || (buildings.length && /\d/.test(text)))};
}

export function findRooms(floors, query, scope = parseRoomQuery(query)) {
 const {text} = scope;
 const list = floors.flatMap(f => f.rooms.map(r => ({f, r})));
 if (!text) return list;
 const tokens = text.split(' ');
 return list.map(item => {
  const {r, f} = item;
  const refs = [r.id, ...(r.aliases || [])].map(canonicalCode);
  const name = searchText(r.name);
  const words = (name + ' ' + searchText(f.title)).split(' ');
  const matches = tokens.every(token => {
   if (/^\d/.test(token)) {
    const code = canonicalCode(token);
    return refs.some(ref => ref === code || (/^\d+$/.test(code) && ref.includes(code)));
   }
   return words.some(word => token.length < 3 ? word === token : word.includes(token));
  });
  if (!matches) return null;
  const score = refs.includes(canonicalCode(text)) ? 100 :
   refs.some(ref => ref.startsWith(text)) ? 80 : name.startsWith(text) ? 60 : 40;
  return {...item, score};
 }).filter(Boolean).sort((a, b) => b.score - a.score ||
  a.f.id.localeCompare(b.f.id) || a.r.id.localeCompare(b.r.id, 'pt-BR', {numeric: true}));
}
