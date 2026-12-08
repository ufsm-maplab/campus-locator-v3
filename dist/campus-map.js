const center = [-53.716, -29.7182];
const tileURL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const credit = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export function campusMap(host, notify) {
  try {
    if (window.maplibregl) return vectorMap(host, notify);
  } catch {
    host.replaceChildren();
    host.classList.remove('maplibregl-map');
  }
  return leafletMap(host, notify);
}

function tileFeedback(notify) {
  let failures = 0;
  return () => {
    if (++failures === 3) notify('Mapa base indisponível. A busca continua disponível.');
  };
}

function markerElement(place, onSelect) {
  const button = document.createElement('button');
  button.className = 'map-pin';
  button.textContent = place.building_code;
  button.title = place.name;
  button.setAttribute('aria-label', 'Prédio ' + place.building_code + ' · ' + place.name);
  button.onclick = event => {
    event.stopPropagation();
    onSelect(place);
  };
  return button;
}

function vectorMap(host, notify) {
  const GL = window.maplibregl;
  const map = new GL.Map({
    container: host, center, zoom: 16.5, maxZoom: 21,
    dragRotate: false, pitchWithRotate: false, attributionControl: false,
    style: {
      version: 8,
      sources: {
        osm: {type: 'raster', tiles: [tileURL], tileSize: 256, maxzoom: 19}
      },
      layers: [
        {id: 'background', type: 'background', paint: {'background-color': '#ebeee9'}},
        {id: 'osm', type: 'raster', source: 'osm', paint: {'raster-saturation': -.72, 'raster-opacity': .78}}
      ]
    }
  });
  map.touchZoomRotate.disableRotation();
  map.on('error', tileFeedback(notify));
  const markers = [];
  let selected, user;
  function updateMarkers() {
    const occupied = [];
    const priority = place => place.id === selected ? 2 : Number(place.building_code === '07');
    const ordered = [...markers].sort((a, b) => priority(b.place) - priority(a.place));
    for (const {place, button} of ordered) {
      const active = place.id === selected;
      const {x, y} = map.project(place.location.coordinates);
      const visible = active || (map.getZoom() >= 15.5 && !occupied.some(([px, py]) => Math.abs(px-x) < 44 && Math.abs(py-y) < 28));
      button.style.visibility = visible ? '' : 'hidden';
      if (visible) occupied.push([x, y]);
    }
  }
  map.on('move', updateMarkers);
  return {
    populate(places, onSelect) {
      for (const place of places) {
        const button = markerElement(place, onSelect);
        new GL.Marker({element: button}).setLngLat(place.location.coordinates).addTo(map);
        markers.push({place, button});
      }
      updateMarkers();
    },
    footprints(data) {
      const add = () => {
        map.addSource('buildings', {type: 'geojson', data});
        map.addLayer({id: 'buildings', type: 'fill', source: 'buildings', minzoom: 15,
          paint: {'fill-color': '#97aeb1', 'fill-opacity': .32, 'fill-outline-color': '#779399'}});
      };
      if (map.isStyleLoaded()) add();
      else map.once('load', add);
    },
    select(id) {
      selected = id;
      for (const {place, button} of markers) button.classList.toggle('selected', place.id === id);
      updateMarkers();
    },
    resize() { map.resize(); },
    center(coords, zoom, offset = 0) { map.jumpTo({center: coords, zoom, padding: {bottom: offset, top: 0, left: 0, right: 0}}); },
    fit(places) {
      const bounds = new GL.LngLatBounds();
      for (const place of places) bounds.extend(place.location.coordinates);
      const camera = map.cameraForBounds(bounds, {padding: 64});
      if (camera) map.jumpTo({...camera, padding: {top: 0, right: 0, bottom: 0, left: 0}});
    },
    zoom(delta) { map.setZoom(map.getZoom() + delta); },
    locate(coords) {
      if (!user) {
        const dot = document.createElement('div');
        dot.className = 'userdot';
        user = new GL.Marker({element: dot}).setLngLat(coords).addTo(map);
      } else user.setLngLat(coords);
      this.center(coords, 17.5);
    }
  };
}

function leafletMap(host, notify) {
  const latLng = ([lon, lat]) => [lat, lon];
  const map = L.map(host, {zoomControl: false, attributionControl: false, maxZoom: 21})
    .setView(latLng(center), 17);
  L.tileLayer(tileURL, {maxNativeZoom: 19, maxZoom: 21, attribution: credit})
    .addTo(map).on('tileerror', tileFeedback(notify));
  const markers = new Map();
  let user;
  const icon = (place, active) => {
    const span = document.createElement('span');
    span.textContent = place.building_code;
    return L.divIcon({className:'map-pin' + (active ? ' selected' : ''), html: span.outerHTML,
      iconSize: [34, 24], iconAnchor: [17, 12]});
  };
  return {
    populate(places, onSelect) {
      for (const place of places) {
        const pin = L.marker(latLng(place.location.coordinates), {icon: icon(place), title: place.name}).addTo(map);
        pin.on('click', () => onSelect(place));
        markers.set(place.id, {pin, place});
      }
    },
    footprints() {},
    select(id) {
      for (const {pin, place} of markers.values()) pin.setIcon(icon(place, place.id === id));
    },
    resize() { map.invalidateSize(); },
    center(coords, zoom, offset = 0) {
      map.setView(latLng(coords), Math.round(zoom + .5), {animate: false});
      if (offset) map.panBy([0, offset / 2], {animate: false});
    },
    fit(places) { map.fitBounds(L.latLngBounds(places.map(p => latLng(p.location.coordinates))), {padding: [54, 70]}); },
    zoom(delta) { if (delta > 0) map.zoomIn(); else map.zoomOut(); },
    locate(coords) {
      if (!user) user = L.circleMarker(latLng(coords), {radius: 7, color: 'white', weight: 3, fillColor: '#276ac7', fillOpacity: 1}).addTo(map);
      else user.setLatLng(latLng(coords));
      this.center(coords, 17.5);
    }
  };
}
