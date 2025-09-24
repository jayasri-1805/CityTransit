// Firebase Web SDK (compat) initialization. Fill in your Web App config values.
// Get them from Firebase Console → Project settings → Your apps → Web app.

// eslint-disable-next-line no-undef
if (typeof firebase === 'undefined') {
  console.error('Firebase SDK not loaded. Include firebase-app-compat.js and firebase-auth-compat.js before this file.');
}

// Replace placeholders below with your actual Firebase Web App config
const firebaseConfig = {
  apiKey: "AIzaSyAYPp-m0cqf21QYQ5vJr74v3xy2WMhyANI",
  authDomain: "citytracker-07.firebaseapp.com",
  projectId: "citytracker-07",
  storageBucket: "citytracker-07.firebasestorage.app",
  messagingSenderId: "255879705630",
  appId: "1:255879705630:web:3bb774f8750d4322612a0f",
  measurementId: "G-JZGPSEJTKL"
};

// Initialize only once
// eslint-disable-next-line no-undef
if (!firebase.apps?.length) {
  // eslint-disable-next-line no-undef
  firebase.initializeApp(firebaseConfig);
}

// Expose auth instance globally for simplicity in non-module setup
// eslint-disable-next-line no-undef
window.firebaseAuth = firebase.auth();


