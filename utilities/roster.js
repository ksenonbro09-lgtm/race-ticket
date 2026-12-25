'use strict';
if(window.top!==window.self) { document.body.replaceChildren(); throw Error('Open in a separate tab'); }
const $=id=>document.getElementById(id);
const reserve='Без отряда',retired='Вне состава';
let squads=[],groups=[];
function snapshot(){return JSON.stringify({squads,rows})}
const fields={nick:'Ник',weapon:'Оружие',armor:'Броня',hp:'Приведа',speed:'Скорость'};
const editable=[...Object.keys(fields),'extra_weapon','extra_armor','hammer','alias','note','boost','extras'];
const gearKinds={weapon:'gun',armor:'armor',extra_weapon:'gun',extra_armor:'armor'};
const shownFields=()=>expanded?fields:{nick:fields.nick};
let expanded=false,horizontal=true,sourceTicket=null;
const endpoint='/api/roster';
const blank=()=>Object.fromEntries(editable.map(k=>[k,'']));
function identifier(n){return 'P'+String(n).padStart(4,'0')}
let key='',sha='',rows=[],baseline=snapshot(),busy=false,active='',dragged='',editing='',swapping='',conflict=false;
const past=[],future=[];
const dirty=()=>snapshot()!==baseline;
const at=(g,n)=>rows.find(p=>p.group===g&&p.slot===n);
const byId=id=>rows.find(p=>p.player_id===id);
const nextId=()=>identifier(1+Math.max(0,...rows.map(p=>Number(p.player_id.slice(1)))));
const maxSlot=g=>Math.max(0,...rows.filter(p=>p.group===g).map(p=>p.slot));
function freeSlot(g){let n=1;while(at(g,n))n++;return n}
function el(tag,cls='',text=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e}
function icon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 svg.setAttribute('class','ico');use.setAttribute('href','#'+name);svg.append(use);return svg;
}
function btn(label,cls,fn,symbol=''){
 const e=el('button',cls,symbol?'':label);e.type='button';e.title=label;e.setAttribute('aria-label',label);
 if(symbol)e.append(icon(symbol));e.onclick=fn;return e;
}
function warn(msg=''){$('warning').hidden=!msg;$('warning').textContent=msg}
function status(){
 const changed=dirty();
 if(!key||changed||busy)syncNotice();
 $('state').textContent=busy?'Связь с GitHub…':conflict?'Файл изменён':changed?(key?'Есть изменения':'Деморежим'):key?'Сохранено в GitHub':'Без сохранения';
 $('state').classList.toggle('changed',changed);
 $('save').disabled=busy||!key||conflict;
 $('undo').disabled=busy||!past.length;$('redo').disabled=busy||!future.length;
 $('refresh').disabled=busy;$('add').disabled=busy;$('access').disabled=busy;$('showPool').disabled=busy;$('showRetired').disabled=busy;
 $('import').disabled=busy;$('divider').disabled=busy;document.querySelector('.switches').inert=busy;
 $('list').inert=busy;$('teams').inert=busy;$('query').disabled=busy;
 $('total').textContent=rows.filter(p=>![reserve,retired].includes(p.group)).length;
 $('reserve').textContent=rows.filter(p=>p.group===reserve).length;
 $('mode').textContent=key?'GitHub подключён':'Деморежим';
 $('mode').classList.toggle('online',!!key);
 $('access').querySelector('span').textContent=key?'Закрыть состав':'Открыть с ключом';
 $('access').classList.toggle('primary',!key);
 $('demoHint').hidden=!!key;
}
function remember(prev){
 if(prev===snapshot())return;
 past.push(prev);if(past.length>80)past.shift();future.length=0;
 if(!conflict)warn();status();
}
function update(fn){const prev=snapshot();fn();packPositions();remember(prev);paint()}
function historyStep(src,dst){
 if(!src.length||busy)return;
 dst.push(snapshot());({rows,squads}=JSON.parse(src.pop()));if(!conflict)warn();paint();
}
function place(person,g,n){
 const other=at(g,n);
 if(other&&other!==person){other.group=person.group;other.slot=person.slot}
 person.group=g;person.slot=n;
}
function valid(list){
 const names=new Set();
 for(const p of list){
  const nick=p.nick.trim().toLowerCase();
  if(!nick)return 'Укажи ник каждого бойца.';
  if(names.has(nick))return 'Такой ник уже есть в таблице.';
  names.add(nick);
  for(const field of editable)if(/^\s*[=+@-]|[\u0000-\u001f\u007f]/.test(p[field]))return 'Проверь поля. Значение не может начинаться со знаков =, +, @ или −.';
 }
 return '';
}
function dropTarget(tr,g,n){
 tr.dataset.pos=n;tr.dataset.group=g;
 tr.ondragover=e=>{if(dragged){e.preventDefault();e.dataTransfer.dropEffect='move';tr.classList.add('drop')}};
 tr.ondragleave=e=>{if(!tr.contains(e.relatedTarget))tr.classList.remove('drop')};
 tr.ondrop=e=>{
  e.preventDefault();const player=byId(dragged);dragged='';
  if(player)update(()=>place(player,g,n));
 };
}
function dragSource(handle,tr,p){
 handle.draggable=true;handle.ondragstart=e=>{dragged=p.player_id;e.dataTransfer.setData('text/plain',dragged);e.dataTransfer.effectAllowed='move';tr.classList.add('moving')};
 handle.ondragend=()=>{dragged='';document.querySelectorAll('.drop,.moving').forEach(x=>x.classList.remove('drop','moving'))};
}
function makeRow(g,n,p){
 const tr=el('tr',p?'member':'empty');dropTarget(tr,g,n);
 const first=el('td','pos');tr.append(first);
 const slot=el('span','num',String(n).padStart(2,'0'));
 if(!p){
  first.append(slot);
  const td=el('td');td.colSpan=Object.keys(shownFields()).length+1;td.append(btn('+  Занять место','emptyAdd',()=>openCard(null,g,n)));tr.append(td);return tr;
 }
 const handle=btn('Переместить '+p.nick,'grip',()=>openCard(p));
 handle.textContent='';
 dragSource(handle,tr,p);
 first.append(handle,slot);tr.dataset.id=p.player_id;
 if(p.check){slot.classList.add('flagged');slot.title='Требуется сверка'}
 for(const [field,title] of Object.entries(shownFields())){
  const td=el('td',field),input=el('input');td.append(input);tr.append(td);
  input.value=p[field];input.placeholder='—';input.maxLength=field==='nick'?40:80;input.autocomplete='off';
  input.dataset.field=field;input.setAttribute('aria-label',title+' · '+g+' · '+n); input.title=input.value;
  if(gearKinds[field])window.bindRosterGear?.(input,gearKinds[field]);
  const commit=()=>{
    if(!tr.isConnected)return;
    const value=input.value.trim(),msg=validRow(p,field,value);
    if(msg){warn(msg);input.value=p[field];return}
    const prev=snapshot();input.title=input.value=p[field]=value;remember(prev);
  };
  input.oninput=()=>{
   if(key&&!busy&&!conflict){$('save').disabled=false;$('state').textContent='Есть изменения'}
   $('undo').disabled=false;
  };
  input.onblur=()=>{commit();status()};
  input.onpaste=e=>{
   const text=e.clipboardData.getData('text/plain').replace(/\r/g,'').replace(/\n$/,'');
   if(!/[\t\n]/.test(text))return;
   e.preventDefault();
   const cells=text.split('\n').map(line=>line.split('\t'));
   const keys=Object.keys(shownFields()).slice(Object.keys(shownFields()).indexOf(field));
   const copy=structuredClone(rows);
   for(const [i,line] of cells.entries()){
    const target=copy.find(r=>r.group===g&&r.slot===n+i);
    if(!target||line.length>keys.length||$('query').value){
     warn('Вставляй данные в занятые строки одного отряда без фильтра. Проверь число столбцов.');return;
    }
    for(const [j,value] of line.entries()){
     if(value.trim().length>(keys[j]==='nick'?40:80)){warn('В таблице есть слишком длинное значение.');return}
     target[keys[j]]=value.trim();
    }
   }
   const problem=valid(copy);if(problem){warn(problem);return}
   input.onblur=null;update(()=>{rows=copy});
  };
  input.onkeydown=e=>{
    if(e.defaultPrevented)return;
    if(e.key==='Escape'){input.value=p[field];input.blur();return}
    if(e.key==='Enter'||e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();commit();
      const column=[...$('list').querySelectorAll('input[data-field="'+field+'"]')];
      const next=column[column.indexOf(input)+(e.key==='ArrowUp'?-1:1)];
      if(next){next.focus();next.select()}else input.blur();
    }
  };
 }
 const end=el('td','actions');
 end.append(btn('Переместить или изменить '+p.nick,'edit',()=>openCard(p),'edit'));tr.append(end);
 return tr;
}
function validRow(p,field,value){return valid(rows.map(r=>r===p?{...r,[field]:value}:r))}
function paint(){
 groups=[...squads.map(s=>s.name),reserve,retired];
 if(!groups.includes(active))active='';
 status();
 const q=$('query').value.trim().toLowerCase();
 const old=$('teams').scrollLeft,scrollX=$('list').querySelector('.boardWrap')?.scrollLeft||0;
 $('teams').replaceChildren();$('list').replaceChildren();
 for(const g of ['',...squads.map(s=>s.name)]){
  const tab=btn(g||'Все','tab',()=>{active=g;paint();$('teams').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})});
  tab.setAttribute('aria-pressed',String(active===g));
  if(g)tab.append(el('small','',rows.filter(p=>p.group===g).length));
  $('teams').append(tab);
 }
 $('teams').scrollLeft=old;
 syncLayout();
 if($('teams').hidden===false&&active&&!isPool(active))$('teams').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 if(!isPool(active)&&!squads.length){$('list').append(createTile(true));return}
 if(horizontal&&!isPool(active)){
  drawBoard(q);const box=$('list').querySelector('.boardWrap');if(box)box.scrollLeft=scrollX;
  return
 }
 for(const g of groups){
  if(active?active!==g:isPool(g))continue;
  const all=rows.filter(p=>p.group===g);
  const matches=all.filter(p=>[p.player_id,...editable.map(k=>p[k])].join(' ').toLowerCase().includes(q));
  if(q&&!matches.length)continue;
  const section=el('section','panel squad'),heading=el('div','squadTitle'),h=el('h2','',g);
  const size=maxSlot(g);
  h.append(el('small','',q?matches.length+' из '+all.length:String(all.length)));
  heading.append(h);
  if(!isPool(g)){
   heading.style.borderLeftColor=teamColors(g);
   heading.append(btn('Настроить отряд '+g,'groupMove',()=>openSquad(g),'edit'));
  }
  const box=el('div','scroll'),table=el('table');table.setAttribute('aria-label',g);
  const head=table.createTHead().insertRow();
  for(const t of ['№',...Object.values(shownFields()),''])head.append(el('th','',t));
  const body=table.createTBody();
  for(let n=1;n<=size;n++){
   const p=at(g,n);
   if(q&&!matches.includes(p))continue;
   body.append(makeRow(g,n,p));
  }
  box.append(table);section.append(heading);if(size)section.append(box);
  if(!isPool(g))section.append(memberPlus(g));
  $('list').append(section);
 }
 if(!$('list').childElementCount)$('list').append(el('p','noResults','Ничего не найдено.'));
 if(!isPool(active)&&!q)$('list').append(createTile(false));
}
function choices(select,values){select.replaceChildren(...values.map(v=>new Option(v,v)))}
function destinations(preferred){
 const g=$('group').value;
 const len=Math.min(300,maxSlot(g)+1);
 const points=Array.from({length:len},(_,i)=>i+1).filter(n=>editing||!at(g,n));
 $('slot').replaceChildren(...points.map(n=>new Option(n+' · '+(at(g,n)?.nick||'Свободно'),n)));
 $('slot').value=preferred||freeSlot(g);describe();
}
function describe(){
 const other=at($('group').value,Number($('slot').value));
 $('destination').textContent=other&&other.player_id!==editing?'Обмен местами с '+other.nick:'';
}
function openCard(p,g,n,ticket=null,picking=false){
 if(busy)return;
 sourceTicket=ticket;
 editing=p?.player_id||'';
 $('caption').textContent=p&&!picking?'Карточка бойца · '+editing:'Добавить бойца';
 $('member').reset();$('problem').textContent='';
 const target=g||p?.group||(active&&active!==retired?active:groups[0]);
 choices($('group'),p&&!picking?groups:groups.slice(0,-1));
 $('group').value=target;
 destinations(n||(p?.group===target?p.slot:undefined));
 setupPicker(picking||(!p&&!ticket),picking?p:null);
 for(const k of editable)$('member').elements[k].value=p?.[k]||'';
 if(ticket)for(const k of editable)if(ticket[k])$('member').elements[k].value=ticket[k];
 $('linked').textContent=ticket?'Из тикета '+ticket.ticket_id+(p?' · обновление данных бойца':''):p?.ticket_id||'';
 cardMode(expanded||!!ticket);
 $('member').elements.check.checked=!!p?.check;
 $('bench').hidden=!p||p.group===reserve;$('retire').hidden=!p||p.group===retired;
 if(!$('card').open)$('card').showModal();$('member').elements.nick.focus();
}
$('group').onchange=()=>destinations();$('slot').onchange=describe;
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
$('bench').onclick=()=>{$('group').value=reserve;destinations()};
$('retire').onclick=()=>{$('group').value=retired;destinations()};
$('member').onsubmit=e=>{
 e.preventDefault();
 const existing=byId(editing),g=$('group').value,n=Number($('slot').value);
 const changes=Object.fromEntries(editable.map(k=>[k,e.target.elements[k].value.trim()]));
 changes.check=e.target.elements.check.checked?'1':'';
 if(sourceTicket){
  if(changes.nick.toLowerCase()!==sourceTicket.nick.toLowerCase()){$('problem').textContent='Для привязки укажи ник из тикета.';return}
  changes.ticket_id=sourceTicket.ticket_id;
 }
 const player={...(existing||{player_id:nextId(),ticket_id:'',role:''}),...changes};
 const message=valid([...rows.filter(r=>r!==existing),player]);
 if(message||!n||(!existing&&rows.length>=300)){$('problem').textContent=message||'Нет свободного места.';return}
 $('card').close();
 if(isPool(g)){if(!isPool(active))active='';else active=g}
 else if(isPool(active))active='';
 else if(active&&active!==g)active=g;
 $('query').value='';
 update(()=>{
  if(existing){place(existing,g,n);Object.assign(existing,changes)}
  else rows.push({...player,group:g,slot:n});
 });
 const target=$('list').querySelector('[data-id="'+player.player_id+'"]');
 target?.scrollIntoView({block:'nearest'});target?.classList.add('recent');
};
function openSwap(g){
 swapping=g;
 $('swapFrom').textContent=g+' обменяется всеми бойцами с выбранным отрядом. Номера мест сохранятся.';
 choices($('swapTo'),groups.filter(x=>x!==g&&!isPool(x)));$('swapDialog').showModal();
}
$('teamForm').onsubmit=e=>{
 e.preventDefault();const other=$('swapTo').value;
 $('swapDialog').close();
 update(()=>{for(const r of rows){if(r.group===swapping)r.group=other;else if(r.group===other)r.group=swapping}});
};
async function request(secret,body,query=''){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),50000);
 try{
  const res=await fetch(endpoint+query,{method:body?'PUT':'GET',headers:{Authorization:'Bearer '+secret,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:ctrl.signal,credentials:'omit',cache:'no-store',redirect:'error'});
  if(res.status===409){conflict=true;throw Error('Файл на GitHub уже изменился. Твои правки остались в таблице. Сверь изменения перед обновлением.')}
  if([401,403].includes(res.status))throw Error('Нет доступа. Выбери действующий файл RACE.key.');
  if(res.status===404&&query)throw Error('Тикет не найден среди принятых анкет. Проверь номер.');
  if(res.status===422)throw Error('Проверь названия отрядов, ники и места бойцов. Изменения не сохранены.');
  if(!res.ok)throw Error('Нет ответа от GitHub. Проверь подключение и повтори попытку.');
  return await res.json();
 }finally{clearTimeout(timer)}
}
function syncNotice(summary){
 const box=$('ticketSync');
 box.textContent='';box.hidden=!summary;
 if(!summary)return;
 const lines=['Состав сохранён. Тикетов в папках отрядов — '+summary.placed+'.'];
 if(summary.byNick)lines.push('По совпадению ника — '+summary.byNick+'.');
 if(summary.ambiguous.length)lines.push('Несколько совпадений у '+summary.ambiguous.join(', ')+'. Выбери заявку через «Из тикета».');
 if(summary.missing.length)lines.push('Нет оригинала PNG у '+summary.missing.join(', ')+'.');
 if(summary.conflicts.length)lines.push('Проверь файлы вручную — '+summary.conflicts.join(', ')+'.');
 box.textContent=lines.join(' ');
 box.classList.toggle('review',Boolean(summary.missing.length||summary.conflicts.length||summary.ambiguous.length));
}
function replace(data,secret){
 syncNotice();
 $('member').reset();$('pickPlayer').replaceChildren();$('group').replaceChildren();$('swapTo').replaceChildren();$('swapFrom').textContent='';$('squadForm').reset();$('squadPreview').textContent='';$('slot').replaceChildren();$('destination').textContent='';$('caption').textContent='Карточка бойца';
 editing='';dragged='';sourceTicket=null;clearTickets();$('linked').textContent='';
 rows=data.rows;squads=data.squads||[];key=secret;sha=data.sha;baseline=snapshot();
 conflict=false;past.length=0;future.length=0;active='';$('query').value='';
 warn();paint();
}
async function run(fn){
 if(busy)return;busy=true;warn();status();
 try{await fn()}catch(err){warn(err.name==='AbortError'||err instanceof TypeError?'Не удалось связаться с сервером. Проверь соединение и обнови данные.':err.message)}
 finally{busy=false;status()}
}
function discard(){return !dirty()||confirm('Отменить несохранённые изменения?')}
$('access').onclick=()=>{
 if(key){if(discard())replace({rows:[],squads:[],sha:''},'')}
 else $('keyFile').click();
};
$('keyFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file||!discard())return;
 await run(async()=>{
  if(file.size>100||!file.name.toLowerCase().endsWith('.key'))throw Error('Выбери файл RACE.key.');
  const secret=(await file.text()).trim();
  if(!/^[a-f0-9]{64}$/.test(secret))throw Error('Проверь формат файла RACE.key.');
  replace(await request(secret),secret);
 });
};
$('save').onclick=()=>{
 if(busy||!key||conflict)return;
 const problem=valid(rows);if(problem){warn(problem);return}
 run(async()=>{
  const saved=await request(key,{sha,rows,squads});
  sha=saved.sha;baseline=snapshot();
  past.length=0;future.length=0;paint();
  syncNotice(saved.ticketSync);
 });
};
$('refresh').onclick=()=>{
 if(!discard())return;
 if(!key){replace({rows:[],squads:[],sha:''},'');return}
 run(async()=>replace(await request(key),key));
};
$('query').oninput=paint;
$('undo').onclick=()=>historyStep(past,future);
$('redo').onclick=()=>historyStep(future,past);
$('add').onclick=()=>openCard(null,isPool(active)?groups[0]:active||groups[0]);
document.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey)||document.querySelector('dialog[open]'))return;
 if(e.code==='KeyS'){e.preventDefault();document.activeElement.blur();$('save').click()}
 if(e.target.tagName==='INPUT')return;
 if(e.code==='KeyZ'||e.code==='KeyY'){
  e.preventDefault();$(e.code==='KeyY'||e.shiftKey?'redo':'undo').click();
 }
});
window.addEventListener('beforeunload',event=>{
 if(key&&(dirty()||busy||document.activeElement?.dataset.field)){event.preventDefault();event.returnValue=true}
});
window.addEventListener('pagehide',()=>{
 if(key){document.querySelector('dialog[open]')?.close();replace({rows:[],squads:[],sha:''},'')}
});
document.addEventListener('DOMContentLoaded',paint,{once:true});
