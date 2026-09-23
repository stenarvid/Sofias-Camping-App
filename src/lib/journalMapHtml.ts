import type { Palette } from './theme';

export const makeJournalMapHtml = (colors: Palette) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<style>:root{--map-bg:${colors.bg};--pin:${colors.primary};--draft:${colors.warning}}html,body,#map{height:100%;margin:0;background:var(--map-bg)} .pin{width:25px;height:25px;background:var(--pin);border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px #0004}.draft{background:var(--draft)}.leaflet-control-attribution{font-size:10px}</style>
</head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script>
(function(){
  function send(data){window.ReactNativeWebView.postMessage(JSON.stringify(data));}
  if(!window.L){send({type:'error'});return;}
  var map=L.map('map').setView([59.3293,18.0686],6);
  var tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  tiles.on('tileerror',function(){send({type:'tiles-error'});});
  tiles.on('tileload',function(){send({type:'tiles-ok'});});
  var saved=L.layerGroup().addTo(map),draft=null,initial=true;
  function icon(isDraft){return L.divIcon({className:'',html:'<div class="pin '+(isDraft?'draft':'')+'"></div>',iconSize:[31,31],iconAnchor:[15,36]});}
  function place(point){var wrapped=point.wrap();send({type:'place',latitude:wrapped.lat,longitude:wrapped.lng});}
  map.on('click',function(event){place(event.latlng);});
  window.dropPin=function(){place(map.getCenter());};
  window.syncMap=function(data){
    if(data.palette){
      document.documentElement.style.setProperty('--map-bg',data.palette.bg);
      document.documentElement.style.setProperty('--pin',data.palette.primary);
      document.documentElement.style.setProperty('--draft',data.palette.warning);
    }
    if(initial){if(data.journals.length){map.setView([data.journals[0].latitude,data.journals[0].longitude],11);}initial=false;}
    saved.clearLayers();
    data.journals.forEach(function(journal){
      var marker=L.marker([journal.latitude,journal.longitude],{icon:icon(false),title:journal.title}).addTo(saved);
      marker.on('click',function(){send({type:'open',id:journal.id});});
    });
    if(data.draft){
      var position=[data.draft.latitude,data.draft.longitude];
      if(draft){draft.setLatLng(position);}
      else{draft=L.marker(position,{draggable:true,icon:icon(true),title:'Drag to your spot'}).addTo(map);draft.on('dragend',function(){place(draft.getLatLng());});}
    }else if(draft){map.removeLayer(draft);draft=null;}
  };
  send({type:'ready'});
})();
</script></body></html>`;
