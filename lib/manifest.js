// Isto što i public/manifest.webmanifest; iPhone dobija ličnu početnu adresu.
export default {
  "name": "Barcelona",
  "short_name": "Barcelona",
  "description": "Utakmice, vijesti, duel i chat za dvojicu.",
  "id": "/",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#ffffff",
  "theme_color": "#0B3FA0",
  "lang": "bs",
  "categories": ["sports"],
  "share_target": { "action": "/", "method": "GET", "params": { "title": "dt", "text": "dx", "url": "du" } },
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
};
