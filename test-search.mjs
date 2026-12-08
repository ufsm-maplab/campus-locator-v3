import assert from 'node:assert/strict';import fs from 'node:fs';import {findPlaces,displayName} from './dist/search.mjs';
const p=JSON.parse(fs.readFileSync(new URL('./dist/data/places.json',import.meta.url)));assert.equal(p.length,282);assert.equal(findPlaces(p,'7')[0].building_code,'07');assert.equal(findPlaces(p,'prédio 7')[0].building_code,'07');assert.equal(findPlaces(p,'74-c')[0].building_code,'74C');assert.equal(findPlaces(p,'99a')[0].building_code,'99A');assert.equal(findPlaces(p,'reitoria')[0].building_code,'47');assert.equal(findPlaces(p,'75').filter(x=>x.building_code==='75').length,2);assert.equal(findPlaces(p,'85').filter(x=>x.building_code==='85').length,3);assert.equal(findPlaces(p,'não existe xyzzy').length,0);assert.deepEqual(findPlaces(p,'quimica'),findPlaces(p,'química'));assert.equal(findPlaces(p,'60Q').length,0);assert.equal(displayName('CENTRO DE TECNOLOGIA (CT)'),'Centro de Tecnologia (CT)');assert.equal(new Set(p.map(x=>x.id)).size,282);console.log('Search and reviewed-catalog checks passed.');

const codes = query => findPlaces(p, query).map(place => place.building_code).sort();
assert.deepEqual(codes('R.U.'), ['31', '31A']);
assert.deepEqual(codes('RU'), codes('Restaurante Universitário'));
assert.deepEqual(codes('WC'), codes('Sanitário'));
assert.deepEqual(codes('CT'), codes('Centro de Tecnologia'));
assert.deepEqual(codes('CCSH'), ['74A','74B','74C','74D','74E','74F']);
assert.deepEqual(codes('Centro de Ciências Sociais e Humanas'), codes('CCSH'));
