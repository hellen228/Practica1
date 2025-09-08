// Variables globales (sin cambios)
let currentRouteMarkers = [];
let directRouteLines = [[], [], []];
let transferRouteLines = [[], [], []];
let currentInfoWindow = null;
let directRouteMarkers = [[], [], []];
let transferRouteMarkers = [[], [], []];
let directRouteControl = [null, null, null];
let transferRouteControl = [null, null, null];
let directNearestMarkers = [[], [], []];
let transferNearestMarkers = [[], [], []];

// Definición de iconos (sin cambios)
const inicioIcon = L.icon({
    iconUrl: 'inicio.png',
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38]
});

const finalIcon = L.icon({
    iconUrl: 'final.png',
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38]
});

const nearestIcon = L.icon({
    iconUrl: 'nearest.png',
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30]
});

const busIcon = L.icon({
    iconUrl: 'bus.png',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
});

// Funciones de cálculo y utilidad (sin cambios)
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function drawColoredRoute(route, color) {
    const polyline = L.polyline(route.coordinates, {
        color: color,
        weight: 5,
        opacity: 0.7
    }).addTo(map);
    return polyline;
}

function markNearestStop(stop, popupText) {
    if (!stop || !stop.stopName) {
        console.error('No se encontró paradero cercano para:', popupText);
        return null;
    }
    const marker = L.marker([stop.lat, stop.lon], {icon: nearestIcon}).addTo(map);
    marker.bindPopup(`<b>${popupText}</b><br>${stop.stopName}`);
    return marker;
}

function getWaypointsForRoute(route, startStop, endStop) {
    const routeStops = busStops[route];
    const startIndex = routeStops.findIndex(stop => stop[2] === startStop[2]);
    const endIndex = routeStops.findIndex(stop => stop[2] === endStop[2]);
   
    if (startIndex !== -1 && endIndex !== -1) {
        return routeStops.slice(Math.min(startIndex, endIndex), Math.max(startIndex, endIndex) + 1);
    } else {
        console.error('No se encontraron las paradas en la ruta');
        return [];
    }
}

// Funciones de búsqueda de rutas (sin cambios)
function findNearestStops(lat, lon, count) {
    let stops = [];
    for (const routeKey in busStops) {
        busStops[routeKey].forEach(stop => {
            if (stop[2]) {
                const distance = calculateDistance(lat, lon, stop[0], stop[1]);
                stops.push({route: routeKey, stop: stop, distance: distance});
            }
        });
    }
    stops.sort((a, b) => a.distance - b.distance);
    return stops.slice(0, count);
}

function showCustomAlert(message) {
    const alertDiv = document.getElementById('customAlert');
    alertDiv.textContent = message;
    alertDiv.style.display = 'block';
    setTimeout(() => {
        alertDiv.style.display = 'none';
    }, 3000); // Oculta la alerta después de 3 segundos
}

function findBestRoutes(startLat, startLon, endLat, endLon) {
    const MAX_WALKING_DISTANCE = 1;
    let allRoutes = [];
    let bestRouteByBus = {};

    for (const routeKey in busStops) {
        const routeStops = busStops[routeKey];
       
        for (let i = 0; i < routeStops.length; i++) {
            const startStop = routeStops[i];
            if (!startStop[2]) continue;

            const distanceToStart = calculateDistance(startLat, startLon, startStop[0], startStop[1]);
            if (distanceToStart > MAX_WALKING_DISTANCE) continue;

            for (let j = i + 1; j < routeStops.length; j++) {
                const endStop = routeStops[j];
                if (!endStop[2]) continue;

                const distanceToEnd = calculateDistance(endLat, endLon, endStop[0], endStop[1]);
                if (distanceToEnd > MAX_WALKING_DISTANCE) continue;

                const totalDistance = distanceToStart + distanceToEnd;
               
                const route = {
                    route: routeKey,
                    startStop: startStop,
                    endStop: endStop,
                    walkingDistance: totalDistance
                };

                if (!bestRouteByBus[routeKey] || totalDistance < bestRouteByBus[routeKey].walkingDistance) {
                    bestRouteByBus[routeKey] = route;
                }
            }
        }
    }

    allRoutes = Object.values(bestRouteByBus).sort((a, b) => a.walkingDistance - b.walkingDistance);
    return allRoutes.slice(0, 3);
}

