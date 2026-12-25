'use strict';
const presets=['#a6eb7f','#65cfb1','#66afff','#ac96ff','#ee89c9','#ff7470','#ffa34f','#ffcf59','#eceada'];
const isPool=g=>g===reserve||g===retired;
const teamColors=g=>squads.find(s=>s.name===g)?.color||'#a6eb7f';
const inGroup=g=>rows.filter(r=>r.group===g).sort((a,b)=>a.slot-b.slot);
function packPositions(){
 const count=new Map();
 for(const p of [...rows].sort((a,b)=>a.slot-b.slot)){
  p.slot=(count.get(p.group)||0)+1;count.set(p.group,p.slot);
 }
}
function ink(color){
 const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.18?'#070b07':'#ffffff';
}
function tint(node,color){
 node.style.setProperty('--team',color);node.style.setProperty('--ink',ink(color));
}
function createTile(first){
 const button=btn('Создать отряд',first?'newTeam firstTeam':'newTeam',()=>openSquad());
 button.replaceChildren(el('span','addMark','+'),el('strong','','Создать отряд'));
 return button;
}
function memberPlus(g){
 const plus=btn('Добавить бойца в '+g,'memberPlus',()=>openCard(null,g));
 plus.replaceChildren(el('span','','+'),el('span','plusText','Добавить бойца'));
 dropTarget(plus,g,freeSlot(g));return plus;
}
function togglePool(group){
 if(busy)return;
 active=active===group?'':group;
 $('query').value='';paint();
}
$('showPool').onclick=()=>togglePool(reserve);
$('showRetired').onclick=()=>togglePool(retired);
function setupPicker(available,selected){
 const pick=$('pickPlayer'),pool=inGroup(reserve);
 pick.replaceChildren(new Option('Новый боец',''));
 $('pickLabel').hidden=!available||!pool.length||isPool($('group').value);
 if($('pickLabel').hidden)return;
 for(const p of pool)pick.append(new Option(p.nick,p.player_id));
 pick.value=selected?.player_id||'';
}
$('pickPlayer').onchange=()=>{
 const g=$('group').value,n=Number($('slot').value),p=byId($('pickPlayer').value);
 openCard(p,g,n,null,true);
};
let originalName='';
function previewTeam(){
 const color=$('squadColor').value;
 const preview=$('squadPreview');
 preview.textContent=$('squadName').value.trim()||'Название отряда';
 $('hexValue').textContent=color.toUpperCase();tint(preview,color);
 for(const b of $('swatches').children)b.setAttribute('aria-pressed',String(color===b.dataset.color));
}
for(const color of presets){
 const swatch=btn('Цвет '+color,'swatch',()=>{$('squadColor').value=color;previewTeam()});
 swatch.textContent='';swatch.dataset.color=color;tint(swatch,color);
 $('swatches').append(swatch);
}
$('squadColor').oninput=$('squadName').oninput=previewTeam;
function openSquad(name=''){
 if(busy)return;
 originalName=name;
 const idx=squads.findIndex(s=>s.name===name);
 $('squadTitle').textContent=name?'Настройки отряда':'Создать отряд';
 $('submitSquad').textContent=name?'Применить':'Создать';
 $('squadName').value=name||'';
 $('squadColor').value=idx===-1?presets[squads.length%presets.length]:squads[idx].color;
 $('deleteSquad').hidden=!name;
 $('positionTools').hidden=!name||squads.length<2;
 choices($('squadOrder'),squads.map((_,i)=>String(i+1)));
 $('squadOrder').value=String(idx+1);
 $('squadError').textContent='';
 previewTeam();$('squadDialog').showModal();$('squadName').focus();
}
$('swapMembers').onclick=()=>{$('squadDialog').close();openSwap(originalName)};
$('squadForm').onsubmit=e=>{
 e.preventDefault();
 const name=$('squadName').value.trim(),color=$('squadColor').value;
 if(!name||/^[=+@-]|[\u0000-\u001f\u007f]/.test(name)){
  $('squadError').textContent='Укажи название без служебных символов в начале.';return;
 }
 if([...groups,'Все'].some(s=>s!==originalName&&s.toLowerCase()===name.toLowerCase())){
  $('squadError').textContent='Это название уже занято.';return;
 }
 $('squadDialog').close();$('query').value='';
 if(active===originalName)active=name;
 if(!originalName)active='';
 update(()=>{
  if(originalName){
   for(const p of rows)if(p.group===originalName)p.group=name;
   squads.splice(squads.findIndex(s=>s.name===originalName),1);
   squads.splice(Number($('squadOrder').value)-1,0,{name,color});
  }else squads.push({name,color});
 });
 if(!originalName)$('list').querySelector('.newTeam')?.scrollIntoView({block:'nearest',inline:'end'});
};
$('deleteSquad').onclick=()=>{
 if(!originalName)return;
 const people=inGroup(originalName);
 if(people.length&&!confirm('Удалить «'+originalName+'»? Бойцы останутся в списке «Без отряда».'))return;
 $('squadDialog').close();active='';$('query').value='';
 update(()=>{
  let slot=maxSlot(reserve);
  for(const p of people){p.group=reserve;p.slot=++slot}
  squads=squads.filter(s=>s.name!==originalName);
 });
};
