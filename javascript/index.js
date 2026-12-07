
const ORIGEN = L.latLng(28.52365, -13.89290);

// Inicializar mapa
const map = L.map('mapa').setView([28.52365, -13.89290], 13);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    tileSize: 256,
    attribution: '&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors'
}).addTo(map);

// Marcador del origen
L.marker(ORIGEN)
    .addTo(map)
    .bindPopup('Parque Tecnológico');

// Variables de control
let currentPolyline = null;
let destinoMarker = null;

// Rutas
const datosRutas = {

    ruta1: {
        titulo: "#1 - Parque Tecnológico – Los Estancos – Tetir",
        descripcion: "Ruta a pie desde el Parque Tecnológico, pasando por Los Estancos y llegando hasta Tetir. Ideal para conocer el entorno rural de Fuerteventura.",
        destino: L.latLng(28.5410, -13.9450)
    },

    ruta2: {
        titulo: "#2 - Parque Tecnológico – Cabras",
        descripcion: "Ruta a pie desde el Parque Tecnológico hasta Cabras, siguiendo caminos peatonales y disfrutando del paisaje de Fuerteventura.",
        destino: L.latLng(28.484722, -13.922278)
    },

    ruta3: {
        titulo: "#3 - Parque Tecnológico – Casillas del Ángel",
        descripcion: "Ruta a pie desde el Parque Tecnológico hasta Casillas del Ángel, atravesando el paisaje rural majorero.",
        destino: L.latLng(28.491556, -13.970833)
    }
};

// Eliminar ruta anterior
function limpiarRutaAnterior() {

    if (currentPolyline) {
        map.removeLayer(currentPolyline);
        currentPolyline = null;
    }

    if (destinoMarker) {
        map.removeLayer(destinoMarker);
        destinoMarker = null;
    }
}

// Seleccionar ruta
async function seleccionarRuta(idRuta) {

    const ruta = datosRutas[idRuta];

    if (!ruta) return;

    document.getElementById('desc-titulo').innerText = ruta.titulo;
    document.getElementById('desc-texto').innerText = ruta.descripcion;

    limpiarRutaAnterior();

    // Marcador del destino
    destinoMarker = L.marker(ruta.destino)
        .addTo(map)
        .bindPopup(ruta.titulo)
        .openPopup();

    // Servicio OSRM con perfil de senderismo
    const url = `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${ORIGEN.lng},${ORIGEN.lat};${ruta.destino.lng},${ruta.destino.lat}?overview=full&geometries=geojson`;

    try {
        document.getElementById('desc-texto').innerText = ruta.descripcion + " Calculando ruta a pie...";

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error("Error en el servidor de rutas");
        }

        const data = await response.json();
        if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
            throw new Error("No se ha encontrado una ruta peatonal");
        }

        const rutaCalculada = data.routes[0];

        // Convertir coordenadas GeoJSON a Leaflet
        const coords = rutaCalculada.geometry.coordinates.map(
            c => [c[1], c[0]]
        );

        // Dibujar ruta
        currentPolyline = L.polyline(coords, {
            color: '#198754',
            weight: 5,
            opacity: 0.85
        }).addTo(map);

        // Centrar mapa en la ruta
        map.fitBounds(currentPolyline.getBounds(), {
            padding: [50, 50]
        });
    } catch (error) {

        console.error("Error al calcular la ruta:", error);
        document.getElementById('desc-texto').innerText =
            ruta.descripcion + " No se ha podido calcular el recorrido peatonal. Inténtalo de nuevo más tarde.";
    }
}

// Hacer accesible la función desde los onclick del HTML
window.seleccionarRuta = seleccionarRuta;
