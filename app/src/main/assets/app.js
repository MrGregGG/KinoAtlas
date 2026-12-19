'use strict';
const $=s=>document.getElementById(s);
const paths={
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 search:'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0M17 17l5 5',
 filter:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
 down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
 pin:'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 list:'M3 3h18v18H3zM7 3v18M17 3v18M3 9h4m10 0h4M3 15h4m10 0h4M7 12h10',
 fav:'M6 3h12a1 1 0 0 1 1 1v17l-7-4.8L5 21V4a1 1 0 0 1 1-1z',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',play:'M6 4l13 8-13 8z',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6',
 arrow:'M6 18 18 6M6 6h12v12',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
 award:'M6 3h12v5a6 6 0 1 1-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 2v7m-5 0h10',
 refresh:'M4 10a8.3 8.3 0 1 1 .5 6M4 4v6h6',tick:'m4 12 5 5 11-11',pen:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4'
};
const ico=(k,n=21,fill=false)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const safe=s=>String(s??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const get=fixtures.get;
const unique=xs=>Array.from(new Set(xs));
const fmt=n=>n.toLocaleString('ru-RU');
const key=r=>r.title+' '+r.year;
const count=rs=>unique(rs.map(key)).length;
const kindName={'с':'Место съёмки','р':'Район съёмок','д':'Место действия','а':'По «Кинокарте»'};
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{notify('Не удалось сохранить данные')}};
let demo=!!offlinePack || read('useDemo',true);
let catalogMode='films';
let fav=new Set(read('saved',[])), personal=read('myTimes',{}), all=[], db={}, meta, timed, visible=[], active, page='map', slice=36, draft, currentModal='', scrollState=0, timer;
const defaultF=()=>({from:0,to:0,country:'',genre:'',city:'',award:'',kind:'',extra:false});
let f=defaultF(),order='По умолчанию',text='';
const awards={'Доктор Живаго':'Номинация · 1966','Красные':'Номинация · 1982'};
const otherWins={'Дерсу Узала':'Фильм на иностранном языке · 1976','Москва слезам не верит':'Фильм на иностранном языке · 1981','Утомлённые солнцем':'Фильм на иностранном языке · 1995','Охота за «Красным Октябрём»':'Монтаж звука · 1991','Белые ночи':'Оригинальная песня · 1986','Красные':'Режиссура и ещё 2 награды · 1982','Доктор Живаго':'Музыка и ещё 4 награды · 1966'};
function notify(msg){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=msg;timer=setTimeout(()=>$('toast').hidden=true,2600)}
function match(a,filter=f){
 const q=norm(text).split(' ').filter(Boolean);
 return a.filter(r=>{
  if(page==='saved'&&!fav.has(r.id))return false;
  if(page!=='saved'&&!filter.extra&&!r.time&&!personal[r.id])return false;
  if(filter.from&&r.year<filter.from||filter.to&&r.year>filter.to||filter.city&&r.city!==filter.city||filter.country&&!r.country.split(', ').includes(filter.country)||filter.genre&&filter.genre!==r.genre)return false;
  if(filter.kind==='Съёмки'&&!['с','р'].includes(r.kind)||filter.kind==='Сюжет'&&r.kind!=='д'||filter.kind==='Мои отметки'&&!personal[r.id])return false;
  if(filter.award==='Победа'&&!r.winner||filter.award==='Без победы'&&(r.winner||(!r.time&&!r.plot))||filter.award==='Номинация'&&!awards[r.title]||filter.award==='Другие награды'&&!otherWins[r.title])return false;
  return q.every(word=>r.index.includes(word));
 });
}
function menu(){
 $('scope').innerHTML=`<button data-do="city">${ico('pin',17)}<span>${safe(f.city||'Вся Россия')}</span>${ico('down',15)}</button>`;
 $('clear').hidden=!text;
 const n=Object.values(f).filter(Boolean).length-(f.from&&f.to?1:0);
 $('filters').innerHTML=ico('filter',23)+(n?`<b>${n}</b>`:'');
 const chip=(k,v,l)=>`<button data-do="filter" data-val="${k}" class="chip ${v?'on':''}">${k==='award'?ico('award',15):''}${safe(v||l)}${ico('down',14)}</button>`;
 let y=f.from===f.to?f.from:f.from&&f.to?f.from+'–'+f.to:f.from?'От '+f.from:f.to?'До '+f.to:'';
 $('quick').innerHTML=(n?`<button class="chip" data-do="reset" aria-label="Сбросить">${ico('close',17)}</button>`:'')+chip('year',y,'Год')+chip('country',f.country,'Страна')+chip('award',f.award,'Оскар')+chip('genre',f.genre,'Жанр')+chip('kind',f.kind,'Тип места')+`<button class="chip ${f.extra?'on':''}" data-do="extra">${ico('layers',16)} Архив</button>`;
 $('tabs').innerHTML=[['map','map','Карта'],['catalog','list','Каталог'],['saved','fav','Избранное'],['about','info','О проекте']].map(([p,i,t])=>`<button data-do="tab" data-val="${p}" class="${p===page?'current':''}">${ico(i,22)}${t}</button>`).join('');
}
function heart(id,cl='save'){return `<button data-do="save" data-val="${id}" aria-label="${fav.has(id)?'Убрать из избранного':'В избранное'}" class="${cl} ${fav.has(id)?'saved':''}">${ico('fav',20,fav.has(id))}</button>`}
function timeTag(r,range=false){
 const mine=personal[r.id], value=mine||r.time;
 if(!value)return '<span class="time ref">Без таймкода</span>';
 return `<span class="time">${ico(mine?'pen':'play',range?16:12,!mine)}${mine?'Моё · ':r.sub?'≈ ':''}${safe(value)}${range&&!mine&&r.end?' – '+r.end:''}</span>`;
}
function card(r){
 return `<article class="card"><button class="openCard" data-do="detail" data-val="${r.id}">${r.poster?`<img loading="lazy" decoding="async" class="thumb" src="${localAsset('posters/'+r.poster+'.jpg')}" alt="">`:`<span class="thumb">${ico('list',28)}</span>`}<span class="copy"><strong>${safe(r.title)}</strong><span class="meta">${r.year} · ${safe(r.country)}${r.genre?' · '+r.genre:''}</span><span class="loc">${safe(r.city)} · ${safe(r.place)}</span>${timeTag(r)}</span></button>${heart(r.id)}</article>`
}
function empty(){
 const saved=page==='saved'&&!fav.size;
 const win=f.award==='Победа';
 return `<div class="empty">${ico(saved?'fav':win?'award':'search',24)}<h3>${saved?'Сохраните первое место':win?'Победителей пока нет':'Совпадений нет'}</h3><p>${saved?'Нажмите закладку в карточке сцены.':win?'В подборке нет лауреатов за лучший фильм.':!f.extra&&text?'Поищите среди мест без таймкода.':'Попробуйте другие параметры.'}</p><button class="textBtn" data-do="${saved?'tab':win?'nom':!f.extra&&text?'extra':'reset'}" data-val="catalog">${saved?'В каталог':win?'Показать номинантов':!f.extra&&text?'Включить архив':'Сбросить фильтры'}</button></div>`
}
function render(refocus=false){
 visible=match(all);
 if(order==='Сначала новые')visible.sort((a,b)=>b.year-a.year);
 if(order==='Сначала старые')visible.sort((a,b)=>a.year-b.year);
 if(order==='По алфавиту')visible.sort((a,b)=>a.title.localeCompare(b.title,'ru'));
 if(text)visible.sort((a,b)=>Number(norm(b.title).startsWith(norm(text)))-Number(norm(a.title).startsWith(norm(text))));
 if(!visible.includes(active)||refocus)active=visible[0];
 menu();
 const mapMode=page==='map';
 ['map','controls','tray','attr'].forEach(id=>$(id).hidden=!mapMode);
 $('list').hidden=mapMode;
 if(mapMode){
  map.invalidateSize(false);
  if(refocus&&active){
   if(!text&&!Object.values(f).some(Boolean)) home();
   else fit(visible);
  }
  draw(); rail();
 }else{
  const filmsOnly=page==='catalog'&&catalogMode==='films';
  const seenFilms=new Set();
  const display=filmsOnly?visible.filter(r=>!seenFilms.has(key(r))&&seenFilms.add(key(r))):visible;
  const toggles=page==='catalog'?`<div class="choice" style="margin-bottom:12px"><button data-do="mode" data-val="films" class="selectable ${filmsOnly?'on':''}">Фильмы · ${count(visible)}</button><button data-do="mode" data-val="places" class="selectable ${!filmsOnly?'on':''}">Места · ${fmt(visible.length)}</button></div>`:'';
  $('list').innerHTML=`<div class="sectionHead"><h2>${page==='saved'?'Избранное':'Каталог'}${page==='saved'?'<span class="count">'+visible.length+'</span>':''}</h2><button class="textBtn" data-do="sort">${order} ${ico('down',15)}</button></div>${toggles}${display.length?'<div class="grid">'+display.slice(0,slice).map(card).join('')+'</div>':empty()}${slice<display.length?'<button class="textBtn more" data-do="more">Показать ещё</button>':''}`;
  if(refocus)$('list').scrollTop=0;
 }
}
let local=[],previewGroup=[];
// Choosing a pin only changes the map and its preview. The card opens details.
function previewPin(record,nearby){
 active=record;
 const point=map.latLngToContainerPoint(record.geo);
 const area=usable();
 // Keep the marker and its title clear of the search bar and the bottom sheet.
 const top=Math.min(area.min.y+88,area.max.y-16);
 const shift=point.y<top?point.y-top:Math.max(0,point.y-area.max.y+9);
 const dx=point.x<30?point.x-30:Math.max(0,point.x-innerWidth+30);
 if(dx||shift)map.panBy([Math.round(dx),Math.round(shift)],{animate:false});
 rail(nearby);
 draw();
}
function rail(nearby=[]){
 if(page!=='map')return;
 const view=usable();
 local=visible.filter(r=>view.contains(map.latLngToContainerPoint(r.geo)));
 previewGroup=nearby.length>1?nearby:[];
 const show=local.length?[...new Set([...nearby,...local])]:visible;
 if(!show.includes(active))active=show[0];
 if(!show.length){$('tray').innerHTML=empty();return}
 const items=[active,...show.filter(r=>r!==active)].slice(0,20);
 const nearbyButton=previewGroup.length?`<button class="nearbyBtn" data-do="nearby" aria-label="Все места в группе, ${previewGroup.length}">Рядом ${fmt(previewGroup.length)}</button>`:'';
 $('tray').innerHTML=`<div class="sectionHead${nearbyButton?' hasGroup':''}"><h2>${local.length?'В кадре':'На карте'}<span class="count">${fmt(local.length||show.length)}</span></h2>${nearbyButton}<button class="textBtn" data-do="tab" data-val="catalog">Все фильмы · ${fmt(count(visible))} ${ico('next',16)}</button></div><div class="rail">${items.map(card).join('')}</div>`;
 const strip=$('tray').querySelector('.rail');
 let delay;
 strip.onscroll=()=>{clearTimeout(delay);delay=setTimeout(()=>{
   if(!strip.isConnected)return;
   const it=items[Math.round(strip.scrollLeft/(strip.firstChild.offsetWidth+12))];
   if(it&&it!==active){active=it;draw()}
 },95)};
}
function reset(){text='';$('query').value='';f=defaultF();slice=36;order='По умолчанию';render(true)}

