// ใช้ไฟล์ใหม่จากเน็ตก่อน ถ้าออฟไลน์จึงใช้สำเนาในเครื่อง
const N='adc-lab-2',F=["./", "app.js", "core.js", "f-latin-400.woff2", "f-latin-600.woff2", "f-latin-700.woff2", "f-thai-400.woff2", "f-thai-600.woff2", "f-thai-700.woff2", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest"];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('adc-lab-')&&x!==N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;e.respondWith(fetch(r).then(s=>{if(s.ok){const c=s.clone();e.waitUntil(caches.open(N).then(x=>x.put(r,c)))}return s}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('./'):Response.error()))))});
