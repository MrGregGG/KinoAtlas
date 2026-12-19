'use strict';
// In the prototype the fixtures and images are embedded in one HTML document.
const offlinePack = window.kinopack;
const localAsset = path => offlinePack ? offlinePack.media[path] : path;
const fixtures = {
 async get(name) {
  if (offlinePack) return offlinePack.data[name];
  const response = await fetch(name+'.json');
  if(!response.ok) throw new Error('Не удалось прочитать данные');
  return response.json();
 }
};
const demoApi = {
 async catalog(state='ok') {
  await new Promise(done=>setTimeout(done,280));
  if(state==='error') throw new Error('Сервис каталога временно недоступен');
  if(state==='empty') return {scenes:[],places:[]};
  const [scenes,places] = await Promise.all(['scenes','places'].map(fixtures.get));
  return {scenes,places};
 },
 async archivePhoto(record) {
  await new Promise(done=>setTimeout(done,200));
  if (!record.img) return null;
  return {url:localAsset('photos/'+record.img+'.jpg'), caption:'Деморежим. Общий вид города'};
 },
 preview(link,scene) {
  const {hostname} = new URL(link.href);
  if(hostname==='yandex.ru' && scene) return [scene.place,scene.city+' · '+scene.geo.map(x=>x.toFixed(5)).join(', '),'Координаты готовы. Кнопка «На карте» покажет точку в приложении.'];
  if(hostname==='www.kinopoisk.ru' && scene) return [scene.title+' ('+scene.year+')', scene.director||scene.country, scene.plot||'Для этого названия в архиве есть только сведения о локации.'];
  return [link.querySelector('span')?.firstChild?.textContent || hostname, hostname, 'Ссылка на источник доступна в обычном режиме приложения.'];
 }
};
