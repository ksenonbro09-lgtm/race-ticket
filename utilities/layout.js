'use strict';
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));

function cardMode(full){
 pressed('quickCard',!full);pressed('fullCard',full);
 $('advancedFields').hidden=!full;
 $('slotLabel').hidden=!editing&&!full;
 $('groupLabel').classList.toggle('wide',$('slotLabel').hidden);
}
$('quickCard').onclick=()=>cardMode(false);
$('fullCard').onclick=()=>cardMode(true);
for(const [field,kind] of Object.entries(gearKinds))window.bindRosterGear?.($('member').elements[field],kind);

function syncLayout(){
 pressed('simple',!expanded);pressed('advanced',expanded);
 pressed('board',horizontal);pressed('vertical',!horizontal);
 document.body.classList.toggle('compact',!expanded);
 document.body.classList.toggle('across',horizontal);
 const pool=isPool(active),empty=!squads.length&&!pool;
 document.querySelector('.switches').hidden=empty;
 document.querySelector('.controls').hidden=empty&&!dirty()&&!future.length&&!past.length;
 $('teams').hidden=!squads.length;
 $('divider').hidden=empty||pool;
 $('tip').hidden=empty;
 $('tip').textContent=pool?'Открой карточку карандашом, чтобы выбрать отряд.':horizontal?'Нажми на название для настройки отряда. Перетащи ник на другого бойца для обмена или на плюс для перевода.':'Перетащи строку за точки слева или выбери место в карточке. Данные в ячейках можно менять прямо в таблице.';
 if(key&&!pool)$('tip').textContent+=' Чтобы добавить бойца из тикета, перетащи PNG на отряд.';
 $('showPool').hidden=!maxSlot(reserve)&&active!==reserve;
 $('showRetired').hidden=!maxSlot(retired)&&active!==retired;
 for(const [id,g] of [['showPool',reserve],['showRetired',retired]]){
   $(id).textContent=active===g?'← К отрядам':g+' · '+maxSlot(g);
 }
 $('add').hidden=$('import').hidden=!squads.length;
 $('query').parentElement.hidden=empty;
 $('export').hidden=pool;
 $('divider').setAttribute('aria-pressed',String(horizontal));
 $('divider').title=horizontal?'Потяни вниз или нажми для вертикального списка':'Потяни вверх или нажми для горизонтальной таблицы';
 $('export').disabled=!boardGroups().length;
}
function setView(across,full){
 if(busy)return;
 horizontal=across;expanded=full;paint();
}
$('simple').onclick=()=>setView(horizontal,false);
$('advanced').onclick=()=>setView(horizontal,true);
$('board').onclick=()=>setView(true,expanded);
$('vertical').onclick=()=>setView(false,expanded);
const divider=$('divider');
let startY=null,moved=false;
divider.onpointerdown=e=>{
 if(e.button!==0||startY!==null)return;
 divider.setPointerCapture(e.pointerId);startY=e.clientY;moved=false;
};
divider.onpointermove=e=>{
 if(startY===null||!divider.hasPointerCapture(e.pointerId))return;
 const dist=e.clientY-startY;
 if(Math.abs(dist)>10){
  moved=true;
  divider.classList.toggle('up',dist<0);divider.classList.toggle('down',dist>0);
 }
};
function endSlide(e){
 if(startY===null)return;
 const dy=e.clientY-startY;
 divider.classList.remove('up','down');startY=null;
 if(e.type==='pointerup'&&Math.abs(dy)>10){moved=true;setView(dy<0,expanded)}
}
divider.onpointerup=divider.onpointercancel=divider.onlostpointercapture=endSlide;
divider.onclick=e=>{if(!moved||!e.detail)setView(!horizontal,expanded);moved=false};
divider.onkeydown=e=>{
 if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setView(e.key==='ArrowUp',expanded)}
};
function listed(p,q){return p&&(!q||[p.player_id,...editable.map(k=>p[k])].join(' ').toLowerCase().includes(q))}
function boardGroups(){
 const q=$('query').value.trim().toLowerCase();
 return squads.map(s=>s.name).filter(g=>(!active||g===active)&&(!q||rows.some(p=>p.group===g&&listed(p,q))));
}
function drawBoard(q){
 const names=boardGroups();
 if(!names.length){$('list').append(el('p','noResults','В выбранных отрядах ничего не найдено.'));return}
 const box=el('div','boardWrap');
 for(const g of names){
  const column=el('section','squadColumn'),players=inGroup(g);
  column.setAttribute('aria-label',g);tint(column,teamColors(g));
  const head=btn('Настроить отряд '+g,'teamHead',()=>openSquad(g));
  head.replaceChildren(el('strong','',g),el('small','',players.length),icon('edit'));
  column.append(head);
  for(const p of players){
   if(!listed(p,q))continue;
   const cell=el('div','seat');
   dropTarget(cell,g,p.slot);cell.dataset.id=p.player_id;
   const item=btn(p.nick,'fighter',()=>openCard(p));
   const label=g+' · '+p.slot+' · '+p.nick;
   item.setAttribute('aria-label',label);item.title=label;
   dragSource(item,cell,p);
   if(expanded){
    const gear=[p.weapon,p.armor,[p.hp&&'Приведа '+p.hp,p.speed].filter(Boolean).join(' · ')].filter(Boolean);
    for(const line of gear)item.append(el('small','',line));
   }
   cell.append(item);column.append(cell);
  }
  column.append(memberPlus(g));box.append(column);
 }
 if(!q)box.append(createTile(false));
 $('list').append(box);
}

// The shared image is a separate nickname-only rendering, even in expanded mode.
$('export').onclick=()=>{
 const names=boardGroups(),q=$('query').value.trim().toLowerCase();if(!names.length)return;
 const count=Math.max(0,...names.map(maxSlot));
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const height=38,width=Math.max(260,Math.min(380,Math.floor(1820/names.length)));
 canvas.width=width*names.length+2;canvas.height=height*(count+1)+2;
 ctx.fillStyle='#111';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 20px "Segoe UI", Arial';
 names.forEach((g,i)=>{
  for(let n=0;n<=count;n++){
   const player=at(g,n);
   const name=n?(listed(player,q)?player.nick:''):g;
   ctx.fillStyle=n?teamColors(g):'#fafaf5';
   ctx.fillRect(1+i*width,1+n*height,width-1,height-1);
   ctx.fillStyle=n?ink(teamColors(g)):'#080b09';ctx.fillText(name,1+i*width+width/2,1+n*height+height/2,width-14);
  }
 });
 canvas.toBlob(blob=>{
  if(!blob){warn('Не удалось создать PNG.');return}
  const link=el('a');link.download='RACE-состав.png';link.href=URL.createObjectURL(blob);
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 },'image/png');
};