let map,roads,markers,labels,online,street=false,wide=false;
function usable(){
 const a=$('head').getBoundingClientRect(), b=$('tray').getBoundingClientRect();
 return L.bounds([5,a.bottom-10],[innerWidth-5,b.top-4]);
}
function fit(rs){
 if(!rs.length)return;
 const b=L.latLngBounds(rs.map(r=>r.geo));
 const u=usable();
 const p=map.getSize();
 const left=innerWidth>=730&&innerHeight>=560?26:33;
 const top=Math.max(0,u.min.y+18), bottom=Math.max(0,p.y-u.max.y+30);
 const minH=Math.min(170,p.y*.52);
 const excess=Math.max(0,top+bottom+minH-p.y);
 map.fitBounds(b,{paddingTopLeft:[left,top-excess/2],paddingBottomRight:[left+26,bottom-excess/2],maxZoom:13,animate:false});
}
function home(){map.setView([55.751,37.619],innerWidth<350?12.5:13,{animate:false})}
function focus(r){
 active=r;page='map';render(false);active=r;
 map.setView(r.geo,13.5,{animate:false});
 rail();draw();
}
function createMap(land,tiles){
 roads=tiles;
 map=L.map('map',{zoomControl:false,attributionControl:false,minZoom:1,maxZoom:18,zoomSnap:.25,zoomDelta:.75,preferCanvas:true,zoomAnimation:false,fadeAnimation:false});
 home();
 const fills=['#19262e','#223440','#405161','#112335','#31526b'];
 land.forEach((g,i)=>L.geoJSON(g,{interactive:false,style:{stroke:true,color:i===1?'#465f71':fills[i],weight:i===2?.55:.85,fill:i!==2&&i!==4,fillColor:fills[i],fillOpacity:1}}).addTo(map));
 map.createPane('streets').style.zIndex=410;
 map.getPane('streets').style.pointerEvents='none';
 map.createPane('names').style.zIndex=415;
 map.getPane('names').style.pointerEvents='none';
 const grid=L.GridLayer.extend({createTile(c){
  let el=document.createElement('canvas'),s=512;el.width=el.height=s;
  let context=el.getContext('2d'),n=Math.pow(2,c.z-12);
  for(let x=Math.floor(c.x/n);x<Math.ceil((c.x+1)/n);x++)for(let y=Math.floor(c.y/n);y<Math.ceil((c.y+1)/n);y++){
   const sections=roads[x+'_'+y];if(!sections)continue;
   context.save();context.translate(s*(x*n-c.x),s*(y*n-c.y));
   context.scale(n*s/4096,n*s/4096);
   context.fillStyle='#192733';context.fillRect(0,0,4097,4097);
   context.beginPath();context.rect(0,0,4096,4096);context.clip();
   for(const k of [0,1,2,6,3,4,5]){
    const color=['#1b413e','#295578','#295578','#2b3c4b','#384b5c','#465c6a','#384150'][k];
    context.fillStyle=context.strokeStyle=color;
    context.lineWidth=[0,7,0,5,9,15,4][k]*Math.pow(n,-.48);
    const fill=k===0||k===2;context.beginPath();
    for(const a of sections[k]){
     if(fill)context.beginPath();context.moveTo(a[0],a[1]);
     for(let j=2;j<a.length;j+=2)context.lineTo(a[j],a[j+1]);
     if(fill){context.closePath();context.fill()}
    }
    if(!fill)context.stroke();
   }
   context.restore();
  }
  return el;
 }});
 new grid({pane:'streets',minZoom:10,maxNativeZoom:15,keepBuffer:1,noWrap:true,updateWhenIdle:true}).addTo(map);
 online=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{pane:'streets',maxZoom:18,noWrap:true,keepBuffer:1,updateWhenIdle:true});
 let alerted=0;
 online.on('tileerror',()=>{if(street&&Date.now()-alerted>20000){notify('Нет доступа к уличной карте. Офлайн-слой сохранён.');alerted=Date.now()}});
 labels=L.layerGroup().addTo(map);markers=L.layerGroup().addTo(map);
 map.on('moveend',()=>{if(page==='map'){rail();draw()}});
 map.on('click',()=>{$('query').blur()});
 $('controls').innerHTML=[['layers','Слои карты'],['plus','Приблизить'],['minus','Отдалить'],['target','Показать всю выборку']].map(([k,t])=>`<button data-do="${k}" aria-label="${t}">${ico(k)}</button>`).join('');
}
const districts=[
 [55.773,37.64,'Мещанский'],[55.7626,37.599,'Тверской'],[55.7515,37.591,'Арбат'],[55.746,37.636,'Таганский'],[55.739,37.617,'Якиманка'],[55.73,37.638,'Замоскворечье'],[55.76,37.655,'Басманный'],[55.765,37.57,'Пресненский'],[55.734,37.574,'Хамовники'],[55.747,37.618,'Москва-река'],[55.769,37.612,'Садовое кольцо'],[55.7576,37.63,'Китай-город'],[55.741,37.604,'Болотный о-в'],[59.944,30.284,'Васильевский'],[59.924,30.303,'Адмиралтейский'],[59.959,30.315,'Петроградский'],[59.925,30.355,'Центральный'],[59.945,30.331,'Нева']];
