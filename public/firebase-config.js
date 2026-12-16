// Firebase Web configuration for Study Group Finder.
// These values are public by design. Protect data with Firestore Security Rules.
const firebaseConfig = {
  apiKey: "AIzaSyApsVzgUAMJXaITRfMGwRucrwCh0986pE4",
  authDomain: "study-group-finder-f60b2.firebaseapp.com",
  projectId: "study-group-finder-f60b2",
  storageBucket: "study-group-finder-f60b2.firebasestorage.app",
  messagingSenderId: "132518399763",
  appId: "1:132518399763:web:578742c0bc81a477c714e6"
};

// Each portal (student / teacher / admin) gets its own Firebase app instance,
// so each one keeps its own login session. Being logged in as Super Admin
// does not affect the student or teacher pages in the same browser.
const portalName = (document.body && document.body.dataset.portal) || 'student';
const portalApp = firebase.apps.find(a => a.name === portalName)
  || firebase.initializeApp(firebaseConfig, portalName);

window.studyGroupFirebase = {
  auth: portalApp.auth(),
  db: portalApp.firestore()
};