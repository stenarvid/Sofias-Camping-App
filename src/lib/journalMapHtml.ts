import type { Palette } from "./theme";
import { pinStickers, pinColors } from "./pinStickers";

// Leaflet runs inside a WebView. It sends only place/open events to native;
// JournalMap sends palette, saved pins and the current draft back through syncMap.
export const makeJournalMapHtml = (
  colors: Palette,
) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<style>:root{--map-bg:${colors.bg};--pin:${colors.primary};--draft:${colors.warning}}html,body,#map{height:100%;margin:0;background:var(--map-bg)} .pin{width:25px;height:25px;background:var(--pin);border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px #0004}.pin.focused{box-shadow:0 0 0 4px white,0 0 0 8px var(--pin),0 3px 10px #0005}.draft{background:var(--draft)}.leaflet-control-attribution{font-size:10px}</style>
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
  var saved=L.layerGroup().addTo(map),savedMarkers=Object.create(null),draft=null,initial=true,focused=null;
  var stickers=${JSON.stringify(pinStickers.map((sticker) => sticker.value))};
  var pinColors=${JSON.stringify(pinColors.map((color) => color.value))};
  // Whitelist icon values before putting them in generated HTML or CSS.
  function icon(isDraft,sticker,color,isFocused){
    var safe=stickers.indexOf(sticker)>=0?sticker:'';
    var background=pinColors.indexOf(color)>=0 && color?color:'var(--pin)';
    return L.divIcon({className:'',html:'<div class="pin '+(isDraft?'draft':'')+(isFocused?' focused':'')+'" style="width:34px;height:34px;background:'+background+'"><span style="display:block;transform:rotate(45deg);text-align:center;font-size:24px;line-height:34px">'+safe+'</span></div>',iconSize:[40,40],iconAnchor:[20,48]});
  }
  function place(point){var wrapped=point.wrap();send({type:'place',latitude:wrapped.lat,longitude:wrapped.lng});}
  map.on('click',function(event){place(event.latlng);});
  window.refreshMap=function(){setTimeout(function(){map.invalidateSize();},100);};
  window.dropPin=function(){place(map.getCenter());};
  window.focusPin=function(id){
    var previous=savedMarkers[focused];
    if(previous)previous.marker.setIcon(icon(false,previous.sticker,previous.color,false));
    focused=id;
    var chosen=savedMarkers[id];
    if(!chosen)return;
    chosen.marker.setIcon(icon(false,chosen.sticker,chosen.color,true));
    map.invalidateSize();
    map.flyTo([chosen.latitude,chosen.longitude],Math.max(map.getZoom(),13),{duration:0.5});
  };
  window.syncMap=function(data){
    if(data.palette){
      document.documentElement.style.setProperty('--map-bg',data.palette.bg);
      document.documentElement.style.setProperty('--pin',data.palette.primary);
      document.documentElement.style.setProperty('--draft',data.palette.warning);
    }
    // Center on a saved trip only once; later updates must preserve the user's zoom.
    if(initial){if(data.journals.length){map.setView([data.journals[0].latitude,data.journals[0].longitude],11);}initial=false;}
    saved.clearLayers();savedMarkers=Object.create(null);
    data.journals.forEach(function(journal){
      var marker=L.marker([journal.latitude,journal.longitude],{icon:icon(false,journal.pin_sticker,journal.pin_color,focused===journal.id),title:journal.title}).addTo(saved);
      savedMarkers[journal.id]={marker:marker,latitude:journal.latitude,longitude:journal.longitude,sticker:journal.pin_sticker,color:journal.pin_color};
      marker.on('click',function(){send({type:'open',id:journal.id});});
    });
    if(data.draft){
      var position=[data.draft.latitude,data.draft.longitude];
      if(draft){draft.setLatLng(position);draft.setIcon(icon(true,data.draftSticker,data.draftColor));}
      else{draft=L.marker(position,{draggable:true,icon:icon(true,data.draftSticker,data.draftColor),title:'Drag to your spot'}).addTo(map);draft.on('dragend',function(){place(draft.getLatLng());});}
    }else if(draft){map.removeLayer(draft);draft=null;}
  };
  send({type:'ready'});
})();
</script></body></html>`;