function draw(){
 if(!map||page!=='map')return;
 labels.clearLayers();markers.clearLayers();
 const z=map.getZoom(),b=map.getBounds().pad(.1);
 const used=[];
 function label(ll,txt,cl='',dy=0){
  if(street||!b.contains(ll))return;
  const p=map.latLngToContainerPoint(ll);p.y+=dy;
  const w=txt.length*3.4+5;
  if(p.x<w||p.x>innerWidth-w)return;
  if(z>10&&clusters.some(c=>Math.abs(p.x-c.p.x)<w+12&&Math.abs(p.y-c.p.y)<17))return;
  if(used.some(it=>Math.abs(it.x-p.x)<it.w+w&&Math.abs(it.y-p.y)<22))return;
  used.push({x:p.x,y:p.y,w});
  L.marker(ll,{pane:'names',keyboard:false,interactive:false,icon:L.divIcon({className:'',iconSize:[0,0],html:`<span class="geoLabel ${cl}" style="top:${dy}px">${safe(txt)}</span>`})}).addTo(labels);
 }
 const clusters=[];
 for(const r of visible){
  if(!b.contains(r.geo))continue;
  const p=map.latLngToContainerPoint(r.geo);
  const c=clusters.find(q=>q.p.distanceTo(p)<(z<10?40:43));
  if(c)c.items.push(r);else clusters.push({p,items:[r]});
 }
 clusters.sort((a,b)=>a.items.includes(active)-b.items.includes(active));
 for(const c of clusters){
  const rs=c.items,isActive=rs.includes(active),r=isActive?active:rs[0],n=rs.length;
  const type=rs.every(a=>a.kind==='а')?'ref':rs.every(a=>a.kind==='д')?'story':'';
  const big=isActive&&(z>=10||n===1||previewGroup.includes(r));
  const title=big?r.title:n>1?fmt(n)+' мест':r.place;
  let html=big?`<span class="pinLabel">${safe(r.title)}${n>1?' · +'+(n-1):''}</span><span class="pin">${ico('play',22,true)}</span>`:`<span class="${n>1?'group':'dot'} ${type}">${n>1?fmt(n):ico('play',11,true)}</span>`;
  const marker=L.marker(r.geo,{title,alt:title,zIndexOffset:big?2000:0,icon:L.divIcon({html:`<div style="position:relative;left:20px;top:20px">${html}</div>`,className:'spot',iconSize:[40,40]})}).addTo(markers);
  marker.getElement().setAttribute('aria-label',title);
  marker.getElement().dataset.scene=r.id;
  marker.getElement().setAttribute('aria-pressed',String(isActive));
  marker.on('click',()=>previewPin(r,rs));
  if(z<11&&(z>3||n===1||n>25))label(r.geo,n>25&&z<=3?'Москва':r.city,'',26);
 }
 if(z>=11.5)districts.forEach(([y,x,t])=>label([y,x],t,['Москва-река','Нева'].includes(t)?'water':'district'));
 if(z>=3&&z<9)[[55.75,37.62,'Москва'],[59.94,30.31,'Санкт-Петербург'],[56.84,60.6,'Екатеринбург'],[55.03,82.92,'Новосибирск'],[52.28,104.3,'Иркутск'],[62.03,129.73,'Якутск'],[43.12,131.88,'Владивосток'],[55.79,49.12,'Казань'],[68.97,33.08,'Мурманск'],[48.71,44.51,'Волгоград'],[56,92.89,'Красноярск']].forEach(([y,x,t])=>label([y,x],t));
}
function modal(name,body){
 currentModal=name;$('shade').hidden=false;$('sheet').innerHTML=body;
 $('sheet').scrollTop=0;$('sheet').focus({preventScroll:true});
 $('stage').setAttribute('inert','');$('tabs').setAttribute('inert','');
}
function close(){currentModal='';$('shade').hidden=true;$('stage').removeAttribute('inert');$('tabs').removeAttribute('inert');$('sheet').innerHTML=''}
const topbar=t=>`<div class="top between"><h2>${safe(t)}</h2><button class="close" data-do="close" aria-label="Закрыть">${ico('close')}</button></div>`;
const href=(url,s,sub='')=>`<a class="link" href="${safe(url)}"><span>${safe(s)}${sub?`<small>${safe(sub)}</small>`:''}</span>${ico('arrow',18)}</a>`;
let groupRows=[];
function group(rs){
 groupRows=rs;
 modal('group',topbar('Рядом на карте · '+rs.length)+`<div class="pad"><button class="textBtn" data-do="closer">${ico('target',18)} Приблизить места</button><div class="grid" style="margin-top:12px">${rs.slice(0,36).map(card).join('')}</div>${rs.length>36?'<button class="more textBtn" data-do="groupMore">Показать остальные</button>':''}</div>`)
}

