'use strict';
if(location.hostname.endsWith('.github.io')){
 location.replace('https://death-race.simpleocean16.chatgpt.site/attendance/');
}else if(top!==self){
 document.body.replaceChildren();
}else{
 const $=id=>document.getElementById(id);
 const el=(tag,text='',cls='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
 };
 const states=['Все','Присутствовал','Отписался','Без отписки','Уточнить'];
 const fold=name=>(name||'').trim().normalize('NFKC').toLowerCase();
 const reserve=p=>['рез','резерв','reserve','без отряда'].includes(fold(p.group));
 const eventTime=()=>$('day').value+' '+$('start').value;
 const complete=()=>$('tabComplete').checked&&$('absencesChecked').checked;
 let absenceVersion=null,key='',sha='',players=[],events=[],filter=0,busy=false,reading=false,day='',saved='',results=[];
 const manual=new Map(),shots=new Map(),names=new Map();
 const linkedAbsences=new Set(),card=$('absenceCard'),body=$('absenceBody');
 let detailRoster='',detailRequest=null;
 function clearDetail(){
  detailRequest?.abort();detailRequest=null;
  body.replaceChildren();$('absenceTitle').textContent='';
 }
 card.querySelector('.close').onclick=()=>card.close();
 card.onclose=clearDetail;
 window.addEventListener('pagehide',()=>{card.close();clearDetail()});
 function absenceNick(person){
  const button=el('button',person.nick,'absenceNick');
  button.type='button';button.title='Посмотреть причину и время отписки';
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-label','Отписка — '+person.nick);
  button.onclick=()=>openDetail(person);
  return button;
 }
 async function openDetail(person){
  if(!key||busy||card.open||!linkedAbsences.has(person.player_id))return;
  clearDetail();
  const controller=detailRequest=new AbortController();
  const params=new URLSearchParams({attendance:day,absence:person.player_id,version:absenceVersion,roster:detailRoster});
  $('absenceTitle').textContent=person.nick;
  body.textContent='Загружаю отписку…';card.showModal();
  const timer=setTimeout(()=>controller.abort(),20000);
  try{
   const response=await fetch('/api/roster?'+params,{headers:{Authorization:'Bearer '+key},
    cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
   if(detailRequest!==controller||!card.open)return;
   if(!response.ok){
    body.textContent=({401:'Проверь ключ доступа.',403:'Нет доступа к отписке.',
     404:'Не удалось однозначно определить автора. Проверь список отписок.',
     409:'Состав или отписки изменились. Закрой окно и нажми «Обновить».'})[response.status]||'Архив не ответил. Открой отписку ещё раз.';
    return;
   }
   const data=await response.json();
   if(detailRequest!==controller||!card.open)return;
   const fragment=document.createDocumentFragment();
   for(const entry of data.entries){
    const stamp=new Date(Date.parse(entry.created_at)+10800000).toISOString();
    const article=el('article');
    const time=el('time',stamp.slice(0,10).split('-').reverse().join('.')+' · '+stamp.slice(11,16)+' МСК');
    time.dateTime=entry.created_at;
    article.append(time,el('p',entry.reason));fragment.append(article);
   }
   body.replaceChildren(fragment);card.scrollTop=0;
  }catch{
   if(detailRequest===controller&&card.open)body.textContent='Не удалось загрузить отписку. Попробуй ещё раз.';
  }finally{clearTimeout(timer)}
 }
 const now=new Date(Date.now()+10800000).toISOString();
 $('day').value=day=now.slice(0,10);$('start').value=now.slice(11,16);
 $('access').disabled=false;
 function status(text,error=false){
  $('status').textContent=text;$('status').classList.toggle('error',error);
 }
 function lockInputs(){
  for(const id of ['day','access','reload','start','seen','excused','drop','tabComplete','absencesChecked']){
   $(id).disabled=busy||reading&&['day','access','reload','tabComplete','drop'].includes(id);
  }
  for(const btn of document.querySelectorAll('.remove'))btn.disabled=busy||reading;
  $('discordLinks').inert=busy;
  $('reload').hidden=!key;
  $('mode').textContent=key?'С ключом':'Без ключа';
  $('mode').classList.toggle('online',!!key);
  $('access').querySelector('span').textContent=key?'Закрыть доступ':'Открыть с ключом';
 }
 function clean(){
  card.close();clearDetail();detailRoster='';linkedAbsences.clear();$('manualList').open=false;$('manualList').querySelector('summary').textContent='Исправить список вручную';
  sha='';absenceVersion=null;players=[];events=[];filter=0;names.clear();manual.clear();saved='';
  $('excused').value='';$('absencesChecked').checked=false;
  $('discordLinks').replaceChildren();$('discordStatus').textContent='Выбери дату и открой состав с ключом.';
 }
 function resetTab(){
  $('tabComplete').checked=false;$('seen').value='';
  for(const url of shots.keys())URL.revokeObjectURL(url);
  shots.clear();$('thumbs').replaceChildren();$('preview').querySelector('img').removeAttribute('src');
  $('ocrStatus').textContent='Распознавание в браузере, скриншоты остаются на устройстве.';
 }
 async function request(secret,body){
  const res=await fetch('/api/roster?attendance='+encodeURIComponent(day),{
   method:body?'PUT':'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(60000),
   headers:{Authorization:'Bearer '+secret,...body&&{'Content-Type':'application/json'}},
   body:body?JSON.stringify(body):undefined
  });
  const errors={401:'Нет доступа. Проверь RACE.key.',403:'Нет доступа. Проверь RACE.key.',
   409:'Состав или отписки изменились, либо выход уже записан. Нажми «Обновить» и проверь отметки.',
   422:'Проверь время ГВ, статусы и подтверждение сверки.',429:'Слишком много запросов. Повтори позже.'};
  if(!res.ok)throw Error(errors[res.status]||'Архив не ответил. Повтори позже.');
  return await res.json();
 }
 function showAbsences(info={}){
  absenceVersion=info.version??null;
  const ids=new Set((info.matched||[]).map(m=>m.player_id));
  detailRoster=sha;
  const matches=players.filter(p=>ids.has(p.player_id));
  const nicks=matches.map(p=>p.nick);
  for(const person of matches){
   linkedAbsences.add(person.player_id);
   $('discordLinks').append(absenceNick(person));
  }
  $('excused').value=nicks.join('\n');
  const notes=[];
  if(absenceVersion!==null)notes.push(nicks.length?'Совпадений с составом — '+nicks.length+'.':'Совпадений с составом пока нет.');
  if(matches.length)notes.push('Нажми на ник, чтобы увидеть причину и время отписки.');
  if(!info.complete)notes.push(info.reason||'Проверь отписки вручную.');
  if(info.legacy&&absenceVersion!==null)notes.push('Проверь также старые сообщения в Discord до запуска формы.');
  $('discordStatus').textContent=notes.join(' ');
  for(const entry of info.review||[]){
   const line=el('span',(entry.nick||'Без ника')+' — '+entry.label,'reviewItem');
   $('discordLinks').append(line);
  }
 }
 async function load(secret){
  if(!day){status('Укажи дату ГВ.',true);return}
  busy=true;lockInputs();render();status('Загружаю состав и отписки…');
  try{
   const data=await request(secret);
   if(!Array.isArray(data.rows)||!data.sha)throw Error('Не удалось прочитать состав.');
   clean();key=secret;sha=data.sha;events=data.events||[];
   const order=new Map((data.squads||[]).map(({name},i)=>[name,i]));
   const rank=p=>reserve(p)?100000:(order.get(p.group)??99999);
   players=data.rows.filter(p=>fold(p.group)!=='вне состава').sort((a,b)=>
    rank(a)-rank(b)||a.group.localeCompare(b.group,'ru')||a.slot-b.slot);
   for(const p of players){
    for(const n of [fold(p.nick),fold(p.alias)].filter(Boolean)){
     if(!names.has(n))names.set(n,new Set());
     names.get(n).add(p.player_id);
    }
   }
   showAbsences(data.absences);
   status('Состав загружен. Укажи время начала ГВ по Москве и проверь отметки перед сохранением.');
  }catch(e){status(e.message,true)}
  finally{busy=false;render()}
 }
 $('access').onclick=()=>{
  if(!key){$('keyFile').click();return}
  key='';clean();resetTab();window.tabReader.close();render();status('Доступ закрыт. Чтобы снова открыть состав, выбери RACE.key.');
 };
 $('keyFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const secret=file.size<=100&&/\.key$/i.test(file.name)?(await file.text()).trim():'';
  if(!/^[a-f0-9]{64}$/.test(secret)){status('Выбери действующий файл RACE.key.',true);return}
  load(secret);
 };
 $('day').onchange=()=>{
  if(day===$('day').value)return;
  if((shots.size||$('seen').value||$('excused').value||manual.size)&&!confirm('При смене даты текущая сверка очистится. Продолжить?')){
   $('day').value=day;return;
  }
  day=$('day').value;clean();resetTab();render();if(key)load(key);
 };
 $('start').oninput=()=>{$('absencesChecked').checked=false;render()};
 $('reload').onclick=()=>{
  if(($('excused').value||manual.size)&&!confirm('Обновить отписки и сбросить ручные отметки? Список из таба сохранится.'))return;
  load(key);
 };

 // Exact matches are distinct from lookalikes. Only the former can establish attendance.
 function skeleton(word){
  const lookalikes={'а':'a','в':'b','е':'e','к':'k','м':'m','н':'h','о':'o','р':'p','с':'c','т':'t','у':'y','х':'x','0':'o','1':'l','i':'l'};
  return word.replace(/[_. -]/g,'').replace(/[авекмнорстух01i]/g,ch=>lookalikes[ch]);
 }
 function near(a,b){
  if(a===b)return true;
  if(Math.abs(a.length-b.length)>1||Math.max(a.length,b.length)<4)return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  return a.slice(i+Number(a.length>=b.length))===b.slice(i+Number(b.length>=a.length));
 }
 function match(text){
  const words=new Set();
  for(const line of fold(text).split(/[\n,;]+/)){
   const raw=line.replace(/\[[^\]]+\]/g,' ').trim();
   if(names.has(raw)){words.add(raw);continue}
   for(const token of raw.match(/[\p{L}\p{N}_.-]+/gu)||[])words.add(token);
   if(raw.includes(' ')&&raw.length<=36)words.add(raw);
  }
  const exact=new Set(),doubt=new Set(),unknown=[];
  for(const word of words){
   const ids=names.get(word);
   if(ids){for(const id of ids)(ids.size===1?exact:doubt).add(id)}
   else if(/\p{L}/u.test(word))unknown.push(skeleton(word));
  }
  for(const [name,ids] of names){
   const shaped=skeleton(name);
   if(shaped&&unknown.some(word=>near(word,shaped)))for(const id of ids)doubt.add(id);
  }
  return {exact,doubt};
 }
 function calculate(){
  const tab=match($('seen').value),messages=match($('excused').value);
  return players.map(p=>{
   const id=p.player_id;
   let auto=4,reason='Сверка не завершена';
   if(tab.exact.has(id)){auto=1;reason='Есть в табе'}
   else if(tab.doubt.has(id)){reason='Похожий ник в табе'}
   else if(reserve(p)){reason='Резерв'}
   else if(messages.exact.has(id)){auto=2;reason='Есть отписка'}
   else if(messages.doubt.has(id)){reason='Проверь ник в отписке'}
   else if(complete()){auto=3;reason='Нет в табе и отписках'}
   if(manual.get(id)===3&&!complete())manual.delete(id);
   return {p,auto,state:manual.get(id)||auto,reason:manual.has(id)?'Вручную':reason};
  });
 }
 function entries(){
  return results.filter(r=>!reserve(r.p)||r.state===1).map(r=>({player_id:r.p.player_id,status:states[r.state]}));
 }
 function row({p,state,auto,reason}){
  const item=el('div','','player state'+state),who=el('div','','who'),select=el('select');
  who.append(linkedAbsences.has(p.player_id)?absenceNick(p):el('strong',p.nick),el('small',reason));
  select.setAttribute('aria-label','Статус игрока '+p.nick);select.disabled=busy;
  select.add(new Option('Авто · '+states[auto],'0'));
  for(const i of reserve(p)?[1,4]:[1,2,3,4]){
   const op=new Option(states[i],String(i));op.disabled=i===3&&!complete();select.add(op);
  }
  select.value=String(manual.get(p.player_id)||state);
  select.onchange=()=>{
   if(+select.value)manual.set(p.player_id,+select.value);else manual.delete(p.player_id);
   render();
  };
  item.append(who,select);return item;
 }
 states.forEach((s,i)=>{
  const button=el('button','','state'+i);
  button.append(el('strong','0'),el('span',s));
  button.onclick=()=>{filter=i;render();$('list').scrollTop=0};
  $('filters').append(button);
 });
 function render(){
  lockInputs();
  if(!$('seen').value.trim())$('tabComplete').checked=false;
  $('tabComplete').disabled||=!$('seen').value.trim();
  results=calculate();
  const counts=states.map((_,i)=>results.filter(r=>i===0||r.state===i).length);
  Array.from($('filters').children).forEach((btn,i)=>{
   btn.setAttribute('aria-pressed',String(filter===i));btn.firstChild.textContent=counts[i];
  });
  $('summary').textContent=complete()?'В резерве учитывается только присутствие.':'Чтобы отметить пропуски без отписки, подтверди обе проверки.';
  const list=$('list'),shown=results.filter(r=>!filter||r.state===filter);
  const frag=document.createDocumentFragment();
  if(!shown.length){
   const box=el('div','','empty');
   box.append(el('strong',!key?'Открой состав отрядов':!players.length?'Состав пуст':'Таких отметок нет'),
    !key?'Нажми «Открыть с ключом» и выбери файл RACE.key.':!players.length?'Проверь состав в редакторе отрядов.':'Выбери другой фильтр.');
   frag.append(box);
  }
  let group;
  for(const r of shown){
   if(group!==r.p.group){group=r.p.group;frag.append(el('h3',group))}
   frag.append(row(r));
  }
  list.replaceChildren(frag);
  const stamp=eventTime(),duplicate=events.includes(stamp);
  $('eventStatus').textContent=saved===stamp?'Выход сохранён':duplicate?'Этот выход уже записан':'';
  $('csv').disabled=busy||reading||!entries().length||!$('start').validity.valid;
  $('save').disabled=$('csv').disabled||duplicate||!sha;
 }
 for(const id of ['seen','excused','tabComplete','absencesChecked']){
  $(id).oninput=()=>{
   if(id==='seen')$('tabComplete').checked=false;
   if(id==='excused'){$('absencesChecked').checked=false;$('manualList').querySelector('summary').textContent='Список изменён вручную'}
   render();
  };
 }
 $('save').onclick=async()=>{
  if($('save').disabled)return;
  const stamp=eventTime(),data=entries();
  const pending=data.filter(e=>e.status===states[4]).length;
  if(!confirm('Сохранить выход '+stamp+' МСК? Записей — '+data.length+', из них на уточнение — '+pending+'. Перезаписать выход на сайте нельзя.'))return;
  busy=true;render();status('Сохраняю посещаемость…');
  try{
   const result=await request(key,{sha,absenceVersion,event_msk:stamp,entries:data,tabComplete:$('tabComplete').checked,absencesChecked:$('absencesChecked').checked});
   if(!result.saved)throw Error('Архив не подтвердил запись.');
   events.push(stamp);saved=stamp;
   status('Сохранено в архиве — '+result.count+'. Для следующего выхода обнови состав.');
   sha='';
  }catch(e){
   status(e.message,true);busy=false;render();$('eventStatus').textContent=e.message;return;
  }
  busy=false;render();
 };
 $('csv').onclick=()=>{
  const quote=value=>'"'+String(value).replace(/^(?=\s*[=+@-])/,"'").replace(/"/g,'""')+'"';
  const lines=[['event_msk','player_id','group_at_event','status','nick']];
  for(const r of results)if(!reserve(r.p)||r.state===1)lines.push([eventTime(),r.p.player_id,r.p.group,states[r.state],r.p.nick]);
  const file=new Blob(['\ufeff'+lines.map(line=>line.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=el('a');a.href=URL.createObjectURL(file);a.download='RACE-'+eventTime().replace(/[: ]/g,'-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 function preview(file){
  const url=URL.createObjectURL(file),item=el('div'),image=el('img'),thumb=el('button','','thumb'),remove=el('button','×','remove');
  shots.set(url,'');image.src=url;image.alt='Открыть '+file.name;thumb.append(image);
  thumb.onclick=()=>{$('preview').querySelector('img').src=url;$('preview').showModal()};
  remove.setAttribute('aria-label','Убрать '+file.name);remove.disabled=true;
  remove.onclick=()=>{
   const text=shots.get(url);
   if(text&&$('seen').value.includes(text))$('seen').value=$('seen').value.replace(text,'').trim();
   else if(text)$('ocrStatus').textContent='Снимок удалён. Проверь отредактированный список ников.';
   item.remove();URL.revokeObjectURL(url);shots.delete(url);$('tabComplete').checked=false;render();
  };
  item.append(thumb,remove);$('thumbs').append(item);return url;
 }
 $('preview').querySelector('button').onclick=()=>$('preview').close();
 async function add(files){
  if(busy||reading)return;
  const items=Array.from(files);if(!items.length)return;
  reading=true;$('tabComplete').checked=false;render();
  const note=$('ocrStatus');let skipped=0,failed=0,empty=0;
  try{
   for(const file of items){
    if(shots.size>=6||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>12*1024*1024){skipped++;continue}
    const url=preview(file);
    try{
     note.textContent='Подготовка распознавания…';
     const text=await window.tabReader.read(file,n=>note.textContent='Распознаю снимок '+shots.size+' · '+n+'%');
     if(text){
      shots.set(url,text);
      $('seen').value=[$('seen').value.trim(),text].filter(Boolean).join('\n');render();
     }else empty++;
    }catch{failed++}
   }
   note.textContent=[skipped?'До 6 снимков PNG, JPG или WebP по 12 МБ. Пропущено — '+skipped+'.':'',
    failed?'Распознавание недоступно. Внеси ники вручную.':'',empty?'На снимке нет читаемого текста.':'',
    'Сверь список с табом и исправь ошибки.'].filter(Boolean).join(' ');
  }finally{reading=false;render()}
 }
 $('drop').onclick=()=>$('files').click();
 $('files').onchange=e=>{add(e.target.files);e.target.value=''};
 document.addEventListener('paste',e=>{
  if(e.clipboardData.files.length){e.preventDefault();add(e.clipboardData.files)}
 });
 document.ondragover=e=>{e.preventDefault();document.body.classList.add('dragging')};
 document.ondragleave=()=>document.body.classList.remove('dragging');
 document.ondrop=e=>{e.preventDefault();document.body.classList.remove('dragging');add(e.dataTransfer.files)};
 render();
}
