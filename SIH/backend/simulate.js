import 'dotenv/config';
import fetch from 'node-fetch';

// Simple simulator that POSTS to our API every 3s to move a bus around Punjab centroid
const API = process.env.SIM_API || `http://localhost:${process.env.PORT || 8080}/api/bus/location`;

let state = { lat: 31.1471, lng: 75.3412, speed: 30, device_id: 'PB-01-1234' };

function step(){
  const lat = state.lat + (Math.random()-0.5)*0.01;
  const lng = state.lng + (Math.random()-0.5)*0.01;
  const speed = Math.max(0, state.speed + (Math.random()-0.5)*4);
  state = { ...state, lat, lng, speed };
  return state;
}

async function tick(){
  const pos = step();
  try {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pos) });
    if (!res.ok) throw new Error(`Bad status ${res.status}`);
    console.log('Posted', pos);
  } catch (e) {
    console.error('Post failed:', e.message);
  }
}

setInterval(tick, 3000);
tick();


