/* ui.js — small glue between existing BusTracker (app.js) and the UI.
   - It will try to find window.busTracker (your app.js)
   - If found, it updates the UI every 1s with the latest info.
   - Adds keyboard shortcuts and UI controls that call busTracker methods if available.
*/

(function () {
    const $ = (id) => document.getElementById(id);
    const setText = (el, text) => { if (el) el.textContent = text; };
    const setBg = (el, color) => { if (el) el.style.background = color; };
  
    const statusDot = $('statusDot');
    const statusText = $('statusText');
    const routeInfo = $('routeInfo');
    const vehicleId = $('vehicleId');
    const coordsEl = $('coordinates');
    const speedEl = $('speedInfo');
    const satsEl = $('satelliteInfo');
    const lastUpdateEl = $('lastUpdate');
  
    const centerBtn = $('centerBtn');
    const refreshBtn = $('refreshBtn');
    const fullscreenBtn = $('fullscreenBtn');
    const openPanel = $('openPanel');
    const togglePanel = $('togglePanel');
    const infoPanel = $('infoPanel');
    const vehicleList = document.getElementById('vehicleList');
    const statActive = document.getElementById('statActive');
    const statSpeed = document.getElementById('statSpeed');
    const startVoiceBtn = document.getElementById('startVoice');
    const stopVoiceBtn = document.getElementById('stopVoice');
    const voiceLangSelect = document.getElementById('voiceLang');
    const routeSelect = document.getElementById('routeSelect');
    const showRouteBtn = document.getElementById('showRouteBtn');
    const routeInfo = document.getElementById('routeInfo');
    const fromInput = document.getElementById('fromInput');
    const toInput = document.getElementById('toInput');
    const findBtn = document.getElementById('findBtn');
    const applyFiltersBtn = document.getElementById('applyFilters');
    const vehicleType = document.getElementById('vehicleType');
    const occupancy = document.getElementById('occupancy');
    const statusSel = document.getElementById('status');
    const speedMin = document.getElementById('speedMin');
    const speedMax = document.getElementById('speedMax');
    const sortBy = document.getElementById('sortBy');
    const prefSelect = document.getElementById('prefSelect');
    const viaInput = document.getElementById('viaInput');
    const departAt = document.getElementById('departAt');
    const optionsApply = document.getElementById('routeOptionsApply');
    const departSummary = document.getElementById('departSummary');
    const samplePlaces = [
      'Amritsar', 'Golden Temple, Amritsar', 'Jallianwala Bagh, Amritsar', 'Wagah Border',
      'Ludhiana', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali', 'Chandigarh', 'Hoshiarpur',
      'Firozpur', 'Moga', 'Sangrur', 'Kapurthala', 'Pathankot', 'Gurdaspur', 'Barnala',
      'Fatehgarh Sahib', 'Rupnagar', 'Faridkot', 'Abohar', 'Mansa', 'Phagwara', 'Khanna',
      'Nangal', 'Rajpura', 'Anandpur Sahib', 'IIT Ropar', 'Chandigarh Airport', 'ISBT-17 Chandigarh', 'Amritsar Airport'
    ];
    // Cached browser geolocation for "My location" resolution
    let currentGeo = null;
  
    // Map initialization fallback (only if your app.js hasn't initialized a map)
    function ensureMap() {
      if (window.busTracker && window.busTracker.map) return window.busTracker.map;
      // Minimal leaflet map if not present — centers on config or default
      const center = (window.BusTrackerConfig && window.BusTrackerConfig.defaultCenter) || [12.9716, 77.5946];
      try {
        if (typeof L === 'undefined') return null;
        const mapElement = document.getElementById('map');
        if (!mapElement) return null;
        const map = L.map('map', { center, zoom: (window.BusTrackerConfig && window.BusTrackerConfig.defaultZoom) || 13 });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
        return map;
      } catch (_) {
        return null;
      }
    }
  
    const map = ensureMap();
  
    // Keep UI in sync with busTracker data
    let previousSample = { lat: null, lng: null, t: null };
    function haversineKm(lat1, lon1, lat2, lon2) {
      const toRad = (d) => (d * Math.PI) / 180;
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return R * c;
    }
    function refreshUIFromTracker() {
      const t = window.busTracker;
      if (!t) {
        // show offline-ish info
        setBg(statusDot, '#ef4444');
        setText(statusText, 'Simulation / Not connected');
        setText(routeInfo, (window.BusTrackerConfig && window.BusTrackerConfig.busInfo?.routeName) || 'Route 1');
        setText(vehicleId, (window.BusTrackerConfig && window.BusTrackerConfig.busInfo?.vehicleId) || 'BUS-001');
        return;
      }
  
      // status
      setBg(statusDot, t.isOnline ? '#10b981' : '#f59e0b');
      setText(statusText, t.isOnline ? (t.lastUpdate ? 'Live' : 'Online') : 'Offline');
  
      // bus info from config if present
      const info = (window.BusTrackerConfig && window.BusTrackerConfig.busInfo) || {};
      setText(routeInfo, info.routeName || 'Route 1');
      setText(vehicleId, info.vehicleId || (t.currentPosition?.device_id || 'BUS-001'));
  
      // position
      const pos = t.currentPosition;
      if (pos && typeof pos.lat === 'number' && typeof pos.lng === 'number') {
        setText(coordsEl, `${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}`);
        let displaySpeed = Number(pos.speed || 0);
        const nowTs = Date.now();
        if ((!displaySpeed || !isFinite(displaySpeed)) && previousSample.lat !== null && previousSample.lng !== null && previousSample.t) {
          const dtHours = Math.max(0.001, (nowTs - previousSample.t) / 3600000);
          const km = haversineKm(previousSample.lat, previousSample.lng, pos.lat, pos.lng);
          displaySpeed = km / dtHours;
        }
        previousSample = { lat: pos.lat, lng: pos.lng, t: nowTs };
        setText(speedEl, `${(displaySpeed || 0).toFixed(1)} km/h`);
        setText(satsEl, pos.satellites || (pos.sats || '—'));
        setText(lastUpdateEl, t.lastUpdate ? t.lastUpdate.toLocaleTimeString() : new Date().toLocaleTimeString());
      } else {
        setText(coordsEl, 'Waiting for GPS...');
        setText(speedEl, '—');
        setText(satsEl, '—');
        setText(lastUpdateEl, 'Never');
      }

      // dashboard stats (basic demo)
      if (statActive) statActive.textContent = t.isOnline ? '1' : '1';
      const currentSpeed = speedEl?.textContent ? Number(speedEl.textContent.split(' ')[0]) : (pos?.speed || 0);
      if (statSpeed) statSpeed.textContent = `${(currentSpeed || 0).toFixed(1)} km/h`;

      // vehicle list (multiple)
      if (vehicleList && window.busTracker) {
        vehicleList.innerHTML = '';
        let vehicles = window.busTracker.vehicles || [];
        if (!vehicles.length && pos) vehicles = [ { id: (pos?.device_id||'PB-01-1234'), lat: pos?.lat, lng: pos?.lng, speed: currentSpeed, type:'bus', occupancy:'medium' } ];

        // Apply filters
        const passType = (v) => (vehicleType?.value==='all' || (v.type||'bus')===vehicleType?.value);
        const passOcc = (v) => (occupancy?.value==='all' || (v.occupancy||'medium')===occupancy?.value);
        const passSpeed = (v) => {
          const s = Number(v.speed)||0;
          const min = Number(speedMin?.value||'');
          const max = Number(speedMax?.value||'');
          if (!isNaN(min) && s < min) return false;
          if (!isNaN(max) && s > max) return false;
          return true;
        };
        let items = vehicles.filter(v => passType(v) && passOcc(v) && passSpeed(v));

        // Sort
        if (sortBy?.value==='speed') items.sort((a,b)=>(Number(b.speed)||0)-(Number(a.speed)||0));
        // Limit to 5 available vehicles as requested
        items = items.slice(0, 5);
        const availCountEl = document.getElementById('availCount');
        if (availCountEl) availCountEl.textContent = String(items.length);
        items.forEach((v, idx) => {
          const card = document.createElement('div');
          card.className = 'vehicle';
          const occ = v.occupancy ? (v.occupancy[0].toUpperCase()+v.occupancy.slice(1)) : 'Medium';
          const routeLabel = (window.BusTrackerConfig?.busInfo?.routeName) || `Route ${idx+1}`;
          const nextStops = ['Central Station','City Mall','Train Station'];
          const etaMin = Math.max(1, Math.floor(2 + Math.random()*14));
          card.innerHTML = `
            <div class="vehicle-head"><strong>${routeLabel}</strong><span class="small">Active</span></div>
            <div class="small">Bus No: ${v.id || v.device_id || '—'}</div>
            <div class="small">Current: ${typeof v.lat==='number' ? `${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}` : '—'}</div>
            <div class="small">Speed: ${(Number(v.speed)||0).toFixed(1)} km/h • Occupancy: ${occ}</div>
            <div class="small">Next Stop: ${nextStops[idx % nextStops.length]} • ETA: ${etaMin} min</div>
            <div class="small">Frequency: Every 10 minutes</div>
            <div class="vehicle-actions">
              <button class="primary">Track Vehicle</button>
              <button class="ghost">View Route</button>
            </div>`;
          const [trackBtn, viewBtn] = card.querySelectorAll('button');
          trackBtn?.addEventListener('click', () => {
            if (typeof L !== 'undefined' && window.busTracker?.map && typeof v.lat==='number') {
              window.busTracker.map.flyTo([v.lat, v.lng], window.busTracker.map.getZoom(), { duration: 0.6 });
            }
            openTrackingModal(v);
          });
          viewBtn?.addEventListener('click', () => {
            // Pick two distinct random places in Punjab and show route
            if (!fromInput || !toInput || !findBtn) return;
            let a = samplePlaces[Math.floor(Math.random()*samplePlaces.length)];
            let b = samplePlaces[Math.floor(Math.random()*samplePlaces.length)];
            if (a === b) b = samplePlaces[(samplePlaces.indexOf(a)+1)%samplePlaces.length];
            fromInput.value = a;
            toInput.value = b;
            findBtn.click();
          });
          vehicleList.appendChild(card);
        });
      }
    applyFiltersBtn?.addEventListener('click', refreshUIFromTracker);
    }
  
    // Try to make UI update regularly
    setInterval(refreshUIFromTracker, 1000);
    // initial run
    refreshUIFromTracker();

    // Voice input (Web Speech API)
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        if (toInput) toInput.value = transcript;
        const vt = document.getElementById('voiceTranscript');
        if (vt) vt.textContent = transcript;
      };
      recognition.onstart = () => { const vt = document.getElementById('voiceTranscript'); if (vt) vt.textContent = 'Listening...'; };
      recognition.onend = () => { const vt = document.getElementById('voiceTranscript'); if (vt && vt.textContent === 'Listening...') vt.textContent = ''; };
    }
    startVoiceBtn?.addEventListener('click', () => {
      if (!recognition) return alert('Voice not supported on this browser');
      const selected = voiceLangSelect?.value || navigator.language || 'en-IN';
      recognition.lang = selected;
      // Try to capture current device location and set as From
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos)=>{
          currentGeo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          if (fromInput && !fromInput.value) fromInput.value = 'My location';
        }, ()=>{});
      }
      recognition.start();
    });
    optionsApply?.addEventListener('click', async () => {
      // Update depart summary and optionally draw a tiny marker for via
      const meta = document.getElementById('routeMeta');
      const dt = departAt?.value ? new Date(departAt.value) : null;
      if (meta) meta.textContent = `Preference: ${prefSelect?.value || '—'} • Via: ${viaInput?.value||'—'} • Depart: ${dt ? dt.toLocaleString() : '—'}`;
      if (viaInput?.value && window.busTracker?.map) {
        const via = await geocode(viaInput.value);
        if (via && typeof L !== 'undefined') {
          if (window._viaMarker) { window._viaMarker.remove(); }
          window._viaMarker = L.circleMarker([via.lat, via.lng], { radius:5, color:'#0ea5e9', fillColor:'#0ea5e9', fillOpacity:1 }).addTo(window.busTracker.map).bindTooltip('Via', {permanent:true, direction:'top'});
        }
      }
      alert('Options applied: ' + (prefSelect?.value || 'fastest'));
    });

    // Tracking modal logic
    const modal = document.getElementById('trackingModal');
    const modalClose = document.getElementById('trackClose');
    function openTrackingModal(vehicle){
      if (!modal) return;
      modal.classList.add('show');
      const set = (id, val) => { const el=document.getElementById(id); if (el) el.textContent = val; };
      set('trackTitle', vehicle.id || vehicle.device_id || 'Vehicle');
      set('trackSpeed', `${(Number(vehicle.speed)||0).toFixed(2)} km/h`);
      set('trackOcc', vehicle.occupancy ? (vehicle.occupancy[0].toUpperCase()+vehicle.occupancy.slice(1)) : '—');
      set('trackLocation', typeof vehicle.lat==='number' ? `${vehicle.lat.toFixed(4)}, ${vehicle.lng.toFixed(4)}` : '—');
      // fake progress
      const prog = document.getElementById('trackProgress');
      const progText = document.getElementById('trackProgressText');
      const pct = Math.min(99, Math.floor(Math.random()*70)+20);
      if (prog) prog.style.width = pct+'%';
      if (progText) progText.textContent = pct+'% completed';
      const stops = document.getElementById('trackStops');
      if (stops) {
        stops.innerHTML = '';
        const demo = [
          { name:'Central Station', eta:'2 min' },
          { name:'City Mall', eta:'10 min' },
          { name:'Train Station', eta:'15 min' }
        ];
        demo.forEach(s=>{
          const li = document.createElement('li');
          li.className = 'small';
          li.style.padding = '8px 10px';
          li.style.border = '1px solid #eef2f7';
          li.style.borderRadius = '8px';
          li.style.marginBottom = '6px';
          li.textContent = `${s.name}  •  ${s.eta}`;
          stops.appendChild(li);
        });
      }
      const upd = document.getElementById('trackUpdated');
      if (upd) upd.textContent = 'Last updated: ' + new Date().toLocaleString();
    }
    modalClose?.addEventListener('click', ()=> modal?.classList.remove('show'));
    modal?.addEventListener('click', (e)=> { if (e.target === modal) modal.classList.remove('show'); });
    stopVoiceBtn?.addEventListener('click', () => { try { recognition?.stop(); } catch(_) {} });

    // Simple geocoding via Nominatim (no key, rate-limited; demo use only)
    async function geocode(q){
      if (q && q.toLowerCase() === 'my location' && currentGeo) {
        return { lat: currentGeo.lat, lng: currentGeo.lng };
      }
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
      const data = await res.json();
      return data?.[0] ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) } : null;
    }

    async function reverseGeocode(lat, lng){
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
      const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
      return await res.json();
    }

    async function getRoutePolylineAndSteps(from, to){
      // OSRM demo server (rate-limited). Returns polyline and step-by-step instructions
      const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true&annotations=distance,duration`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.routes || !data.routes[0]) return null;
      const route = data.routes[0];
      const steps = route.legs.flatMap(l => l.steps || []);
      return { geometry: route.geometry, steps, distance: route.distance, duration: route.duration };
    }

    findBtn?.addEventListener('click', async () => {
      if (!fromInput?.value || !toInput?.value) return alert('Enter both From and To');
      const from = await geocode(fromInput.value);
      const to = await geocode(toInput.value);
      if (!from || !to) return alert('Could not find one of the places');
      // Fetch route with turn-by-turn
      const routeData = await getRoutePolylineAndSteps(from, to);
      // Prepare path points for both map rendering and vehicle filtering
      const latlngs = routeData?.geometry?.coordinates?.map(([lng,lat]) => [lat,lng]) || [[from.lat, from.lng],[to.lat,to.lng]];
      // Draw highlighted path: shadow + main stroke, start/end markers
      if (window._routeLine) { window._routeLine.remove(); }
      if (window._routeShadow) { window._routeShadow.remove(); }
      if (window._routeStart) { window._routeStart.remove(); }
      if (window._routeEnd) { window._routeEnd.remove(); }
      if (typeof L !== 'undefined' && window.busTracker?.map){
        const map = window.busTracker.map;
        // shadow (glow)
        window._routeShadow = L.polyline(latlngs, { color:'#93c5fd', weight:10, opacity:0.5, lineCap:'round' }).addTo(map);
        // main
        window._routeLine = L.polyline(latlngs, { color:'#2563eb', weight:5, opacity:0.95, lineCap:'round' }).addTo(map);
        // endpoints
        window._routeStart = L.circleMarker([from.lat, from.lng], { radius:6, color:'#16a34a', fillColor:'#16a34a', fillOpacity:1 }).addTo(map).bindTooltip('From', {permanent:true, direction:'top'});
        window._routeEnd = L.circleMarker([to.lat, to.lng], { radius:6, color:'#ef4444', fillColor:'#ef4444', fillOpacity:1 }).addTo(map).bindTooltip('To', {permanent:true, direction:'top'});
        map.fitBounds(window._routeLine.getBounds(), { padding: [30,30] });
      }

      // Populate route metrics
      const distEl = document.getElementById('routeDistance');
      const durEl = document.getElementById('routeDuration');
      if (distEl) distEl.textContent = routeData?.distance ? `${(routeData.distance/1000).toFixed(1)} km` : '—';
      if (durEl) durEl.textContent = routeData?.duration ? `${Math.round(routeData.duration/60)} min` : '—';

      // Populate route step list
      const ul = document.getElementById('routeList');
      const lm = document.getElementById('landmarkList');
      if (ul) ul.innerHTML = '';
      if (lm) lm.innerHTML = '';
      // Load buses relevant to corridor (within ~10km of the path)
      const corridor = latlngs;
      const nearVehicles = (window.busTracker?.vehicles || []).filter(v => {
        if (typeof v.lat !== 'number') return false;
        // quick filter: within bbox
        const minLat = Math.min(...corridor.map(p=>p[0]));
        const maxLat = Math.max(...corridor.map(p=>p[0]));
        const minLng = Math.min(...corridor.map(p=>p[1]));
        const maxLng = Math.max(...corridor.map(p=>p[1]));
        if (v.lat < minLat-0.2 || v.lat > maxLat+0.2 || v.lng < minLng-0.2 || v.lng > maxLng+0.2) return false;
        return true;
      });
      const avail = document.getElementById('availCount'); if (avail) avail.textContent = String(nearVehicles.length || (window.busTracker?.vehicles?.length||1));
      // If no routeData steps, still show a simple message so the button always produces output
      if ((!routeData || !routeData.steps) && ul) {
        const li = document.createElement('li');
        li.className = 'small';
        li.textContent = 'Showing estimated path between points.';
        ul.appendChild(li);
      }
      if (routeData?.steps && ul) {
        routeData.steps.forEach((s) => {
          const li = document.createElement('li');
          li.className = 'small';
          li.textContent = s.maneuver.instruction || s.name || 'Continue';
          ul.appendChild(li);
        });
        // Append nearby vehicles info to the list
        if (nearVehicles.length) {
          const header = document.createElement('li'); header.className='small'; header.textContent='— Buses on this corridor —'; ul.appendChild(header);
          nearVehicles.forEach(v => {
            const li = document.createElement('li');
            li.className='small';
            li.textContent = `${v.id || v.device_id} • ${(Number(v.speed)||0).toFixed(1)} km/h`;
            ul.appendChild(li);
          });
        }
      }
      // Sample landmarks by reverse geocoding every ~5th point
      if (lm && latlngs && latlngs.length) {
        const sample = latlngs.filter((_,i)=> i%Math.ceil(latlngs.length/10||1)===0);
        for (const [lat, lng] of sample) {
          try {
            const r = await reverseGeocode(lat, lng);
            const display = r?.display_name || '';
            if (display) {
              const li = document.createElement('li');
              li.className = 'small';
              li.textContent = display;
              lm.appendChild(li);
            }
          } catch(_) {}
        }
      }
    });

    // Demo: prefill all fields with a sample and run once
    window.addEventListener('load', async () => {
      if (!fromInput?.value && !toInput?.value) {
        try {
          const res = await fetch('routes.json');
          const j = await res.json();
          const r = j?.routes?.[0];
          if (r?.stops?.length >= 2) {
            fromInput.value = r.stops[0].name;
            toInput.value = r.stops[r.stops.length - 1].name;
            if (viaInput && r.stops.length > 2) viaInput.value = r.stops[1].name;
            if (prefSelect) prefSelect.value = 'fastest';
            if (departAt) {
              const dt = new Date(Date.now() + 10 * 60000);
              departAt.value = dt.toISOString().slice(0,16);
            }
            optionsApply?.click();
            findBtn?.click();
          }
        } catch (_) {}
      }
    });
  
    // Buttons hooking to busTracker methods (if available)
    centerBtn?.addEventListener('click', () => {
      if (window.busTracker && window.busTracker.centerOnBus) window.busTracker.centerOnBus();
    });
  
    refreshBtn?.addEventListener('click', async () => {
      if (window.busTracker && window.busTracker.refreshLocation) {
        await window.busTracker.refreshLocation();
      } else {
        // quick visual feedback
        const old = refreshBtn.textContent;
        refreshBtn.textContent = 'Refreshing...';
        setTimeout(() => (refreshBtn.textContent = old), 800);
      }
    });
  
    fullscreenBtn?.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    });
  
    openPanel?.addEventListener('click', () => {
      if (infoPanel) infoPanel.style.transform = 'translateX(0)';
    });
  
    togglePanel?.addEventListener('click', () => {
      if (infoPanel) infoPanel.style.transform = 'translateX(100%)';
    });
  
    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === 'c') {
        if (window.busTracker && window.busTracker.centerOnBus) window.busTracker.centerOnBus();
      } else if (e.key.toLowerCase() === 'r') {
        if (window.busTracker && window.busTracker.refreshLocation) window.busTracker.refreshLocation();
      } else if (e.key.toLowerCase() === 'i') {
        // toggle panel
        if (!infoPanel) return;
        const isHidden = infoPanel.style.transform === 'translateX(100%)' || !infoPanel.style.transform;
        infoPanel.style.transform = isHidden ? 'translateX(0)' : 'translateX(100%)';
      }
    });
  
    // Accessibility: if user prefers reduced motion, reduce map flyTo durations
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (window.busTracker && window.busTracker.config) window.busTracker.config.animationDuration = 100;
    }
  
    // Route selection functionality
    let routesData = [];
    let selectedRoute = null;
    
    // Load routes and populate dropdown
    fetch('routes.json')
        .then(response => response.json())
        .then(data => {
            routesData = data.routes || [];
            populateRouteDropdown();
        })
        .catch(error => {
            console.error('Error loading routes:', error);
        });

    function populateRouteDropdown() {
        if (!routeSelect) return;
        
        // Clear existing options except the first one
        routeSelect.innerHTML = '<option value="">All Routes</option>';
        
        routesData.forEach(route => {
            const option = document.createElement('option');
            option.value = route.id;
            option.textContent = route.name;
            routeSelect.appendChild(option);
        });
    }

    // Route selection functionality
    if (showRouteBtn) {
        showRouteBtn.addEventListener('click', () => {
            const selectedRouteId = routeSelect?.value;
            if (!selectedRouteId) {
                // Show all routes
                selectedRoute = null;
                if (routeInfo) routeInfo.textContent = 'Showing all available routes';
                clearRouteHighlight();
                return;
            }
            
            selectedRoute = routesData.find(route => route.id === selectedRouteId);
            if (selectedRoute) {
                highlightRoute(selectedRoute);
                if (routeInfo) {
                    routeInfo.innerHTML = `
                        <strong>${selectedRoute.name}</strong><br/>
                        Stops: ${selectedRoute.stops.map(stop => stop.name).join(' → ')}
                    `;
                }
            }
        });
    }

    function highlightRoute(route) {
        if (!window.busTracker?.map || !route.stops) return;
        
        const map = window.busTracker.map;
        
        // Clear existing route highlights
        clearRouteHighlight();
        
        // Create route polyline
        const routeCoords = route.stops.map(stop => [stop.lat, stop.lng]);
        window._selectedRouteLine = L.polyline(routeCoords, {
            color: '#dc2626',
            weight: 4,
            opacity: 0.8,
            lineCap: 'round'
        }).addTo(map);
        
        // Add stop markers
        route.stops.forEach((stop, index) => {
            const marker = L.circleMarker([stop.lat, stop.lng], {
                radius: 6,
                color: '#dc2626',
                fillColor: '#dc2626',
                fillOpacity: 1
            }).addTo(map);
            
            marker.bindTooltip(`${index + 1}. ${stop.name}`, {
                permanent: true,
                direction: 'top'
            });
            
            if (!window._routeMarkers) window._routeMarkers = [];
            window._routeMarkers.push(marker);
        });
        
        // Fit map to route bounds
        if (window._selectedRouteLine) {
            map.fitBounds(window._selectedRouteLine.getBounds(), { padding: [20, 20] });
        }
    }

    function clearRouteHighlight() {
        if (window._selectedRouteLine) {
            window.busTracker?.map?.removeLayer(window._selectedRouteLine);
            window._selectedRouteLine = null;
        }
        
        if (window._routeMarkers) {
            window._routeMarkers.forEach(marker => {
                window.busTracker?.map?.removeLayer(marker);
            });
            window._routeMarkers = [];
        }
    }

    // polite initialization message
    console.log('UI glue loaded — connecting to BusTracker (if present).');
  })();