function findBestRoutesWithTransfer(startLat, startLon, endLat, endLon) {
    const MAX_WALKING_DISTANCE = 1.5;
    const nearestStopsToStart = findNearestStops(startLat, startLon, 5);
    const nearestStopsToEnd = findNearestStops(endLat, endLon, 5);

    let bestRouteByPair = {};

    nearestStopsToStart.forEach(startStop => {
        if (startStop.distance > MAX_WALKING_DISTANCE) return;

        nearestStopsToEnd.forEach(endStop => {
            if (endStop.distance > MAX_WALKING_DISTANCE) return;

            if (startStop.route !== endStop.route) {
                const transferPoint = findBestTransferPoint(startStop, endStop);
                if (transferPoint) {
                    const totalDistance = startStop.distance + endStop.distance + transferPoint.walkingDistance;
                    const routePair = `${startStop.route}-${endStop.route}`;
                    
                    const route = {
                        route1: startStop.route,
                        route2: endStop.route,
                        startStop: startStop.stop,
                        endStop: endStop.stop,
                        transferPoint: transferPoint,
                        totalDistance: totalDistance
                    };

                    if (!bestRouteByPair[routePair] || totalDistance < bestRouteByPair[routePair].totalDistance) {
                        bestRouteByPair[routePair] = route;
                    }
                }
            }
        });
    });

    let allRoutes = Object.values(bestRouteByPair).sort((a, b) => a.totalDistance - b.totalDistance);
    return allRoutes.slice(0, 3);
}

function findBestTransferPoint(startStop, endStop) {
    const MAX_TRANSFER_DISTANCE = 1;
    const TRANSFER_WEIGHT = 2;
    const MIN_SEGMENT_DISTANCE = 0.3;
    let bestTransfer = null;
    let lowestScore = Infinity;

    const route1Stops = busStops[startStop.route];
    const route2Stops = busStops[endStop.route];

    const startIndex = route1Stops.findIndex(stop => stop[2] === startStop.stop[2]);
    const endIndex = route2Stops.findIndex(stop => stop[2] === endStop.stop[2]);

    for (let i = 0; i < route1Stops.length; i++) {
        const stop1 = route1Stops[i];
        if (!stop1[2]) continue;
        if (i < startIndex) continue;

        const distanceFromStart = calculateDistance(startStop.stop[0], startStop.stop[1], stop1[0], stop1[1]);
        if (distanceFromStart < MIN_SEGMENT_DISTANCE) continue;

        for (let j = 0; j < route2Stops.length; j++) {
            const stop2 = route2Stops[j];
            if (!stop2[2]) continue;
            if (j > endIndex) continue;

            const distanceToEnd = calculateDistance(stop2[0], stop2[1], endStop.stop[0], endStop.stop[1]);
            if (distanceToEnd < MIN_SEGMENT_DISTANCE) continue;

            const transferDistance = calculateDistance(stop1[0], stop1[1], stop2[0], stop2[1]);
            
            if (transferDistance <= MAX_TRANSFER_DISTANCE) {
                const score = distanceFromStart + distanceToEnd + (transferDistance * TRANSFER_WEIGHT);

                if (score < lowestScore) {
                    lowestScore = score;
                    bestTransfer = {
                        from: stop1,
                        to: stop2,
                        walkingDistance: transferDistance,
                        totalScore: score,
                        distanceFromStart: distanceFromStart,
                        distanceToEnd: distanceToEnd
                    };
                }
            }
        }
    }

    return bestTransfer;
}