let selected, previousGroup=false, groupY=0;
function gallery(r){
 const slides=[];
 if(r.frame)slides.push([r.frame,r.frameLabel||'Кадр']);
 if(r.img)slides.push([r.img,r.view||(!r.time?'Город':'Место')]);
 return slides;
}
function setSlide(i){
 const [id,label]=gallery(selected)[i];
 const photo=$('heroImage');
 $('expandPhoto').hidden=false;
 photo.src=localAsset('photos/'+id+'.jpg');
 photo.alt=label+' · '+selected.title+' · '+selected.city;
 $('expandPhoto').setAttribute('aria-label','Увеличить изображение. '+photo.alt);
 document.querySelectorAll('.mediaSwitch button').forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)));
}
function zoomPhoto(){
 const img=$('heroImage');
 $('viewer').innerHTML=`<button data-do="unzoom" aria-label="Закрыть изображение"><img src="${img.src}" alt="${safe(img.alt)}"><span class="round">${ico('close')}</span></button>`;
 $('viewer').hidden=false;
 $('shade').setAttribute('inert','');
 $('viewer').firstElementChild.focus({preventScroll:true});
}
function detail(r){
 if(currentModal==='group'){previousGroup=true;groupY=$('sheet').scrollTop}
 else if(currentModal!=='detail'&&currentModal!=='edit')previousGroup=false;
 selected=r;
 const [lat,lon]=r.geo,pt=lat.toFixed(5)+', '+lon.toFixed(5);
 const book=r.ref==='book';
 const src=book?'World Film Locations: Moscow':r.sub?'Субтитры · Subtitle Cat':r.time?'Ext.Street':'Кинокарта · Кино-Театр.Ру';
 const slides=gallery(r);
 const archiveImage=!!r.placeID&&!r.frame;
 const media=slides.length||archiveImage?`<button id="expandPhoto" data-do="zoom" hidden><img id="heroImage" alt=""><span class="maxPhoto">${ico('expand',18)}</span></button>`:'';
 const picker=slides.length>1?`<div class="mediaSwitch">${slides.map((slide,i)=>`<button data-do="slide" data-val="${i}">${slide[1]}</button>`).join('')}</div>`:'';
 const imageRefs=slides.map(([id,label])=>{
  const [url,author,license]=meta.photos[id];
  return href(url,label+' · '+author,license);
 }).join('');
 const cover=meta.covers[r.poster];
 const ref=r.time?meta.sources[r.ref]:'https://spec.kino-teatr.ru/kinokarta/map/'+r.placeID+'/';
 const kp='https://www.kinopoisk.ru/index.php?kp_query='+encodeURIComponent(key(r));
 const nearby=all.filter(a=>a!==r&&a.year===r.year&&norm(a.title)===norm(r.title)&&(f.extra||a.time||!r.time||personal[a.id])).sort((a,b)=>(a.time||'z').localeCompare(b.time||'z'));
 const oscar=r.winner?'Победа':awards[r.title]||(!r.time&&!r.plot?'Нет сведений':'Без победы');
 const rows=[['Страна',r.country],['Жанр',r.genre],['Режиссёр',r.director],['В ролях',r.cast],['Лучший фильм',oscar],['Другой «Оскар»',otherWins[r.title]]];
 const srcDesc=book?'Intellect, ISBN 9781783201969. Интервал всей сцены.':r.sub?'Время реплики или титра в одной из версий. Ссылка ведёт на страницу субтитров.':r.time?'Отметка сцены по справочнику кинолокаций.':'Архивная запись. Место и название сопоставлены автоматически.';
 const locSource=({brat:'https://www.mapap.ru/brat/',18:'https://spec.kino-teatr.ru/kinokarta/map/23/',11:'https://vlesah.com/article/teriberka-posle-leviafana',27:'https://kinotravel.ru/po-mestam-syomok-filmov/mesta-syomok-ironii-novyj.html',1:'https://www.movie-locations.com/movies/c/Cast-Away-2000.php',5:'https://www.movie-locations.com/movies/g/Goldeneye.php',4:'https://movie-locations.com/movies/j/Jack-Ryan-Shadow-Recruit.php'})[r.ref];
 modal('detail',`<div class="hero">${media}<div class="between"><button class="round" data-do="close" aria-label="Закрыть">${ico('close')}</button>${heart(r.id,'round')}</div><h1>${safe(r.title)}</h1></div>
 <div class="pad">
 ${archiveImage?`<div id="archiveState" class="small" role="status">Загружаем фото из «Кинокарты»…</div>`:''}
 ${!archiveImage&&slides.length===1&&r.view?`<p class="small captionPic">На фото · ${r.view==='Район'?'район съёмок':'общий вид города'}</p>`:''}
 <div class="between infoLine"><div class="badge ${r.kind==='д'?'story':''}">${r.year} · <b>${kindName[r.kind]}</b></div>${picker}</div>
 ${r.original?`<p class="small">${safe(r.original)}</p>`:''}
 <div class="timeline">${timeTag(r,true)}<h2>${safe(r.place)}</h2><p class="small">${safe(r.city)} · ${pt}</p>
 <p>${safe(r.note||'Для этого места пока нет описания сцены. Время можно добавить после просмотра.')}</p>
 <p class="small">${personal[r.id]?'Ваша отметка на этом устройстве.'+(r.time?' В каталоге '+r.time+'.':''):book?'Интервал эпизода. Место может появляться на несколько секунд.':r.sub?'≈ Ориентир по субтитрам. В другой версии время может отличаться.':r.time?'Монтаж и заставки могут сдвигать время.':'Запись из архива без опубликованного времени.'}</p>
 <button class="textBtn" data-do="edit">${ico('pen',15)} ${personal[r.id]?'Изменить отметку':'Свой таймкод'}</button></div>
 <div class="actions"><button class="primary" data-do="locate">${ico('map',18)} На карте</button><a class="secondary" href="https://yandex.ru/maps/?pt=${lon},${lat}&amp;z=16&amp;l=map">Яндекс Карты ${ico('arrow',17)}</a></div>
 <h3>О фильме</h3>${r.plot?'<p>'+safe(r.plot)+'</p>':''}<dl>${rows.filter(v=>v[1]).map(([a,b])=>`<dt>${a}</dt><dd>${safe(b)}</dd>`).join('')}</dl>
 ${href(kp,'Найти на Кинопоиске','Сюжет, рейтинг, трейлер и актёры')}
 ${nearby.length?`<h3>Другие места фильма</h3>${nearby.map(a=>`<button class="link" data-do="detail" data-val="${a.id}"><span>${safe(a.place)}<small>${safe(a.city)} · ${safe(personal[a.id]||a.time||'Архив')}</small></span>${ico('next',16)}</button>`).join('')}`:''}
 <h3>Источники</h3>${href(ref,src,srcDesc)}${locSource?href(locSource,'Где снимали эпизод'):''}
 ${imageRefs}${cover?href(cover[0],'Постер фильма',new URL(cover[0]).hostname):''}</div>`);
 if(slides.length)setSlide(0);
 if(archiveImage){
  const photo=$('heroImage'),status=$('archiveState'),expand=$('expandPhoto');
  if(demo){
   demoApi.archivePhoto(r).then(picture=>{
    if(!status.isConnected)return;
    status.textContent=picture?picture.caption:'Деморежим. Для этого места пока нет фотографии.';
    if(picture){photo.src=picture.url;expand.hidden=false}
   });
   return;
  }
  const remote=new Image();
  remote.onload=()=>{
   if(!photo.isConnected)return;
   photo.src=remote.src;photo.alt=r.place+' · '+r.city;
   expand.hidden=false;expand.setAttribute('aria-label','Увеличить фото из архива');
   status.textContent='Фото из «Кинокарты»';
  };
  remote.onerror=()=>{
   if(!status.isConnected)return;
   status.innerHTML=href(ref,'Открыть фото на сайте «Кинокарты»',slides.length?'Сейчас показан общий вид города':'Снимок недоступен в приложении');
  };
  remote.src='archive/'+r.placeID+'.jpg';
 }
}
function edit(){
 const r=selected;
 modal('edit',topbar('Свой таймкод')+`<div class="pad"><h3>${safe(r.title)}</h3><p>${safe(r.place)}</p><input class="lineInput" id="stamp" placeholder="ЧЧ:ММ:СС" maxlength="8" value="${safe(personal[r.id]||r.time||'')}"><p class="small" id="hint">Введите часы, минуты и секунды, например 01:23:45. Можно указать только минуты и секунды.</p>${personal[r.id]?'<button class="textBtn" data-do="removeTime">Удалить мою отметку</button>':''}</div><div class="foot"><button class="primary" data-do="saveTime">Сохранить на устройстве</button></div>`)
}
function setTime(clear){
 let s=$('stamp').value.trim();
 if(clear)delete personal[selected.id];
 else{
  if(!/^(?:\d{1,2}:)?[0-5]?\d:[0-5]\d$/.test(s)){
   $('hint').textContent='Проверьте время. Подходит, например, 12:45 или 01:12:45.';$('hint').style.color='#ffc391';return;
  }
  let v=s.split(':');if(v.length===2)v.unshift('0');personal[selected.id]=v.map(x=>x.padStart(2,'0')).join(':');
 }
 write('myTimes',personal);render();detail(selected);notify(clear?'Отметка удалена':'Таймкод сохранён')
}
function choices(k,values,any='Все'){
 return `<div class="choice">${['',...values].map(v=>`<button class="selectable ${draft[k]===v?'on':''}" data-do="pick" data-key="${k}" data-val="${safe(v)}">${safe(v||any)}</button>`).join('')}</div>`;
}
const dropdown=(k,options,hint,sel)=>`<select aria-label="${hint}" id="${k}"><option value="">${hint}</option>${options.map(v=>`<option ${v===sel?'selected':''} value="${safe(v)}">${safe(v)}</option>`).join('')}</select>`;
function switchBtn(k,s,on){return `<button data-do="${k}" class="switch ${on?'on':''}" role="switch" aria-checked="${on}">${s}<i></i></button>`}
function filter(target=''){
 const values=draft.extra||page==='saved'?all:timed;
 const cities=unique(values.map(a=>a.city)).sort((a,b)=>a.localeCompare(b,'ru'));
 const years=unique(all.map(a=>a.year)).sort((a,b)=>b-a);
 const countries=unique(values.flatMap(a=>a.country.split(', '))).filter(s=>!['Россия','США','СССР'].includes(s)).sort();
 const section=(k,t,body)=>`<section id="block-${k}" style="margin-top:19px;scroll-margin-top:70px"><h3 style="margin-bottom:10px">${t}</h3>${body}</section>`;
 const scroll=$('sheet').scrollTop;
 modal('filter',topbar('Фильтры')+`<div class="pad">
 ${switchBtn('draftExtra','Добавить места без таймкода',draft.extra)}<div class="muted">Архив · ${fmt(all.length-timed.length)} мест из «Кинокарты», включая телепроекты. В избранном они видны всегда.</div>
 ${section('year','Год выпуска',`${dropdown('exact',years,'Один год',draft.from===draft.to?draft.from:0)}<div class="fields" style="margin-top:9px">${dropdown('from',years,'От',draft.from)}<span style="flex:0">—</span>${dropdown('to',years,'До',draft.to)}</div><p class="small">Выберите один год или укажите диапазон.</p>`)}
 ${section('country','Страна производства',choices('country',['Россия','СССР','США'])+`<div style="margin-top:8px">${dropdown('country',countries,'Другие страны копродукции',draft.country)}</div>`)}
 ${section('award','Оскар · Лучший фильм',choices('award',['Победа','Без победы','Номинация','Другие награды'])+'<p class="small">«Другие награды» показывают известные победы в остальных категориях. Пока среди фильмов подборки нет победителей в главной номинации.</p>')}
 ${section('city','Город или район',dropdown('city',cities,'Вся Россия',draft.city))}
 ${section('kind','Тип места',choices('kind',['Съёмки','Сюжет','Мои отметки']))}
 ${section('genre','Жанр',choices('genre',unique(timed.map(r=>r.genre)).sort()))}
 <p class="small">Полные сведения о жанре и наградах доступны для основной подборки.</p></div>
 <div class="foot"><button class="secondary" data-do="resetDraft">Сбросить</button><button class="primary" id="apply" data-do="apply"></button></div>`);
 if(target&&$('block-'+target))$('block-'+target).scrollIntoView({block:'start'});else $('sheet').scrollTop=target==='first'?0:scroll;
 refreshDraft()
}
function refreshDraft(){
 const wrong=draft.to&&draft.from>draft.to;
 $('apply').disabled=!!wrong;
 $('apply').textContent=wrong?'Проверьте годы':'Показать · '+fmt(match(all,draft).length)
}
function layers(){
 modal('layers',topbar('Карта')+`<div class="pad">${switchBtn('street','Подробные улицы онлайн',street)}
 <div class="muted">Загружаются тайлы OpenStreetMap для видимой области. Без интернета доступны обзор России, точки и схемы улиц у большинства основных меток.</div>
 <h3>Перейти к месту</h3>${[['home','Москва'],['spb','Санкт-Петербург'],['country','Обзор России']].map(([k,t])=>`<button class="link" data-do="jump" data-val="${k}">${t}${ico('next',16)}</button>`).join('')}
 <h3>Условные обозначения</h3><p class="small"><b style="color:var(--accent)">●</b> Съёмки или группа разных мест<br><b style="color:#fbb97b">●</b> Место действия по сюжету<br><b style="color:#94dafe">●</b> Архив без опубликованного времени</p>
 <p class="small">Большая метка показывает выбранное место. Число внутри круга означает количество записей рядом.</p>
 ${switchBtn('extra','Показать архив',f.extra)}<p class="small">${demo?'В деморежиме доступны только локальные иллюстрации.':'Фото архивных мест загружаются с сайта «Кинокарты».'}</p></div>`)
}
let serviceRequest=0,previousFocus;
function dismissService(){
 serviceRequest++;
 $('servicePanel').hidden=true;
 $('servicePanel').replaceChildren();
 $('shade').removeAttribute('inert');
 if(!currentModal){$('stage').removeAttribute('inert');$('tabs').removeAttribute('inert')}
 if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
}
function servicePanel(title,content,buttons=''){
 const panel=$('servicePanel');
 if(panel.hidden)previousFocus=document.activeElement;
 ['stage','tabs','shade'].forEach(id=>$(id).setAttribute('inert',''));
 panel.hidden=false;
 panel.innerHTML=`<section><small>КиноАтлас · Деморежим</small><h2>${safe(title)}</h2><p>${safe(content)}</p>${buttons}<button class="textBtn" data-do="dismiss">Закрыть</button></section>`;
 panel.querySelector('button').focus({preventScroll:true});
}
async function requestCatalog(state){
 const token=++serviceRequest;
 servicePanel('Загружаем каталог','Запрашиваем список фильмов и мест…');
 const retry='<button class="primary" data-do="simulate" data-val="ok">Повторить</button>';
 try{
  const result=await demoApi.catalog(state);
  if(token!==serviceRequest)return;
  if(!result.scenes.length){servicePanel('Каталог пуст','Сервис пока не вернул ни одной сцены.',retry);return}
  dismissService();close();page='catalog';catalogMode='films';reset();notify('Каталог загружен');
 }catch{
  if(token===serviceRequest)servicePanel('Не удалось загрузить каталог','Сервис временно недоступен. Избранное и ваши отметки сохранены.',retry);
 }
}
function demoInfo(){
 return `<h3>Режим работы</h3>${offlinePack?'<p>Кликабельный прототип · деморежим</p>':switchBtn('demo','Деморежим',demo)}
 <p class="small">${demo?'Приложение берёт данные из локальной копии и имитирует ответы сервисов. Интернет не нужен. Выберите ответ каталога для проверки.':'Основной каталог доступен без сети. Ссылки открываются в браузере, архив загружает фотографии с сайта «Кинокарты».'}</p>
 ${demo?'<div class="simulate"><button data-do="simulate" data-val="ok">Загрузить каталог</button><button data-do="simulate" data-val="empty">Пустой ответ</button><button data-do="simulate" data-val="error">Ошибка сервиса</button></div>':''}`;
}
function about(){
 modal('about',topbar('О КиноАтласе')+`<div class="pad">
 <h3>${count(timed)} фильма · ${timed.length} сцен</h3>${demoInfo()}
 <p>Выберите метку на карте. Фильм появится первым в ленте «В кадре». Нажмите на постер или название внизу, чтобы открыть описание. Кнопка «Рядом» показывает все места выбранной группы. Если есть кадр из фильма, переключайтесь между ним и фотографией. Нажмите на изображение, чтобы увеличить его. Листайте карточки вбок, чтобы выбрать другое место. Кнопка с прицелом покажет все найденные места.</p>
 <p>В основной подборке у каждой сцены есть время. Значок ≈ означает ориентир по субтитрам. Указанная реплика может прозвучать уже после появления места. Время зависит от монтажа, частоты кадров и заставок.</p>
 <p>Реальные съёмки и действие по сценарию разделены. Если адрес неизвестен, отмечен район или центр города. Координаты служат ориентиром.</p>
 <h3>Архив</h3><p>С дополнительным слоем доступны ${fmt(all.length)} записей. Архив составлен по открытым карточкам проекта «Кинокарта». Названия сопоставлены автоматически, ближайшие населённые пункты определены по координатам. Возможны ошибки, дубли и телепроекты. ${demo?'В деморежиме доступны только локальные иллюстрации.':'Фото архивных мест загружаются с сайта «Кинокарты».'}</p>
 <button class="textBtn" data-do="extra">${f.extra?'Выключить':'Включить'} архив ${ico('next',15)}</button>
 <h3>Данные и лицензии</h3><p class="small">Избранное и личные таймкоды остаются на устройстве. В обычном режиме ссылки открываются в браузере. Для работы основной карты не нужны ключи, геолокация или регистрация.</p>
 ${href('https://spec.kino-teatr.ru/kinokarta/','Кинокарта · Кино-Театр.Ру')+href(meta.sources.book,'World Film Locations: Moscow')+href('https://extstreet.com/','Ext.Street')+href('https://www.oscars.org/oscars/ceremonies','Американская киноакадемия')+href('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors · ODbL')+href('https://openfreemap.org/','OpenFreeMap · OpenMapTiles')+href('https://www.naturalearthdata.com/','Natural Earth · Public domain')+href('https://www.geonames.org/','GeoNames · CC BY 4.0')+href('https://leafletjs.com/','Leaflet · BSD 2-Clause')}
 <p class="small">Источники постеров, кадров и фотографий указаны в карточках. Для части сцен доступен общий вид города или района. Кадры иллюстрируют место и могут отличаться от момента по таймкоду. Полные сведения, лицензии Manrope и Leaflet есть в проекте. Версия 1.3.</p></div>`);
}

