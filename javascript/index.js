const $ = id => document.getElementById(id);
const num = n => n.toLocaleString('es-ES', {maximumFractionDigits: 1});

// Capas base
const capa = (url, attribution, maxZoom = 19) => L.tileLayer(url, {attribution, maxZoom});
const osm = capa('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap');
const callejero = location.protocol === 'file:'
    ? capa('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', '© Esri')
    : osm;
const topo = capa('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', '© OpenStreetMap, SRTM, © OpenTopoMap (CC-BY-SA)', 17);
const satelite = capa('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', '© Esri, Maxar, Earthstar Geographics');

const map = L.map('mapa', {layers: [callejero]}).setView(ORIGEN, 13);
const controlCapas = L.control.layers({Callejero: callejero, Topografico: topo, Satelite: satelite}).addTo(map);
const toggleCapas = controlCapas.getContainer()?.querySelector('.leaflet-control-layers-toggle');
if (toggleCapas) {
    toggleCapas.setAttribute('aria-label', 'Cambiar capa del mapa');
    toggleCapas.setAttribute('title', 'Cambiar capa del mapa');
}
L.marker(ORIGEN, {title: 'Salida: Parque Tecnológico'}).addTo(map).bindPopup('Salida: Parque Tecnológico');
const capaRuta = L.layerGroup().addTo(map);

let rutas = [];
let activa = null;
const cache = {};

// Calcula cada ruta una sola vez
async function obtenerGeoJSON(ruta) {
    cache[ruta.id] ??= await calcularRuta(ruta);
    return cache[ruta.id];
}

function pintarLista() {
    const dif = $('f-dif').value;
    const max = Number($('f-km').value);
    const visibles = rutas.filter(r => (!dif || r.dificultad === dif) && r.km <= max);
    $('lista').innerHTML = visibles.map(r => `
        <button type="button" class="card ruta-card shadow-2 p-3 flex-row align-items-center gap-3" data-id="${r.id}" aria-pressed="${r.id === activa}">
            <img src="https://images.pexels.com/photos/${r.foto}/pexels-photo-${r.foto}.jpeg?auto=compress&cs=tinysrgb&w=300" alt="" class="rounded-3">
            <span><strong class="d-block">${r.titulo}</strong>
            <span class="small"><i class="fas fa-mountain me-1" aria-hidden="true"></i>${r.dificultad}, ${num(r.km)} km, ${r.min} min</span></span>
        </button>`).join('');
    $('vacio').classList.toggle('d-none', visibles.length > 0);
}

function limpiar() {
    capaRuta.clearLayers();
    $('detalle').innerHTML = '';
}

async function seleccionarRuta(id) {
    const ruta = rutas.find(r => r.id === id);
    activa = id;
    document.querySelectorAll('.ruta-card').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
    limpiar();
    $('desc-titulo').textContent = ruta.titulo;
    $('desc-texto').textContent = 'Calculando ruta a pie…';

    try {
        const geo = await obtenerGeoJSON(ruta);
        if (activa !== id) return;
        const p = geo.properties;
        limpiar();
        const linea = L.geoJSON(geo, {style: {color: '#146c2e', weight: 5}}).addTo(capaRuta);
        ruta.puntos.forEach(x => L.marker(x.coord, {title: x.nombre}).bindPopup(`<strong>${x.nombre}</strong><br>${x.info}`).addTo(capaRuta));
        map.fitBounds(linea.getBounds(), {padding: [30, 30]});

        const desnivel = p.desnivel === null ? 'No disponible' : `${p.desnivel} m`;
        const tiempo = p.min < 60 ? `${p.min} min` : `${Math.floor(p.min / 60)} h ${p.min % 60} min`;
        linea.bindPopup(`<strong>${ruta.titulo}</strong><br>Distancia: ${num(p.km)} km<br>Desnivel: ${desnivel}<br>Dificultad: ${ruta.dificultad}`);

        const datos = [['route', 'Distancia', `${num(p.km)} km`], ['clock', 'Tiempo de ida', tiempo],
            ['mountain', 'Desnivel positivo', desnivel], ['person-hiking', 'Dificultad', ruta.dificultad]];
        const hitos = [{nombre: 'Parque Tecnológico', info: 'Punto de salida.'}, ...ruta.puntos];
        const total = p.tramos.reduce((suma, t) => suma + t.metros, 0);

        $('desc-texto').textContent = ruta.descripcion;
        $('detalle').innerHTML = `
            <dl class="row g-2 mb-4">${datos.map(([icono, nombre, valor]) => `
                <div class="col-6 col-md-3"><div class="dato">
                    <dt><i class="fas fa-${icono} me-2" aria-hidden="true"></i>${nombre}</dt><dd>${valor}</dd>
                </div></div>`).join('')}
            </dl>
            <div class="row g-4">
                <div class="col-md-6"><h4 class="h6 verde">Puntos de interés</h4>
                    <ol class="hitos">${hitos.map(x => `<li><strong>${x.nombre}</strong><br>${x.info}</li>`).join('')}</ol></div>
                <div class="col-md-6"><h4 class="h6 verde">Tramos</h4>
                    <ol class="list-group list-group-numbered">${p.tramos.map(t => `
                        <li class="list-group-item d-flex gap-2"><div class="flex-grow-1">
                            <div class="d-flex justify-content-between gap-2"><span>${t.nombre}</span><strong>${Math.round(t.metros)} m</strong></div>
                            <div class="barra" aria-hidden="true"><span style="width:${(t.metros / total) * 100}%"></span></div>
                        </div></li>`).join('')}
                    </ol></div>
            </div>
            <div class="d-flex flex-wrap gap-2 mt-4">
                <button type="button" class="btn btn-verde" data-formato="geojson"><i class="fas fa-download me-2" aria-hidden="true"></i>Descargar GeoJSON</button>
                <button type="button" class="btn btn-verde" data-formato="gpx"><i class="fas fa-download me-2" aria-hidden="true"></i>Descargar GPX</button>
            </div>`;
    } catch (error) {
        console.warn(error);
        if (activa === id) $('desc-texto').textContent = 'No se ha podido cargar la ruta. Revisa la conexión y vuelve a seleccionarla.';
    }
}

