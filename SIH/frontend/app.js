/* app.js — minimal BusTracker for Punjab */
(function(){
  const cfg = window.BusTrackerConfig || {};
  const center = cfg.defaultCenter || [31.1471, 75.3412];
  const zoom = cfg.defaultZoom || 8;

  if (typeof L === 'undefined') {
    console.warn('Leaflet not found. Map will not render.');
    return;
  }

  const map = L.map('map', { center, zoom });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

  const busIcon = L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  });

  // Multi-bus support
  const vehicles = new Map(); // id -> { marker, data }
  function ensureVehicle(id){
    if (vehicles.has(id)) return vehicles.get(id);
    const m = L.marker(center, { icon: busIcon }).addTo(map);
    m.bindPopup(id);
    const v = { marker: m, data: null };
    vehicles.set(id, v);
    return v;
  }

  // Helper to compute distances and ETAs
  function haversineKm(lat1, lon1, lat2, lon2){
    const toRad = (d)=> (d*Math.PI)/180;
    const R = 6371;
    const dLat = toRad(lat2-lat1);
    const dLon = toRad(lon2-lon1);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
    const c = 2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R*c;
  }

  // User pointer marker to query arrivals at any place
  let queryMarker = null;
  function formatArrivalInfo(lat, lng){
    const pos = tracker.currentPosition;
    if (!pos) return '<div>No live vehicles</div>';
    const distanceKm = haversineKm(lat, lng, pos.lat, pos.lng);
    const speedKmh = Number(pos.speed || 25);
    const etaHours = speedKmh > 0 ? (distanceKm / speedKmh) : null;
    const etaMinutes = etaHours !== null ? Math.round(etaHours*60) : null;
    const now = new Date();
    const arrivalTime = etaMinutes !== null ? new Date(now.getTime() + etaMinutes*60000) : null;

    const busNum = pos.device_id || (cfg.busInfo && cfg.busInfo.vehicleId) || 'BUS-001';
    const routeName = (cfg.busInfo && cfg.busInfo.routeName) || 'Route 1';
    const delayedMin = 0; // placeholder; integrate real schedule if available

    if (distanceKm > 5) {
      return `<div><strong>No nearby vehicles</strong><br/>Nearest: ${distanceKm.toFixed(1)} km away</div>`;
    }
    return `
      <div style="min-width:220px">
        <div><strong>${routeName}</strong></div>
        <div class="small">Vehicle: ${busNum}</div>
        <hr/>
        <div class="small">Distance: ${distanceKm.toFixed(2)} km</div>
        <div class="small">Speed: ${(speedKmh||0).toFixed(1)} km/h</div>
        <div class="small">Estimated arrival: ${etaMinutes !== null ? etaMinutes+' min' : '—'}</div>
        <div class="small">Arrival time: ${arrivalTime ? arrivalTime.toLocaleTimeString() : '—'}</div>
        <div class="small">Delayed: ${delayedMin} min</div>
      </div>`;
  }

  function moveQueryMarker(latlng){
    if (!queryMarker){
      queryMarker = L.marker(latlng, { draggable:true }).addTo(map);
      queryMarker.on('dragend', (e)=>{
        const here = e.target.getLatLng();
        queryMarker.bindPopup(formatArrivalInfo(here.lat, here.lng)).openPopup();
      });
    } else {
      queryMarker.setLatLng(latlng);
    }
    queryMarker.bindPopup(formatArrivalInfo(latlng.lat, latlng.lng)).openPopup();
  }

  map.on('click', (e)=>{
    moveQueryMarker(e.latlng);
  });

  function simulateStep(state){
    // small random walk inside Punjab vicinity
    const lat = state.lat + (Math.random()-0.5)*0.01;
    const lng = state.lng + (Math.random()-0.5)*0.01;
    const speed = Math.max(0, (state.speed || 30) + (Math.random()-0.5)*4);
    return { lat, lng, speed, satellites: 8, device_id: 'PB-01-1234' };
  }

  const tracker = {
    map,
    isOnline: false,
    lastUpdate: null,
    config: { animationDuration: cfg.animationDuration || 400 },
    currentPosition: { lat: center[0], lng: center[1], speed: 0, satellites: 0, device_id: 'PB-01-1234' },
    vehicles: [],
    centerOnBus(){
      if (!this.currentPosition) return;
      const { lat, lng } = this.currentPosition;
      map.flyTo([lat, lng], map.getZoom(), { duration: (this.config.animationDuration||400)/1000 });
    },
    async refreshLocation(){
      await updateOnce();
    }
  };

  async function fetchLive(){
    if (!cfg.dataEndpoint) return null;
    try {
      const res = await fetch(cfg.dataEndpoint, { cache: 'no-store' });
      if (!res.ok) throw new Error('Bad response');
      return await res.json();
    } catch (e) {
      console.warn('Live fetch failed, falling back to simulation:', e.message);
      return null;
    }
  }

  // Simulate multiple buses around Punjab
  let simFleet = [];
  // Load routes.json and seed vehicles along routes
  fetch('routes.json').then(r=>r.json()).then(json => {
    const routes = json?.routes || [];
    routes.forEach((route, idx) => {
      const first = route.stops?.[0];
      if (!first) return;
      simFleet.push({ id: `R${idx+1}-01`, routeId: route.id, type:'bus', occupancy:'medium', lat: first.lat, lng: first.lng, speed: 26 });
      if (route.stops?.[1]) simFleet.push({ id: `R${idx+1}-02`, routeId: route.id, type:'bus', occupancy:'low', lat: route.stops[1].lat, lng: route.stops[1].lng, speed: 22 });
    });
  }).catch(()=>{
    simFleet = [
      { id: 'PB-01-1234', routeId:'AMR_LDH', type:'bus', occupancy:'medium', lat: center[0], lng: center[1], speed: 25 },
      { id: 'PB-02-5678', routeId:'CHD_PAT', type:'bus', occupancy:'high', lat: center[0]+0.05, lng: center[1]-0.05, speed: 28 }
    ];
  });

  async function updateOnce(){
    const live = await fetchLive();
    if (live && Array.isArray(live.vehicles)) {
      // expected format: { vehicles: [{ device_id, lat, lng, speed }] }
      tracker.isOnline = true;
      tracker.lastUpdate = new Date();
      // show first as primary for UI
      tracker.currentPosition = live.vehicles[0] || tracker.currentPosition;
      tracker.vehicles = live.vehicles.map(v => ({ id: v.device_id || 'Unknown', lat: v.lat, lng: v.lng, speed: v.speed }));
      live.vehicles.forEach(v => {
        const entry = ensureVehicle(v.device_id || 'Unknown');
        entry.data = v;
        entry.marker.setLatLng([v.lat, v.lng]);
        entry.marker.setPopupContent(v.device_id || 'Vehicle');
      });
    } else {
      // simulate
      tracker.isOnline = false;
      tracker.lastUpdate = new Date();
      simFleet = simFleet.map(s => simulateStep(s));
      tracker.currentPosition = simFleet[0];
      tracker.vehicles = simFleet.map(v => ({ id: v.id, lat: v.lat, lng: v.lng, speed: v.speed }));
      simFleet.forEach(v => {
        const entry = ensureVehicle(v.id);
        entry.data = v;
        entry.marker.setLatLng([v.lat, v.lng]);
        entry.marker.setPopupContent(v.id);
      });
    }

    if (queryMarker && queryMarker.getPopup && queryMarker.isPopupOpen()){
      const here = queryMarker.getLatLng();
      queryMarker.setPopupContent(formatArrivalInfo(here.lat, here.lng));
    }
  }

  window.busTracker = tracker;

  // periodic updates
  setInterval(updateOnce, Math.max(1000, cfg.refreshMs || 3000));
  updateOnce();
})();


