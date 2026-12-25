'use strict';
const colors=['#ff302c','#4988ef','#ff7918','#ffc20a','#fa41ec','#40b265','#a98ee8','#ffffff','#cdcfc5'];
const teamColors=g=>colors[groups.indexOf(g)];
const headColor=g=>groups.indexOf(g)<4?'#ffffff':'#ffff18';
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
 $('tip').textContent=horizontal?'Перетащи ник на другое место или нажми на него, чтобы открыть карточку. Пустая ячейка добавляет бойца.':'Перетащи строку за точки слева или выбери место в карточке. Данные в ячейках можно менять прямо в таблице.';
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
 return groups.filter(g=>{
  if(active?active!==g:g===retired)return false;
  if(!active&&g==='Колл-отряд'&&!maxSlot(g))return false;
  return !q||rows.some(p=>p.group===g&&listed(p,q));
 });
}
function drawBoard(q){
 const names=boardGroups();
 if(!names.length){$('list').append(el('p','noResults','В выбранных отрядах ничего не найдено.'));return}
 const box=el('div','boardWrap'),table=el('table','rosterBoard');
 table.setAttribute('aria-label','Отряды по горизонтали');
 const head=table.createTHead().insertRow(),body=table.createTBody();
 for(const g of names){
  const cell=el('th','team'+groups.indexOf(g),g);cell.scope='col';
  if(g!==retired)cell.append(btn('Обменять состав · '+g,'exchange',()=>openSwap(g),'swap'));
  head.append(cell);
 }
 const height=Math.max(5,...names.map(maxSlot));
 for(let n=1;n<=height;n++){
  const row=body.insertRow();
  for(const g of names){
   const cell=row.insertCell(),p=at(g,n);
   cell.className='team'+groups.indexOf(g);
   if(p&&!listed(p,q)){cell.classList.add('filtered');continue}
   dropTarget(cell,g,n);
   const item=btn(p?p.nick:'+',p?'fighter':'vacant',()=>openCard(p,g,n));
   const label=g+' · '+n+' · '+(p?p.nick:'Добавить бойца');
   item.setAttribute('aria-label',label);item.title=label;
   if(p){
    cell.dataset.id=p.player_id;dragSource(item,cell,p);
    if(expanded){
     const gear=[p.weapon,p.armor,[p.hp&&'Приведа '+p.hp,p.speed].filter(Boolean).join(' · ')].filter(Boolean);
     for(const line of gear)item.append(el('small','',line));
    }
   }
   cell.append(item);
  }
 }
 box.append(table);$('list').append(box);
}

// The shared image is a separate nickname-only rendering, even in expanded mode.
$('export').onclick=()=>{
 const names=boardGroups(),q=$('query').value.trim().toLowerCase();if(!names.length)return;
 const count=Math.max(5,...names.map(maxSlot));
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const height=38,width=Math.max(260,Math.min(380,Math.floor(1820/names.length)));
 canvas.width=width*names.length+2;canvas.height=height*(count+1)+2;
 ctx.fillStyle='#111';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 20px "Segoe UI", Arial';
 names.forEach((g,i)=>{
  for(let n=0;n<=count;n++){
   const player=at(g,n);
   const name=n?(listed(player,q)?player.nick:''):g;
   ctx.fillStyle=n?teamColors(g):headColor(g);
   ctx.fillRect(1+i*width,1+n*height,width-1,height-1);
   ctx.fillStyle='#080b09';ctx.fillText(name,1+i*width+width/2,1+n*height+height/2,width-14);
  }
 });
 canvas.toBlob(blob=>{
  if(!blob){warn('Не удалось создать PNG.');return}
  const link=el('a');link.download='RACE-состав.png';link.href=URL.createObjectURL(blob);
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 },'image/png');
};
