'use strict';
let ticketSession=0;
const ticketBusy=state=>{
 for(const id of ['inbox','ticketNumber','loadTicket','ticketDrop'])$(id).disabled=state;
};
const demoTicket={ticket_id:'RACE-0000000000000001',nick:'Гранит',weapon:'АК-15 +15',armor:'Центурион +15',hp:'582',speed:'142%',boost:'644',extras:'ВСС-М +14'};
function clearTickets(){
 ticketSession++;
 $('ticketNumber').value='';$('ticketFile').value='';$('inbox').replaceChildren();$('ticketInfo').textContent='';
 ticketBusy(false);
}
$('tickets').onclose=clearTickets;
$('import').onclick=async()=>{
 if(busy)return;
 clearTickets();
 const session=ticketSession;
 $('loadTicket').disabled=false;
 $('inbox').append(new Option('Выбрать тикет или указать номер',''));
 $('ticketInfo').textContent=key?'Загрузка списка…':'Деморежим. Для проверки доступен пример тикета.';
 $('tickets').showModal();
 try{
  const {inbox}=key?await request(key,null,'?inbox=1'):{inbox:[{id:demoTicket.ticket_id,nick:demoTicket.nick}]};
  if(session!==ticketSession)return;
  for(const entry of inbox){
   const linked=rows.some(p=>p.ticket_id===entry.id);
   $('inbox').append(new Option(entry.nick+' · '+entry.id+(linked?' · в составе':''),entry.id));
  }
  if(key)$('ticketInfo').textContent='Редактор прочитает QR на устройстве и найдёт анкету по номеру. Загружать PNG на сервер не нужно.';
  else {$('inbox').selectedIndex=1;$('ticketNumber').value=demoTicket.ticket_id}
 }catch{if(session===ticketSession)$('ticketInfo').textContent='Не удалось загрузить список. Попробуй указать номер тикета.'}
};
$('inbox').onchange=()=>{$('ticketNumber').value=$('inbox').value};
$('ticketNumber').oninput=()=>{$('inbox').value=''};
$('ticketForm').onsubmit=async e=>{
 e.preventDefault();
 const value=$('ticketNumber').value.trim();
 const id=window.RacePngTicket?.parse(value)||value.toUpperCase().match(/(?:^|[\/#])(RACE-[0-9A-F]{16})(?:\.PNG)?(?:$|[?#])/)?.[1];
 if(!id){$('ticketInfo').textContent='Нужен номер RACE- и 16 символов или ссылка на PNG.';return}
 await importTicket(id);
};
async function importTicket(input,group){
 if(busy||$('loadTicket').disabled)return;
 const session=++ticketSession;
 ticketBusy(true);
 const png=typeof input!=='string';
 try{
  if(png){
   $('ticketInfo').textContent='Читаем QR на тикете…';
   $('ticketNumber').value='';$('inbox').value='';
  }
  const id=png?await window.RacePngTicket.read(input):input;
  if(session!==ticketSession||!$('tickets').open)return;
  $('ticketNumber').value=id;
  $('ticketInfo').textContent='Получение анкеты…';
  if(!key&&id!==demoTicket.ticket_id)throw Error('Для настоящих тикетов открой состав с ключом.');
  const ticket=key?(await request(key,null,'?ticket='+id)).ticket:demoTicket;
  if(session!==ticketSession||!$('tickets').open)return;
  if(ticket?.ticket_id!==id)throw Error('Сервер вернул другую анкету. Проверь номер.');
  const byTicket=rows.find(p=>p.ticket_id===ticket.ticket_id);
  const known=rows.find(p=>p.nick.toLowerCase()===ticket.nick.toLowerCase());
  if(byTicket&&byTicket!==known)throw Error('Этот тикет уже привязан к другому нику.');
  if(known?.ticket_id&&known.ticket_id!==id)throw Error('У этого бойца уже есть другой тикет. Привязка сохранена.');
  $('tickets').close();
  openCard(known,group||null,null,ticket);
 }catch(err){
  if(session===ticketSession)$('ticketInfo').textContent=err.name==='AbortError'||err instanceof TypeError?'Не удалось получить анкету. Повтори попытку.':err.message;
 }finally{if(session===ticketSession)ticketBusy(false)}
}

function importFiles(files,group){
 if(busy||document.querySelector('dialog[open]:not(#tickets)'))return;
 if(!squads.length){warn('Сначала создай отряд, затем перетащи в него PNG тикета.');return}
 if(!$('tickets').open)$('import').click();
 if(files.length!==1){$('ticketInfo').textContent='Выбери один PNG тикета.';return}
 importTicket(files[0],group);
}
$('ticketDrop').onclick=()=>$('ticketFile').click();
$('ticketFile').onchange=e=>{
 const files=Array.from(e.target.files);
 e.target.value='';
 if(files.length)importFiles(files);
};
document.addEventListener('paste',e=>{
 const files=e.clipboardData?.files;
 if(!files?.length||document.querySelector('dialog[open]:not(#tickets)'))return;
 e.preventDefault();importFiles(files);
});
function ticketTarget(target){
 return target.closest('#list .squadColumn,#list .squad');
}
function clearFileOver(){document.querySelectorAll('.pngOver').forEach(el=>el.classList.remove('pngOver'))}
document.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return;
 e.preventDefault();
 const target=$('tickets').open?$('ticketDrop'):ticketTarget(e.target)||$('import');
 if(!target.classList.contains('pngOver')){clearFileOver();target.classList.add('pngOver')}
 e.dataTransfer.dropEffect='copy';
},true);
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)clearFileOver()});
document.addEventListener('drop',e=>{
 if(!e.dataTransfer.types.includes('Files'))return;
 e.preventDefault();e.stopPropagation();clearFileOver();
 const target=ticketTarget(e.target);
 const group=target?.querySelector('.memberPlus')?.dataset.group;
 importFiles(e.dataTransfer.files,group);
},true);