// Funciones para dibujar rutas (sin cambios significativos)
function getOSRMRoute(waypoints) {
    const coordinates = waypoints.map(wp => `${wp[1]},${wp[0]}`).join(';');
    return fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`)
        .then(response => response.json())
        .then(data => {
            if (data.code !== 'Ok') {
                throw new Error('No se pudo obtener la ruta de OSRM');
            }
            return data.routes[0].geometry.coordinates.map(coord => [coord[1], coord[0]]);
        });
}

async function drawDirectRoute(route, inicioCoords, destinoCoords, index) {
    clearDirectRouteElements(index);
    directNearestMarkers[index] = [];
    const waypoints = [
        [inicioCoords.lat, inicioCoords.lon],
        [route.startStop[0], route.startStop[1]],
        ...getWaypointsForRoute(route.route, route.startStop, route.endStop),
        [route.endStop[0], route.endStop[1]],
        [destinoCoords.lat, destinoCoords.lon]
    ];

    try {
        const walkToStartRoute = await getOSRMRoute([waypoints[0], waypoints[1]]);
        const walkToStart = L.polyline(walkToStartRoute, {color: 'gray', dashArray: '5, 5'}).addTo(map);
        directRouteLines[index].push(walkToStart);

        const busRoute = await getOSRMRoute(waypoints.slice(1, -1));
        const busLine = L.polyline(busRoute, {color: 'blue'}).addTo(map);
        directRouteLines[index].push(busLine);

        const walkToEndRoute = await getOSRMRoute([waypoints[waypoints.length - 2], waypoints[waypoints.length - 1]]);
        const walkToEnd = L.polyline(walkToEndRoute, {color: 'gray', dashArray: '5, 5'}).addTo(map);
        directRouteLines[index].push(walkToEnd);

        directNearestMarkers[index].push(markNearestStop({lat: route.startStop[0], lon: route.startStop[1], stopName: route.startStop[2]}, 'Paradero de inicio'));
        directNearestMarkers[index].push(markNearestStop({lat: route.endStop[0], lon: route.endStop[1], stopName: route.endStop[2]}, 'Paradero de fin'));

        waypoints.forEach((stop, stopIndex) => {
            if (stopIndex > 1 && stopIndex < waypoints.length - 2) {
                const marker = L.marker([stop[0], stop[1]], {icon: busIcon});
                marker.bindPopup(`Paradero: ${stop[2]}`);
                directRouteMarkers[index].push(marker);
                marker.addTo(map);
            }
        });
    } catch (error) {
        console.error('Error al dibujar la ruta directa:', error);
        alert('No se pudo dibujar la ruta directa. Por favor, intente de nuevo.');
    }
}

async function drawTransferRoute(route, inicioCoords, destinoCoords, index) {
    clearTransferRouteElements(index);
    transferNearestMarkers[index] = [];
    const waypoints1 = [
        [inicioCoords.lat, inicioCoords.lon],
        [route.startStop[0], route.startStop[1]],
        ...getWaypointsForRoute(route.route1, route.startStop, route.transferPoint.from),
        [route.transferPoint.from[0], route.transferPoint.from[1]]
    ];

    const waypoints2 = [
        [route.transferPoint.to[0], route.transferPoint.to[1]],
        ...getWaypointsForRoute(route.route2, route.transferPoint.to, route.endStop),
        [route.endStop[0], route.endStop[1]],
        [destinoCoords.lat, destinoCoords.lon]
    ];

    try {
        const walkToStartRoute = await getOSRMRoute([waypoints1[0], waypoints1[1]]);
        const walkToStart = L.polyline(walkToStartRoute, {color: 'gray', dashArray: '7, 7', weight: 3}).addTo(map);
        transferRouteLines[index].push(walkToStart);

        const busRoute1 = await getOSRMRoute(waypoints1.slice(1));
        const busLine1 = L.polyline(busRoute1, {color: 'orange', weight: 5}).addTo(map);
        transferRouteLines[index].push(busLine1);

        const transferWalkRoute = await getOSRMRoute([waypoints1[waypoints1.length - 1], waypoints2[0]]);
        const transferWalk = L.polyline(transferWalkRoute, {color: 'red', dashArray: '5, 5', weight: 3}).addTo(map);
        transferRouteLines[index].push(transferWalk);

        const busRoute2 = await getOSRMRoute(waypoints2.slice(0, -1));
        const busLine2 = L.polyline(busRoute2, {color: 'green', weight: 5}).addTo(map);
        transferRouteLines[index].push(busLine2);

        const walkToEndRoute = await getOSRMRoute([waypoints2[waypoints2.length - 2], waypoints2[waypoints2.length - 1]]);
        const walkToEnd = L.polyline(walkToEndRoute, {color: 'gray', dashArray: '5, 5', weight: 3}).addTo(map);
        transferRouteLines[index].push(walkToEnd);

        transferNearestMarkers[index].push(markNearestStop({lat: route.startStop[0], lon: route.startStop[1], stopName: route.startStop[2]}, 'Paradero de inicio'));
        transferNearestMarkers[index].push(markNearestStop({lat: route.transferPoint.from[0], lon: route.transferPoint.from[1], stopName: route.transferPoint.from[2]}, 'Transferencia - Bajar'));
        transferNearestMarkers[index].push(markNearestStop({lat: route.transferPoint.to[0], lon: route.transferPoint.to[1], stopName: route.transferPoint.to[2]}, 'Transferencia - Subir'));
        transferNearestMarkers[index].push(markNearestStop({lat: route.endStop[0], lon: route.endStop[1], stopName: route.endStop[2]}, 'Paradero de fin'));

        addRouteMarkers(waypoints1, 'orange', index);
        addRouteMarkers(waypoints2, 'green', index);
    } catch (error) {
        console.error('Error al dibujar la ruta con transferencia:', error);
        alert('No se pudo dibujar la ruta con transferencia. Por favor, intente de nuevo.');
    }
}

function clearAllRoutes() {
    for (let i = 0; i < 3; i++) {
        clearDirectRouteElements(i);
        clearTransferRouteElements(i);
    }
    if (window.inicioMarker) {
        map.removeLayer(window.inicioMarker);
        window.inicioMarker = null;
    }
    if (window.destinationMarker) {
        map.removeLayer(window.destinationMarker);
        window.destinationMarker = null;
    }
    directNearestMarkers.forEach(markerSet => {
        markerSet.forEach(marker => {
            if (marker) map.removeLayer(marker);
        });
    });
    transferNearestMarkers.forEach(markerSet => {
        markerSet.forEach(marker => {
            if (marker) map.removeLayer(marker);
        });
    });
    directNearestMarkers = [[], [], []];
    transferNearestMarkers = [[], [], []];
    document.getElementById('rutaInfo').innerHTML = '';
    document.getElementById('rutaInfo').style.display = 'flex';
}

function clearDirectRouteElements(index) {
    if (directRouteControl[index]) {
        map.removeControl(directRouteControl[index]);
        directRouteControl[index] = null;
    }
    if (directRouteMarkers[index]) {
        directRouteMarkers[index].forEach(marker => map.removeLayer(marker));
        directRouteMarkers[index] = [];
    }
    if (directRouteLines[index]) {
        directRouteLines[index].forEach(line => map.removeLayer(line));
        directRouteLines[index] = [];
    }
}

function clearTransferRouteElements(index) {
    if (transferRouteControl[index]) {
        if (Array.isArray(transferRouteControl[index])) {
            transferRouteControl[index].forEach(control => map.removeControl(control));
        } else if (transferRouteControl[index]) {
            map.removeControl(transferRouteControl[index]);
        }
        transferRouteControl[index] = null;
    }
    if (transferRouteMarkers[index]) {
        transferRouteMarkers[index].forEach(marker => map.removeLayer(marker));
        transferRouteMarkers[index] = [];
    }
    if (transferRouteLines[index]) {
        transferRouteLines[index].forEach(line => map.removeLayer(line));
        transferRouteLines[index] = [];
    }
}

function addRouteMarkers(waypoints, color, index) {
    waypoints.forEach((stop, stopIndex) => {
        if (stopIndex > 0 && stopIndex < waypoints.length - 1) {
            const marker = L.marker([stop[0], stop[1]], {icon: busIcon});
            marker.bindPopup(`Paradero: ${stop[2]}`);
            transferRouteMarkers[index].push(marker);
            marker.addTo(map);
        }
    });
}

function displayDirectRouteInfo(route, inicioCoords, destinoCoords) {
    const walkingDistanceToStart = calculateDistance(inicioCoords.lat, inicioCoords.lon, route.startStop[0], route.startStop[1]);
    const walkingDistanceFromEnd = calculateDistance(destinoCoords.lat, destinoCoords.lon, route.endStop[0], route.endStop[1]);
   
    let infoText = `1. Camina ${walkingDistanceToStart.toFixed(2)} km hasta el paradero "${route.startStop[2]}"<br>`;
    infoText += `2. Toma el bus de la ruta ${route.route} desde "${route.startStop[2]}" hasta "${route.endStop[2]}"<br>`;
    infoText += `3. Camina ${walkingDistanceFromEnd.toFixed(2)} km desde el paradero "${route.endStop[2]}" hasta tu destino`;
   
    return infoText;
}

function displayTransferRouteInfo(route, inicioCoords, destinoCoords) {
    const walkingDistanceToStart = calculateDistance(inicioCoords.lat, inicioCoords.lon, route.startStop[0], route.startStop[1]);
    const walkingDistanceFromEnd = calculateDistance(destinoCoords.lat, destinoCoords.lon, route.endStop[0], route.endStop[1]);
   
    let infoText = `1. Camina ${walkingDistanceToStart.toFixed(2)} km hasta el paradero "${route.startStop[2]}"<br>`;
    infoText += `2. Toma el bus de la ruta ${route.route1} desde "${route.startStop[2]}" hasta "${route.transferPoint.from[2]}"<br>`;
    infoText += `3. Camina ${route.transferPoint.walkingDistance.toFixed(2)} km hasta el paradero "${route.transferPoint.to[2]}"<br>`;
    infoText += `4. Toma el bus de la ruta ${route.route2} desde "${route.transferPoint.to[2]}" hasta "${route.endStop[2]}"<br>`;
    infoText += `5. Camina ${walkingDistanceFromEnd.toFixed(2)} km desde el paradero "${route.endStop[2]}" hasta tu destino`;
    
    if(walkingDistanceToStart>1 || walkingDistanceFromEnd>1){
        showCustomAlert("Caminata mayor a 1km");
    }
    return infoText;
}

function buscarRuta() {
    clearAllRoutes();
    const inicio = document.getElementById('inicio').value;
    const destino = document.getElementById('destino').value;

    if (!inicio || !destino) {
        alert("Por favor, ingresa tanto la ubicación de inicio como el destino.");
        return;
    }

    Promise.all([
        geocodeAddress(inicio),
        geocodeAddress(destino)
    ]).then(([inicioCoords, destinoCoords]) => {
        window.inicioMarker = L.marker([inicioCoords.lat, inicioCoords.lon], {icon: inicioIcon}).addTo(map)
            .bindPopup('Inicio: ' + inicio).openPopup();

        window.destinationMarker = L.marker([destinoCoords.lat, destinoCoords.lon], {icon: finalIcon}).addTo(map)
            .bindPopup('Destino: ' + destino).openPopup();

        const directRoutes = findBestRoutes(inicioCoords.lat, inicioCoords.lon, destinoCoords.lat, destinoCoords.lon);
        const transferRoutes = findBestRoutesWithTransfer(inicioCoords.lat, inicioCoords.lon, destinoCoords.lat, destinoCoords.lon);

        let infoHtml = "";

        if (directRoutes.length > 0) {
            infoHtml += "<h3>Rutas Directas</h3>";
            directRoutes.forEach((route, index) => {
                drawDirectRoute(route, inicioCoords, destinoCoords, index);
                infoHtml += `<div>
                    <input type="checkbox" id="directRouteCheck${index}" checked onchange="toggleRoute('direct', ${index})">
                    <label for="directRouteCheck${index}">Ruta Directa ${index + 1}</label>
                    <div id="directRouteInfo${index}">${displayDirectRouteInfo(route, inicioCoords, destinoCoords)}</div>
                </div>`;
            });
        }

        if (transferRoutes.length > 0) {
            infoHtml += "<h3>Rutas con Transferencia</h3>";
            transferRoutes.forEach((route, index) => {
                drawTransferRoute(route, inicioCoords, destinoCoords, index);
                infoHtml += `<div>
                    <input type="checkbox" id="transferRouteCheck${index}" checked onchange="toggleRoute('transfer', ${index})">
                    <label for="transferRouteCheck${index}">Ruta con Transferencia ${index + 1}</label>
                    <div id="transferRouteInfo${index}">${displayTransferRouteInfo(route, inicioCoords, destinoCoords)}</div>
                </div>`;
            });
        }

        if (directRoutes.length === 0 && transferRoutes.length === 0) {
            infoHtml = 'No se encontraron rutas disponibles.';
        }

        document.getElementById('rutaInfo').innerHTML = infoHtml;
        document.getElementById('rutaInfo').style.display = 'block';

        // Ajustar la vista del mapa para mostrar todos los marcadores
        const group = new L.featureGroup([window.inicioMarker, window.destinationMarker, ...currentRouteMarkers]);
        map.fitBounds(group.getBounds().pad(0.1));

    }).catch(error => {
        console.error('Error al buscar la ruta:', error);
        alert('Error: ' + error.message + '. Por favor, intenta de nuevo.');
    });
}

function toggleRoute(routeType, index) {
    const checkbox = document.getElementById(`${routeType}RouteCheck${index}`);
    const routeInfo = document.getElementById(`${routeType}RouteInfo${index}`);
    const routeLines = routeType === 'direct' ? directRouteLines[index] : transferRouteLines[index];
    const routeMarkers = routeType === 'direct' ? directRouteMarkers[index] : transferRouteMarkers[index];
    const nearestMarkers = routeType === 'direct' ? directNearestMarkers[index] : transferNearestMarkers[index];
   
    if (checkbox.checked) {
        routeInfo.style.display = 'block';
        routeLines.forEach(line => map.addLayer(line));
        routeMarkers.forEach(marker => map.addLayer(marker));
        nearestMarkers.forEach(marker => {
            if (marker) map.addLayer(marker);
        });
    } else {
        routeInfo.style.display = 'none';
        routeLines.forEach(line => map.removeLayer(line));
        routeMarkers.forEach(marker => map.removeLayer(marker));
        nearestMarkers.forEach(marker => {
            if (marker) map.removeLayer(marker);
        });
    }
}

function geocodeAddress(address) {
    return new Promise((resolve, reject) => {
        const searchQuery = encodeURIComponent(address + ", Arequipa, Perú");
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${searchQuery}&limit=1`)
            .then(response => response.json())
            .then(data => {
                if (data.length > 0) {
                    resolve({
                        lat: parseFloat(data[0].lat),
                        lon: parseFloat(data[0].lon)
                    });
                } else {
                    reject(new Error('No se encontró la dirección'));
                }
            })
            .catch(error => reject(error));
    });
}

// Evento para el botón de búsqueda
document.querySelector('#buscar button').addEventListener('click', buscarRuta);

// Evento para el mapa (opcional, para depuración)
map.on('click', function(e) {
    console.log('Mapa clickeado en:', e.latlng);
});

function toggleTabla() {
    var tabla = document.getElementById("tablaRuta");
    tabla.style.display = (tabla.style.display === "block") ? "none" : "block";
}
