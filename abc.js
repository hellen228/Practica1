// Variables globales
let currentRouteMarkers1 = [];
let directRouteLines1 = [[], [], []];
let currentInfoWindow1 = null;
let directRouteMarkers1 = [[], [], []];
let directRouteControl1 = [null, null, null];
let directNearestMarkers1 = [[], [], []];
let transferRouteLines1 = [[], [], []];
let transferRouteMarkers1 = [[], [], []];
let transferRouteControl1 = [null, null, null];
let transferNearestMarkers1 = [[], [], []];

// Definición de iconos
const inicioIcon1 = L.icon({
    iconUrl: 'inicio.png',
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38]
});

const intermedioIcon1 = L.icon({
    iconUrl: 'intermedio.png',
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38]
});

const finalIcon1 = L.icon({
    iconUrl: 'final.png',
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38]
});

const nearestIcon1 = L.icon({
    iconUrl: 'nearest.png',
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30]
});

const busIcon1 = L.icon({
    iconUrl: 'bus.png',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
});

// Funciones de cálculo y utilidad
function calculateDistance1(lat1, lon1, lat2, lon2) {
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

function drawColoredRoute1(route, color) {
    const polyline = L.polyline(route.coordinates, {
        color: color,
        weight: 5,
        opacity: 0.7
    }).addTo(map);
    return polyline;
}

function showCustomAlert(message) {
    const alertDiv = document.getElementById('customAlert');
    alertDiv.textContent = message;
    alertDiv.style.display = 'block';
    setTimeout(() => {
        alertDiv.style.display = 'none';
    }, 3000); // Oculta la alerta después de 3 segundos
}


function markNearestStop1(stop, popupText) {
    if (!stop || !stop.stopName) {
        console.error('No se encontró paradero cercano para:', popupText);
        return null;
    }
    const marker = L.marker([stop.lat, stop.lon], {icon: nearestIcon1}).addTo(map);
    marker.bindPopup(`<b>${popupText}</b><br>${stop.stopName}`);
    return marker;
}

function getWaypointsForRoute1(route, startStop, endStop) {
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

// Función principal de búsqueda de rutas
function findBestRoutes1(startLat, startLon, intermediateLat, intermediateLon, endLat, endLon) {
    const MAX_WALKING_DISTANCE = 0.5;
    const MIN_SEGMENT_DISTANCE = 0.3; // Añadimos esta constante
    let allRoutes = [];
    let bestRouteByBus = {};

    for (const routeKey in busStops) {
        const routeStops = busStops[routeKey];
        
        for (let i = 0; i < routeStops.length; i++) {
            const startStop = routeStops[i];
            if (!startStop[2]) continue;

            const distanceToStart = calculateDistance1(startLat, startLon, startStop[0], startStop[1]);
            if (distanceToStart > MAX_WALKING_DISTANCE) continue;

            for (let j = i + 1; j < routeStops.length; j++) {
                const intermediateStop = routeStops[j];
                if (!intermediateStop[2]) continue;

                const distanceToIntermediate = calculateDistance1(intermediateLat, intermediateLon, intermediateStop[0], intermediateStop[1]);
                if (distanceToIntermediate > MAX_WALKING_DISTANCE) continue;

                // Comprobamos la distancia mínima del segmento
                const segmentDistance1 = calculateDistance1(startStop[0], startStop[1], intermediateStop[0], intermediateStop[1]);
                if (segmentDistance1 < MIN_SEGMENT_DISTANCE) continue;

                for (let k = j + 1; k < routeStops.length; k++) {
                    const endStop = routeStops[k];
                    if (!endStop[2]) continue;

                    const distanceToEnd = calculateDistance1(endLat, endLon, endStop[0], endStop[1]);
                    if (distanceToEnd > MAX_WALKING_DISTANCE) continue;

                    // Comprobamos la distancia mínima del segundo segmento
                    const segmentDistance2 = calculateDistance1(intermediateStop[0], intermediateStop[1], endStop[0], endStop[1]);
                    if (segmentDistance2 < MIN_SEGMENT_DISTANCE) continue;

                    const totalDistance = distanceToStart + distanceToIntermediate + distanceToEnd;
                    
                    const route = {
                        route: routeKey,
                        startStop: startStop,
                        intermediateStop: intermediateStop,
                        endStop: endStop,
                        walkingDistance: totalDistance
                    };

                    if (!bestRouteByBus[routeKey] || totalDistance < bestRouteByBus[routeKey].walkingDistance) {
                        bestRouteByBus[routeKey] = route;
                    }
                }
            }
        }
    }

    allRoutes = Object.values(bestRouteByBus).sort((a, b) => a.walkingDistance - b.walkingDistance);
    return allRoutes.slice(0, 3);
}

// Función para dibujar rutas
async function drawDirectRoute1(route, inicioCoords, intermedioCoords, destinoCoords, index) {
    clearDirectRouteElements1(index);
    directNearestMarkers1[index] = [];
    const waypoints = [
        [inicioCoords.lat, inicioCoords.lon],
        [route.startStop[0], route.startStop[1]],
        ...getWaypointsForRoute1(route.route, route.startStop, route.intermediateStop),
        [route.intermediateStop[0], route.intermediateStop[1]],
        ...getWaypointsForRoute1(route.route, route.intermediateStop, route.endStop),
        [route.endStop[0], route.endStop[1]],
        [destinoCoords.lat, destinoCoords.lon]
    ];

    try {
        const walkToStartRoute = await getOSRMRoute1([waypoints[0], waypoints[1]]);
        const walkToStart = L.polyline(walkToStartRoute, {color: 'gray', dashArray: '5, 5'}).addTo(map);
        directRouteLines1[index].push(walkToStart);

        const busRoute1 = await getOSRMRoute1(waypoints.slice(1, waypoints.indexOf(route.intermediateStop) + 1));
        const busLine1 = L.polyline(busRoute1, {color: 'blue'}).addTo(map);
        directRouteLines1[index].push(busLine1);

        const walkToIntermediateRoute = await getOSRMRoute1([route.intermediateStop, [intermedioCoords.lat, intermedioCoords.lon]]);
        const walkToIntermediate = L.polyline(walkToIntermediateRoute, {color: 'gray', dashArray: '5, 5'}).addTo(map);
        directRouteLines1[index].push(walkToIntermediate);

        const busRoute2 = await getOSRMRoute1(waypoints.slice(waypoints.indexOf(route.intermediateStop), -1));
        const busLine2 = L.polyline(busRoute2, {color: 'green'}).addTo(map);
        directRouteLines1[index].push(busLine2);

        const walkToEndRoute = await getOSRMRoute1([waypoints[waypoints.length - 2], waypoints[waypoints.length - 1]]);
        const walkToEnd = L.polyline(walkToEndRoute, {color: 'gray', dashArray: '5, 5'}).addTo(map);
        directRouteLines1[index].push(walkToEnd);

        directNearestMarkers1[index].push(markNearestStop1({lat: route.startStop[0], lon: route.startStop[1], stopName: route.startStop[2]}, 'Paradero de inicio'));
        directNearestMarkers1[index].push(markNearestStop1({lat: route.intermediateStop[0], lon: route.intermediateStop[1], stopName: route.intermediateStop[2]}, 'Paradero intermedio'));
        directNearestMarkers1[index].push(markNearestStop1({lat: route.endStop[0], lon: route.endStop[1], stopName: route.endStop[2]}, 'Paradero de fin'));

        waypoints.forEach((stop, stopIndex) => {
            if (stopIndex > 1 && stopIndex < waypoints.length - 1) {
                const marker = L.marker([stop[0], stop[1]], {icon: busIcon1});
                marker.bindPopup(`Paradero: ${stop[2]}`);
                directRouteMarkers1[index].push(marker);
                marker.addTo(map);
            }
        });
    } catch (error) {
        console.error('Error al dibujar la ruta:', error);
    }
}

// Función para mostrar información de la ruta
function displayDirectRouteInfo1(route, inicioCoords, intermedioCoords, destinoCoords) {
    const walkingDistanceToStart = calculateDistance1(inicioCoords.lat, inicioCoords.lon, route.startStop[0], route.startStop[1]);
    const walkingDistanceToIntermediate = calculateDistance1(intermedioCoords.lat, intermedioCoords.lon, route.intermediateStop[0], route.intermediateStop[1]);
    const walkingDistanceFromEnd = calculateDistance1(destinoCoords.lat, destinoCoords.lon, route.endStop[0], route.endStop[1]);
   
    let infoText = `1. Camina ${walkingDistanceToStart.toFixed(2)} km hasta el paradero "${route.startStop[2]}"<br>`;
    infoText += `2. Toma el bus de la ruta ${route.route} desde "${route.startStop[2]}" hasta "${route.intermediateStop[2]}"<br>`;
    infoText += `3. Camina ${walkingDistanceToIntermediate.toFixed(2)} km desde el paradero "${route.intermediateStop[2]}" hasta el destino intermedio<br>`;
    infoText += `4. Vuelve al paradero "${route.intermediateStop[2]}" y toma el bus de la ruta ${route.route} hasta "${route.endStop[2]}"<br>`;
    infoText += `5. Camina ${walkingDistanceFromEnd.toFixed(2)} km desde el paradero "${route.endStop[2]}" hasta tu destino final`;
   
    return infoText;
}
function findBestRoutesWithTransfer2(startLat, startLon, intermediateLat, intermediateLon, endLat, endLon) {
    const MAX_WALKING_DISTANCE = 0.5;
    const nearestStopsToStart = findNearestStops(startLat, startLon, 5);
    const nearestStopsToIntermediate = findNearestStops(intermediateLat, intermediateLon, 5);
    const nearestStopsToEnd = findNearestStops(endLat, endLon, 5);

    let bestRouteByPair = {};

    nearestStopsToStart.forEach(startStop => {
        if (startStop.distance > MAX_WALKING_DISTANCE) return;

        nearestStopsToEnd.forEach(endStop => {
            if (endStop.distance > MAX_WALKING_DISTANCE) return;

            if (startStop.route !== endStop.route) {
                const transferPoint = findBestTransferPoint(startStop, endStop, intermediateLat, intermediateLon);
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

function findBestTransferPoint2(startStop, endStop, intermediateLat, intermediateLon) {
    const MAX_TRANSFER_DISTANCE = 1;
    const MAX_WALKING_DISTANCE = 0.5; // Máxima distancia de caminata permitida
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

        const distanceFromStart = calculateDistance1(startStop.stop[0], startStop.stop[1], stop1[0], stop1[1]);
        if (distanceFromStart < MIN_SEGMENT_DISTANCE || distanceFromStart > MAX_WALKING_DISTANCE) continue;

        for (let j = 0; j < route2Stops.length; j++) {
            const stop2 = route2Stops[j];
            if (!stop2[2]) continue;
            if (j > endIndex) continue;

            const distanceToEnd = calculateDistance1(stop2[0], stop2[1], endStop.stop[0], endStop.stop[1]);
            if (distanceToEnd < MIN_SEGMENT_DISTANCE || distanceToEnd > MAX_WALKING_DISTANCE) continue;

            const transferDistance = calculateDistance1(stop1[0], stop1[1], stop2[0], stop2[1]);
            
            if (transferDistance <= MAX_TRANSFER_DISTANCE) {
                const distanceToIntermediate = calculateDistance1(stop1[0], stop1[1], intermediateLat, intermediateLon);
                const distanceFromIntermediateToTransfer = calculateDistance1(intermediateLat, intermediateLon, stop2[0], stop2[1]);
                
                // Verificar que ninguna parte de la caminata exceda MAX_WALKING_DISTANCE
                if (distanceToIntermediate > MAX_WALKING_DISTANCE || distanceFromIntermediateToTransfer > MAX_WALKING_DISTANCE) continue;

                const score = distanceFromStart + distanceToEnd + (transferDistance * TRANSFER_WEIGHT) + distanceToIntermediate + distanceFromIntermediateToTransfer;

                if (score < lowestScore) {
                    lowestScore = score;
                    bestTransfer = {
                        from: stop1,
                        to: stop2,
                        walkingDistance: transferDistance,
                        totalScore: score,
                        distanceFromStart: distanceFromStart,
                        distanceToEnd: distanceToEnd,
                        distanceToIntermediate: distanceToIntermediate,
                        distanceFromIntermediateToTransfer: distanceFromIntermediateToTransfer
                    };
                }
            }
        }
    }

    return bestTransfer;
}

async function drawTransferRoute2(route, inicioCoords, intermedioCoords, destinoCoords, index) {
    clearTransferRouteElements1(index);
    transferNearestMarkers1[index] = [];
    const waypoints1 = [
        [inicioCoords.lat, inicioCoords.lon],
        [route.startStop[0], route.startStop[1]],
        ...getWaypointsForRoute1(route.route1, route.startStop, route.transferPoint.from),
        [route.transferPoint.from[0], route.transferPoint.from[1]]
    ];

    const waypoints2 = [
        [route.transferPoint.to[0], route.transferPoint.to[1]],
        ...getWaypointsForRoute1(route.route2, route.transferPoint.to, route.endStop),
        [route.endStop[0], route.endStop[1]],
        [destinoCoords.lat, destinoCoords.lon]
    ];

    try {
        const walkToStartRoute = await getOSRMRoute1([waypoints1[0], waypoints1[1]]);
        const walkToStart = L.polyline(walkToStartRoute, {color: 'gray', dashArray: '7, 7', weight: 3}).addTo(map);
        transferRouteLines1[index].push(walkToStart);

        const busRoute1 = await getOSRMRoute1(waypoints1.slice(1));
        const busLine1 = L.polyline(busRoute1, {color: 'blue', weight: 5}).addTo(map);
        transferRouteLines1[index].push(busLine1);

        const walkToIntermediateRoute = await getOSRMRoute1([waypoints1[waypoints1.length - 1], [intermedioCoords.lat, intermedioCoords.lon]]);
        const walkToIntermediate = L.polyline(walkToIntermediateRoute, {color: 'red', dashArray: '5, 5', weight: 3}).addTo(map);
        transferRouteLines1[index].push(walkToIntermediate);

        const walkFromIntermediateRoute = await getOSRMRoute1([[intermedioCoords.lat, intermedioCoords.lon], waypoints2[0]]);
        const walkFromIntermediate = L.polyline(walkFromIntermediateRoute, {color: 'red', dashArray: '5, 5', weight: 3}).addTo(map);
        transferRouteLines1[index].push(walkFromIntermediate);

        const busRoute2 = await getOSRMRoute1(waypoints2.slice(0, -1));
        const busLine2 = L.polyline(busRoute2, {color: 'green', weight: 5}).addTo(map);
        transferRouteLines1[index].push(busLine2);

        const walkToEndRoute = await getOSRMRoute1([waypoints2[waypoints2.length - 2], waypoints2[waypoints2.length - 1]]);
        const walkToEnd = L.polyline(walkToEndRoute, {color: 'gray', dashArray: '5, 5', weight: 3}).addTo(map);
        transferRouteLines1[index].push(walkToEnd);

        transferNearestMarkers1[index].push(markNearestStop1({lat: route.startStop[0], lon: route.startStop[1], stopName: route.startStop[2]}, 'Paradero de inicio'));
        transferNearestMarkers1[index].push(markNearestStop1({lat: route.transferPoint.from[0], lon: route.transferPoint.from[1], stopName: route.transferPoint.from[2]}, 'Paradero intermedio - Bajar'));
        transferNearestMarkers1[index].push(markNearestStop1({lat: route.transferPoint.to[0], lon: route.transferPoint.to[1], stopName: route.transferPoint.to[2]}, 'Paradero intermedio - Subir'));
        transferNearestMarkers1[index].push(markNearestStop1({lat: route.endStop[0], lon: route.endStop[1], stopName: route.endStop[2]}, 'Paradero de fin'));

        addRouteMarkers1(waypoints1, 'blue', index);
        addRouteMarkers1(waypoints2, 'green', index);
    } catch (error) {
        console.error('Error al dibujar la ruta con transferencia:', error);
        alert('No se pudo dibujar la ruta con transferencia. Por favor, intente de nuevo.');
    }
}

function displayTransferRouteInfo2(route, inicioCoords, intermedioCoords, destinoCoords) {
    const walkingDistanceToStart = calculateDistance1(inicioCoords.lat, inicioCoords.lon, route.startStop[0], route.startStop[1]);
    const walkingDistanceToIntermediate = calculateDistance1(route.transferPoint.from[0], route.transferPoint.from[1], intermedioCoords.lat, intermedioCoords.lon);
    const walkingDistanceFromIntermediate = calculateDistance1(intermedioCoords.lat, intermedioCoords.lon, route.transferPoint.to[0], route.transferPoint.to[1]);
    const walkingDistanceFromEnd = calculateDistance1(destinoCoords.lat, destinoCoords.lon, route.endStop[0], route.endStop[1]);
   
    let infoText = `1. Camina ${walkingDistanceToStart.toFixed(2)} km hasta el paradero "${route.startStop[2]}"<br>`;
    infoText += `2. Toma el bus de la ruta ${route.route1} desde "${route.startStop[2]}" hasta "${route.transferPoint.from[2]}"<br>`;
    infoText += `3. Camina ${walkingDistanceToIntermediate.toFixed(2)} km hasta el destino intermedio<br>`;
    infoText += `4. Camina ${walkingDistanceFromIntermediate.toFixed(2)} km hasta el paradero "${route.transferPoint.to[2]}"<br>`;
    infoText += `5. Toma el bus de la ruta ${route.route2} desde "${route.transferPoint.to[2]}" hasta "${route.endStop[2]}"<br>`;
    infoText += `6. Camina ${walkingDistanceFromEnd.toFixed(2)} km desde el paradero "${route.endStop[2]}" hasta tu destino final`;
    
    if(walkingDistanceToStart>1 || walkingDistanceFromEnd>1){
        showCustomAlert("Caminata mayor a 1km");
    }
    return infoText;
}
function buscarRuta2() {
    clearAllRoutes1();
    const inicio = document.getElementById('inicio').value;
    const destino = document.getElementById('destino').value;
    const destinoFinal = document.getElementById('destinoFinal').value;

    if (!inicio || !destino || !destinoFinal) {
        alert("Por favor, ingresa la ubicación de inicio, el destino intermedio y el destino final.");
        return;
    }

    Promise.all([
        geocodeAddress1(inicio),
        geocodeAddress1(destino),
        geocodeAddress1(destinoFinal)
    ]).then(([inicioCoords, intermedioCoords, destinoCoords]) => {
        window.inicioMarker1 = L.marker([inicioCoords.lat, inicioCoords.lon], {icon: inicioIcon1}).addTo(map)
            .bindPopup('Inicio: ' + inicio).openPopup();
        window.intermedioMarker1 = L.marker([intermedioCoords.lat, intermedioCoords.lon], {icon: intermedioIcon1}).addTo(map)
            .bindPopup('Destino intermedio: ' + destino).openPopup();
        window.destinationMarker1 = L.marker([destinoCoords.lat, destinoCoords.lon], {icon: finalIcon1}).addTo(map)
            .bindPopup('Destino final: ' + destinoFinal).openPopup();

        const directRoutes = findBestRoutes1(
            inicioCoords.lat, inicioCoords.lon, 
            intermedioCoords.lat, intermedioCoords.lon, 
            destinoCoords.lat, destinoCoords.lon
        );

        const transferRoutes = findBestRoutesWithTransfer2(
            inicioCoords.lat, inicioCoords.lon, 
            intermedioCoords.lat, intermedioCoords.lon, 
            destinoCoords.lat, destinoCoords.lon
        );

        let infoHtml = "";

        if (directRoutes.length > 0) {
            infoHtml += "<h3>Rutas Directas</h3>";
            directRoutes.forEach((route, index) => {
                drawDirectRoute1(route, inicioCoords, intermedioCoords, destinoCoords, index);
                infoHtml += `<div>
                    <input type="checkbox" id="directRouteCheck1${index}" checked onchange="toggleRoute1('direct', ${index})">
                    <label for="directRouteCheck1${index}">Ruta Directa ${index + 1}</label>
                    <div id="directRouteInfo1${index}">${displayDirectRouteInfo1(route, inicioCoords, intermedioCoords, destinoCoords)}</div>
                </div>`;
            });
        }

        if (transferRoutes.length > 0) {
            infoHtml += "<h3>Rutas con Transferencia</h3>";
            transferRoutes.forEach((route, index) => {
                drawTransferRoute2(route, inicioCoords, intermedioCoords, destinoCoords, index);
                infoHtml += `<div>
                    <input type="checkbox" id="transferRouteCheck1${index}" checked onchange="toggleRoute1('transfer', ${index})">
                    <label for="transferRouteCheck1${index}">Ruta con Transferencia ${index + 1}</label>
                    <div id="transferRouteInfo1${index}">${displayTransferRouteInfo2(route, inicioCoords, intermedioCoords, destinoCoords)}</div>
                </div>`;
            });
        }

        if (directRoutes.length === 0 && transferRoutes.length === 0) {
            infoHtml = 'No se encontraron rutas disponibles.';
        }

        document.getElementById('rutaInfo').innerHTML = infoHtml;
        document.getElementById('rutaInfo').style.display = 'block';

        const group = new L.featureGroup([window.inicioMarker1, window.intermedioMarker1, window.destinationMarker1, ...currentRouteMarkers1]);
        map.fitBounds(group.getBounds().pad(0.1));

    }).catch(error => {
        console.error('Error al buscar la ruta:', error);
        alert('Error: ' + error.message + '. Por favor, intenta de nuevo.');
    });
}
// Funciones auxiliares
function clearAllRoutes1() {
    for (let i = 0; i < 3; i++) {
        clearDirectRouteElements1(i);
        clearTransferRouteElements1(i);
    }
    if (window.inicioMarker1) {
        map.removeLayer(window.inicioMarker1);
        window.inicioMarker1 = null;
    }
    if (window.intermedioMarker1) {
        map.removeLayer(window.intermedioMarker1);
        window.intermedioMarker1 = null;
    }
    if (window.destinationMarker1) {
        map.removeLayer(window.destinationMarker1);
        window.destinationMarker1 = null;
    }
    directNearestMarkers1.forEach(markerSet => {
        markerSet.forEach(marker => {
            if (marker) map.removeLayer(marker);
        });
    });
    directNearestMarkers1 = [[], [], []];
    document.getElementById('rutaInfo').innerHTML = '';
    document.getElementById('rutaInfo').style.display = 'flex';
}

function clearTransferRouteElements1(index) {
    if (transferRouteControl1[index]) {
        map.removeControl(transferRouteControl1[index]);
        transferRouteControl1[index] = null;
    }
    if (transferRouteMarkers1[index]) {
        transferRouteMarkers1[index].forEach(marker => map.removeLayer(marker));
        transferRouteMarkers1[index] = [];
    }
    if (transferRouteLines1[index]) {
        transferRouteLines1[index].forEach(line => map.removeLayer(line));
        transferRouteLines1[index] = [];
    }
}
function clearDirectRouteElements1(index) {
    if (directRouteControl1[index]) {
        map.removeControl(directRouteControl1[index]);
        directRouteControl1[index] = null;
    }
    if (directRouteMarkers1[index]) {
        directRouteMarkers1[index].forEach(marker => map.removeLayer(marker));
        directRouteMarkers1[index] = [];
    }
    if (directRouteLines1[index]) {
        directRouteLines1[index].forEach(line => map.removeLayer(line));
        directRouteLines1[index] = [];
    }
}

function toggleRoute1(routeType, index) {
    const checkbox = document.getElementById(`${routeType}RouteCheck1${index}`);
    const routeInfo = document.getElementById(`${routeType}RouteInfo1${index}`);
    const routeLines = routeType === 'direct' ? directRouteLines1[index] : transferRouteLines1[index];
    const routeMarkers = routeType === 'direct' ? directRouteMarkers1[index] : transferRouteMarkers1[index];
    const nearestMarkers = routeType === 'direct' ? directNearestMarkers1[index] : transferNearestMarkers1[index];
   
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


function geocodeAddress1(address) {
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

async function getOSRMRoute1(waypoints) {
    const coordinates = waypoints.map(wp => `${wp[1]},${wp[0]}`).join(';');
    const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`);
    const data = await response.json();
    if (data.code !== 'Ok') {
        throw new Error('No se pudo obtener la ruta de OSRM');
    }
    return data.routes[0].geometry.coordinates.map(coord => [coord[1], coord[0]]);
}

// Evento para el botón de búsqueda
document.querySelector('#buscar button').addEventListener('click', buscarRuta1);

// Evento para el mapa (opcional, para depuración)
map.on('click', function(e) {
    console.log('Mapa clickeado en:', e.latlng);
});

function toggleTabla1() {
    var tabla = document.getElementById("tablaRuta1");
    tabla.style.display = (tabla.style.display === "block") ? "none" : "block";
}
