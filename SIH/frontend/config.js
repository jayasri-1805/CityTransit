/* config.js — defaults for Punjab bus tracking */
(function(){
  window.BusTrackerConfig = Object.assign({
    // Punjab centroid
    defaultCenter: [31.1471, 75.3412],
    defaultZoom: 8,
    // REST endpoint
    // For multi-bus: GET /api/vehicles returns { vehicles: [{ device_id, lat, lng, speed }] }
    // For single bus: GET /api/bus/location returns one object
    dataEndpoint: 'http://localhost:8080/api/vehicles',
    refreshMs: 3000,
    animationDuration: 400,
    busInfo: {
      routeName: 'Punjab Demo Route',
      vehicleId: 'PB-01-1234'
    }
  }, window.BusTrackerConfig || {});
})();