// Geolocalización en tiempo real
let vigilancia = null;
const yo = L.circleMarker(ORIGEN, {radius: 9, color: '#fff', fillColor: '#0b5ed7', fillOpacity: 1});

function estadoBoton(siguiendo) {
    $('btn-gps').setAttribute('aria-pressed', siguiendo);
    $('btn-gps').querySelector('span').textContent = siguiendo ? 'Dejar de seguirme' : 'Mostrar mi ubicación';
}

function pararGPS(mensaje = '') {
    if (vigilancia !== null) navigator.geolocation.clearWatch(vigilancia);
    vigilancia = null;
    yo.remove();
    $('gps').textContent = mensaje;
    estadoBoton(false);
}

$('btn-gps').addEventListener('click', () => {
    if (vigilancia !== null) return pararGPS();
    if (!navigator.geolocation) return pararGPS('Este navegador no permite geolocalización.');
    let primera = true;
    let anterior = '';
    estadoBoton(true);
    $('gps').textContent = 'Buscando tu posición…';
    vigilancia = navigator.geolocation.watchPosition(({coords}) => {
        const aqui = [coords.latitude, coords.longitude];
        yo.setLatLng(aqui).addTo(map);
        const texto = `Estás a ${num(map.distance(aqui, ORIGEN) / 1000)} km en línea recta del punto de inicio.`;
        if (texto !== anterior) $('gps').textContent = anterior = texto;
        if (primera) map.fitBounds([aqui, ORIGEN], {padding: [40, 40], maxZoom: 16});
        primera = false;
    }, e => {
        if (e.code === e.PERMISSION_DENIED) pararGPS('Permiso denegado. Actívalo en los ajustes del navegador.');
        else $('gps').textContent = anterior = 'No se encuentra tu posición. Seguimos intentándolo.';
    }, {enableHighAccuracy: true, timeout: 15000});
});

$('lista').addEventListener('click', e => {
    const boton = e.target.closest('.ruta-card');
    if (boton) seleccionarRuta(boton.dataset.id);
});
$('f-dif').addEventListener('change', pintarLista);
$('f-km').addEventListener('change', pintarLista);

// Esc quita la ruta seleccionada
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !activa) return;
    activa = null;
    limpiar();
    map.closePopup().setView(ORIGEN, 13);
    $('desc-titulo').textContent = 'Descripción de la ruta';
    $('desc-texto').textContent = 'Selecciona una ruta para ver su trazado, hitos y tramos.';
    document.querySelectorAll('.ruta-card').forEach(b => b.setAttribute('aria-pressed', 'false'));
});

const conexion = () => $('aviso').classList.toggle('d-none', navigator.onLine);
addEventListener('online', conexion);
addEventListener('offline', conexion);
conexion();

if (location.protocol !== 'file:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);

async function iniciar() {
    rutas = RUTAS;
    pintarLista();
    // Sustituye los datos estimados por los del trazado real
    try {
        for (const r of rutas) {
            const {properties} = await obtenerGeoJSON(r);
            Object.assign(r, {km: properties.km, min: properties.min});
        }
        pintarLista();
    } catch (error) {
        console.warn(error);
    }
}

iniciar();

// Descarga del trazado con sus puntos de interés
function crearGeoJSON(ruta, geo) {
    const pois = ruta.puntos.map(x => ({
        type: 'Feature',
        geometry: {type: 'Point', coordinates: [x.coord[1], x.coord[0]]},
        properties: {nombre: x.nombre, info: x.info}
    }));
    const trazado = {...geo, properties: {...geo.properties, nombre: ruta.titulo, dificultad: ruta.dificultad}};
    return JSON.stringify({type: 'FeatureCollection', features: [trazado, ...pois]});
}

function crearGPX(ruta, geo) {
    const p = geo.properties;
    const resumen = `Distancia ${num(p.km)} km. Desnivel ${p.desnivel ?? 'no disponible'} m. Dificultad ${ruta.dificultad}.`;
    const pois = ruta.puntos.map(x => `<wpt lat="${x.coord[0]}" lon="${x.coord[1]}"><name>${x.nombre}</name><desc>${x.info}</desc></wpt>`).join('');
    const puntos = geo.geometry.coordinates.map(([lon, lat]) => `<trkpt lat="${lat}" lon="${lon}"/>`).join('');
    return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Rutas Fuerteventura" xmlns="http://www.topografix.com/GPX/1/1">${pois}<trk><name>${ruta.titulo}</name><desc>${resumen}</desc><trkseg>${puntos}</trkseg></trk></gpx>`;
}

$('detalle').addEventListener('click', e => {
    const formato = e.target.closest('[data-formato]')?.dataset.formato;
    if (!formato) return;
    const ruta = rutas.find(r => r.id === activa);
    const crear = formato === 'gpx' ? crearGPX : crearGeoJSON;
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([crear(ruta, cache[ruta.id])]));
    enlace.download = `${ruta.id}.${formato}`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
});