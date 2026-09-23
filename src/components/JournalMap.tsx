import type { Palette } from '@/src/lib/theme';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Journal } from '@/src/types/models';
import { useTheme } from '@/src/components/ThemeProvider';
import { Button, useUI } from './ui';

type Coordinate = { latitude: number; longitude: number };
type Props = { journals: Journal[]; draft: Coordinate | null; onPlace: (coordinate: Coordinate) => void; onOpen: (id: string) => void };

const makeHtml = (colors: Palette) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<style>html,body,#map{height:100%;margin:0;background:${colors.bg}} .pin{width:25px;height:25px;background:${colors.primary};border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px #0004}.draft{background:${colors.warning}}.leaflet-control-attribution{font-size:10px}</style>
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

export default function JournalMap({ journals, draft, onPlace, onOpen }: Props) {
  const { colors } = useTheme();
  const ui = useUI();
  const styles = createStyles(colors);

  const source = useMemo(() => ({ html: makeHtml(colors), baseUrl: 'https://campmate.local/' }), [colors]);
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const payload = JSON.stringify({ journals: journals.map(({ id, title, latitude, longitude }) => ({ id, title, latitude, longitude })), draft }).replace(/</g, '\\u003c');
    web.current?.injectJavaScript('window.syncMap(' + payload + ');true;');
  }, [journals, draft, ready]);
  return <View style={{ gap: 8 }}>
    <View style={styles.container}>
      <WebView ref={web} key={attempt} source={source} originWhitelist={['*']} javaScriptEnabled scrollEnabled={false} nestedScrollEnabled onLoadStart={() => setReady(false)}
        userAgent="CampMate/1.0 (camping journal; ReactNativeWebView)"
        onShouldStartLoadWithRequest={request => {
          if (request.url === 'about:blank' || request.url.startsWith('https://campmate.local/')) return true;
          if (request.url === 'https://www.openstreetmap.org/copyright') void Linking.openURL(request.url);
          return false;
        }}
        onError={() => setError('The map could not load. Check your connection and retry.')}
        onMessage={event => {
          try {
            const message = JSON.parse(event.nativeEvent.data);
            if (message.type === 'ready') { setReady(true); setError(''); }
            if (message.type === 'error') setError('The map could not load. Check your connection and retry.');
            if (message.type === 'tiles-error') setError('Map tiles are unavailable. Check your connection and retry.');
            if (message.type === 'tiles-ok') setError('');
            if (message.type === 'place' && Number.isFinite(message.latitude) && Math.abs(message.latitude) <= 90 && Number.isFinite(message.longitude) && Math.abs(message.longitude) <= 180) onPlace({ latitude: message.latitude, longitude: message.longitude });
            if (message.type === 'open' && journals.some(journal => journal.id === message.id)) onOpen(message.id);
          } catch { /* Ignore malformed map messages. */ }
        }} />
    </View>
    {error ? <View style={{ gap: 8 }}><Text style={ui.muted}>{error}</Text><Button title="Retry map" variant="secondary" onPress={() => { setReady(false); setError(''); setAttempt(value => value + 1); }}/></View> : null}
    <Button title="Drop a pin here" icon="location-outline" disabled={!ready} onPress={() => web.current?.injectJavaScript('window.dropPin();true;')}/>
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  container: { height: 260, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
});
