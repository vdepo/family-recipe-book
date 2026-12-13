'use strict';
// A single immutable public document. Recompute the digest for each release.
const version='1591b5c48bee994f0054977502add83071a9207d081d65d2ad26cacb3cb84c23';
const base=self.location.origin+'/family-recipe-book/';
const asset=base+'index.html';
const prefix='vdepo-family-recipe-public-shell-';
const cacheName=prefix+version;
if(self.registration.scope!==base||self.location.href!==base+'sw.js')throw Error('Unexpected scope');
async function snapshot(){
 const r=await fetch(asset,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
 if(r.status!==200||!/^text\/html\b/i.test(r.headers.get('Content-Type')||''))throw Error('Book unavailable');
 const bytes=await r.clone().arrayBuffer();
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 if(Array.from(digest,x=>('0'+x.toString(16)).slice(-2)).join('')!==version)throw Error('Release mismatch');
 const store=await caches.open(cacheName);
 await store.put(asset,r);
}
self.addEventListener('install',event=>event.waitUntil(snapshot().then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const name of await caches.keys()){
  if(name!==cacheName&&name.startsWith(prefix)&&/^[a-f0-9]{64}$/.test(name.slice(prefix.length)))await caches.delete(name)
 }
})()));
self.addEventListener('message',event=>{
 if(!event.source||!event.source.url||!event.ports[0])return;
 const u=new URL(event.source.url);u.search='';u.hash='';
 if(u.href!==base&&u.href!==asset)return;
 if(event.data!=='book-status'&&event.data!=='book-repair')return;
 event.waitUntil((async()=>{
  let ok=false;
  try{
   if(event.data==='book-repair')await snapshot();
   ok=!!(await caches.match(asset,{cacheName}))
  }catch(_){}
  event.ports[0].postMessage({ok,version})
 })())
});
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.method!=='GET'||r.mode!=='navigate')return;
 const u=new URL(r.url);u.search='';u.hash='';
 if(u.href!==base&&u.href!==asset)return;
 event.respondWith((async()=>{
  let live;
  try{live=await fetch(r);if(live.ok||live.status<500)return live}catch(_){}
  return (await caches.match(asset,{cacheName}))||live||Response.error()
 })())
});
