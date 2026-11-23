/* سرویس‌ورکر PWA — کش آفلاین
   راهبرد: صفحهٔ اصلی (index.html) به‌صورت network-first دریافت می‌شود تا کاربران
   همیشه به‌محض آنلاین شدن نسخهٔ جدید را بگیرند؛ در نبودِ اینترنت همان نسخهٔ
   ذخیره‌شده از کش سرو می‌شود. بقیهٔ منابع همان‌مبدأ (آیکن‌ها و…) cache-first هستند.
   توجه: هر زمان که نیاز به پاک‌سازی اجباری کش قدیمی بود، شمارهٔ CACHE یک واحد افزایش یابد */
const CACHE='hesabdar-v2';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-192-maskable.png','./icons/icon-512-maskable.png','./icons/icon-180.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 let u;
 try{u=new URL(r.url)}catch(_){return}
 if(u.origin!==location.origin)return;
 const isDoc=r.mode==='navigate'||u.pathname==='/'||u.pathname.endsWith('/')||u.pathname.endsWith('/index.html');
 if(isDoc){
  e.respondWith(fetch(r).then(res=>{
   if(res&&res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp)).catch(()=>{});return res}
   throw new Error('bad-response');
  }).catch(()=>caches.match(r,{ignoreSearch:true}).then(hit=>hit||caches.match('./index.html')).then(hit=>hit||offlinePage())));
  return;
 }
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>{
  if(hit)return hit;
  return fetch(r).then(res=>{
   if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp)).catch(()=>{})}
   return res;
  }).catch(()=>offlinePage());
 }));
});
function offlinePage(){
 return new Response('<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>آفلاین</title><p style="font-family:sans-serif">اتصال برقرار نیست و نسخهٔ ذخیره‌شده‌ای از برنامه پیدا نشد؛ پس از اتصال دوباره، صفحه را باز کنید.</p>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
}
