import { Router } from 'express';
import { firestore } from './firebase.js';
import { verifyIdToken } from './authMiddleware.js';

const router = Router();
const COLLECTION = 'bus_locations';

// GET latest location for a bus (by id). If id omitted, returns one latest across collection
router.get('/bus/location', async (req, res) => {
  try {
    const { id } = req.query;
    let query = firestore.collection(COLLECTION).orderBy('timestamp', 'desc').limit(1);
    if (id) {
      query = firestore.collection(COLLECTION).where('device_id', '==', id).orderBy('timestamp', 'desc').limit(1);
    }
    const snap = await query.get();
    if (snap.empty) return res.status(404).json({ error: 'No data' });
    const doc = snap.docs[0].data();
    return res.json({ lat: doc.lat, lng: doc.lng, speed: doc.speed, satellites: doc.satellites, device_id: doc.device_id, timestamp: doc.timestamp });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST update location
router.post('/bus/location', verifyIdToken, async (req, res) => {
  try {
    const { lat, lng, speed = 0, satellites = 0, device_id = 'unknown' } = req.body || {};
    if (typeof lat !== 'number' || typeof lng !== 'number') return res.status(400).json({ error: 'lat and lng required' });
    const payload = { lat, lng, speed, satellites, device_id, timestamp: Date.now() };
    await firestore.collection(COLLECTION).add(payload);
    res.status(201).json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;

// New: list latest positions for multiple vehicles
router.get('/vehicles', async (_req, res) => {
  try {
    // Fetch recent documents and reduce to latest per device_id
    const snap = await firestore.collection(COLLECTION).orderBy('timestamp', 'desc').limit(200).get();
    const seen = new Set();
    const vehicles = [];
    snap.forEach(doc => {
      const d = doc.data();
      const id = d.device_id || 'unknown';
      if (seen.has(id)) return;
      seen.add(id);
      vehicles.push({ device_id: id, lat: d.lat, lng: d.lng, speed: d.speed, satellites: d.satellites, timestamp: d.timestamp });
    });
    res.json({ vehicles });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});