function goBack(){
 if(!$('servicePanel').hidden){dismissService();return true}
 if(!$('viewer').hidden){
  $('viewer').hidden=true;$('viewer').innerHTML='';$('shade').removeAttribute('inert');
  $('expandPhoto').focus({preventScroll:true});return true;
 }
 if(currentModal==='edit'){detail(selected);return true}
 if(currentModal==='detail'&&previousGroup){group(groupRows);$('sheet').scrollTop=groupY;return true}
 if(currentModal){close();return true}
 if(document.activeElement===$('query')){$('query').blur();return true}
 if(text){$('query').value=text='';render(true);return true}
 if(page!=='map'){page='map';render(true);return true}
 if(Object.values(f).some(Boolean)){reset();return true}
 return false
}
function action(b){
 const k=b.dataset.do,v=b.dataset.val;
 switch(k){
 case 'dismiss':dismissService();break;
 case 'simulate':requestCatalog(v);break;
 case 'demo':
  if(offlinePack)break;
  demo=!demo;write('useDemo',demo);
  if(demo&&street){map.removeLayer(online);street=false;document.querySelector('#controls button').classList.remove('on');draw()}
  about();break;
 case 'slide':setSlide(Number(v));break;
 case 'zoom':zoomPhoto();break;
 case 'unzoom':goBack();break;
 case 'clear':text='';$('query').value='';render(true);break;
 case 'tab':
  if(v==='about'){about();return}
  if(v===page&&page==='map'){fit(visible);return}
  page=v;slice=36;render(v==='map'||v==='saved');$('list').scrollTop=0;break;
 case 'close':goBack();break;
 case 'reset':reset();break;
 case 'nom':f.award='Номинация';render(true);break;
 case 'filter':case 'city':draft={...f};filter(k==='city'?'city':v||'first');break;
 case 'pick':draft[b.dataset.key]=v;filter();break;
 case 'draftExtra':draft.extra=!draft.extra;if(!draft.extra&&draft.city&&!timed.some(r=>r.city===draft.city))draft.city='';filter();break;
 case 'resetDraft':draft=defaultF();filter('first');break;
 case 'apply':f={...draft};slice=36;close();render(true);break;
 case 'extra':f.extra=!f.extra;close();if(page==='saved')page='catalog';render(true);notify(f.extra?'Архив включён · голубые метки':'Только места с таймкодом');break;
 case 'detail':detail(db[v]);break;
 case 'locate':
  close();if(!match(all.filter(r=>r===selected)).length||page==='saved'){text=$('query').value='';f=defaultF()}
  if(!selected.time)f.extra=true;
  focus(selected);break;
 case 'save':
  if(fav.has(v))fav.delete(v);else fav.add(v);write('saved',[...fav]);
  document.querySelectorAll('[data-do="save"][data-val="'+v+'"]').forEach(el=>el.outerHTML=heart(v,el.classList.contains('round')?'round':'save'));
  if(page==='saved')render(false);
  notify(fav.has(v)?'Добавлено в избранное':'Удалено из избранного');break;
 case 'mode':catalogMode=v;slice=36;render(true);break;
 case 'more':slice+=48;render();break;
 case 'sort':
  modal('sort',topbar('Сортировка')+'<div class="pad">'+['По умолчанию','Сначала новые','Сначала старые','По алфавиту'].map(t=>`<button class="link" data-do="order" data-val="${t}">${t}${order===t?ico('tick'):''}</button>`).join('')+'</div>');break;
 case 'order':order=v;close();render(true);break;
 case 'layers':layers();break;
 case 'street':
  if(demo){servicePanel('Карта без интернета','В деморежиме доступны локальные схемы улиц. Для онлайн-карты отключите деморежим в Android-приложении.');break}
  street=!street;if(street)online.addTo(map);else map.removeLayer(online);
  document.querySelector('#controls button').classList.toggle('on',street);draw();close();break;
 case 'jump':
  close();if(v==='home')home();else if(v==='spb')map.setView([59.936,30.317],12.75,{animate:false});else fit([{geo:[43,19]},{geo:[74,180]}]);break;
 case 'plus':map.zoomIn(.75);break;
 case 'minus':map.zoomOut(.75);break;
 case 'target':if(visible.length)fit(visible);else home();break;
 case 'nearby':
  if(previewGroup.length)group(previewGroup.includes(active)?[active,...previewGroup.filter(r=>r!==active)]:previewGroup);
  break;
 case 'closer':close();active=groupRows[0];fit(groupRows);if(map.getZoom()>=13)map.setView(active.geo,Math.min(18,map.getZoom()+2));break;
 case 'groupMore':b.remove();$('sheet').querySelector('.grid').insertAdjacentHTML('beforeend',groupRows.slice(36).map(card).join(''));break;
 case 'edit':edit();break;
 case 'saveTime':setTime(false);break;
 case 'removeTime':setTime(true);break;
 }
}
async function init(){
 const source=demo?demoApi.catalog():Promise.all([get('scenes'),get('places')]).then(([scenes,places])=>({scenes,places}));
 const [{scenes,places:archive},credits,land,tiles]=await Promise.all([source,get('credits'),get('land'),get('roads')]);
 meta=credits;timed=scenes;
 const film=new Map(timed.map(r=>[norm(key(r)),r]));
 const cityPic={'Москва':'2','Санкт-Петербург':'27','Калининград':'28','Хабаровск':'30','Волгоград':'17','Приозерск':'7'};
 all=timed.concat(archive.map(([title,country,year,movie,place,city,lat,lng,placeID])=>{
  const twin=film.get(norm(title+' '+year))||{};
  return {id:'p'+placeID,poster:twin.poster||credits.archivePosters[movie],frame:credits.archiveFrames[placeID],title:twin.title||title,country:twin.country||country,year,place,city,geo:[lat,lng],img:cityPic[city],kind:'а',placeID,director:twin.director,genre:twin.genre,cast:twin.cast,plot:twin.plot,original:twin.original};
 }));
 all.forEach(r=>{
  r.sub=!!r.time&&(/^\d+$/.test(r.ref)||r.ref==='brat');
  r.index=norm([r.title,r.original,r.director,r.cast,r.city,r.place,r.year,r.genre,r.country].join(' '));
  db[r.id]=r
 });
 $('glass').innerHTML=ico('search',21);$('clear').innerHTML=ico('close',17);
 createMap(land,tiles);
 document.addEventListener('click',e=>{
  const anchor=e.target.closest('a[href]');
  if(demo&&anchor&&anchor.href.startsWith('https://')){
   e.preventDefault();
   const [label,context,info]=demoApi.preview(anchor,selected);
   servicePanel(label,context+' '+info);return;
  }
  if(e.target===$('servicePanel')){dismissService();return}
  if(e.target===$('shade')){goBack();return}
  const el=e.target.closest('button[data-do]');
  if(el){e.preventDefault();action(el)}
 });
 document.addEventListener('change',e=>{
  const id=e.target.id;if(currentModal!=='filter')return;
  if(id==='exact'){draft.from=draft.to=Number(e.target.value);filter();return}
  draft[id]=['to','from'].includes(id)?Number(e.target.value):e.target.value;
  if(id==='from'||id==='to')$('exact').value=draft.from===draft.to?String(draft.from):'';
  if(id==='country')filter();else refreshDraft()
 });
 $('query').addEventListener('input',e=>{text=e.target.value;slice=36;render(true)});
 $('query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.target.blur();if(visible.length===1)detail(visible[0]);else{page='catalog';render(true)}}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')goBack()});
 window.addEventListener('resize',()=>{if(page==='map'){map.invalidateSize(false);rail();draw()}});
 render();
}
init().catch(()=>{
 $('tray').innerHTML='<div class="empty" role="alert"><h3>Не удалось открыть каталог</h3><button class="textBtn" id="retryStart">Повторить</button></div>';
 $('retryStart').onclick=()=>location.reload();
});
