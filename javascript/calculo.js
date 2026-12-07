const ORIGEN = [28.52365, -13.89290];

async function pedirJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Error ${r.status} en ${url}`);
    return r.json();
}

// Calcula una ruta a pie: Feature GeoJSON con distancia, desnivel y tramos
async function calcularRuta(ruta) {
    const paradas = [ORIGEN, ...ruta.puntos.map(p => p.coord)].map(([lat, lon]) => `${lon},${lat}`).join(';');
    const datos = await pedirJSON(`https://routing.openstreetmap.de/routed-foot/route/v1/driving/${paradas}?overview=full&geometries=geojson&steps=true`);
    const r = datos.routes[0];

    // Une los pasos consecutivos del mismo camino
    const tramos = [];
    for (const paso of r.legs.flatMap(l => l.steps)) {
        const nombre = paso.name || 'Camino sin nombre';
        const ultimo = tramos.at(-1);
        if (ultimo?.nombre === nombre) ultimo.metros += paso.distance;
        else if (paso.distance > 0) tramos.push({nombre, metros: paso.distance});
    }

    // Desnivel positivo a partir de un máximo de 100 muestras
    let desnivel = null;
    try {
        const c = r.geometry.coordinates;
        const salto = Math.ceil(c.length / 100);
        const m = c.filter((_, i) => i % salto === 0);
        const {elevation} = await pedirJSON(`https://api.open-meteo.com/v1/elevation?latitude=${m.map(p => p[1])}&longitude=${m.map(p => p[0])}`);
        let base = elevation[0];
        let suma = 0;
        for (const h of elevation) {
            if (Math.abs(h - base) < 3) continue; // ignora el ruido
            if (h > base) suma += h - base;
            base = h;
        }
        desnivel = Math.round(suma);
    } catch (e) {
        console.warn('Desnivel no disponible', e);
    }

    return {
        type: 'Feature',
        geometry: r.geometry,
        properties: {km: r.distance / 1000, min: Math.round(r.duration / 60), desnivel, tramos}
    };
}
