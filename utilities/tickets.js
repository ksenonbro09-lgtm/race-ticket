'use strict';
let ticketSession=0;
const demoTicket={ticket_id:'RACE-0000000000000001',nick:'Гранит',weapon:'АК-15 +15',armor:'Центурион +15',hp:'582',speed:'142%',boost:'644',extras:'ВСС-М +14'};
function clearTickets(){
 ticketSession++;
 $('ticketNumber').value='';$('inbox').replaceChildren();$('ticketInfo').textContent='';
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
  if(key)$('ticketInfo').textContent=inbox.length?'Выбери анкету из последних 50 или введи номер.':'Нет недавних тикетов. Можно ввести номер вручную.';
  else {$('inbox').selectedIndex=1;$('ticketNumber').value=demoTicket.ticket_id}
 }catch{if(session===ticketSession)$('ticketInfo').textContent='Не удалось загрузить список. Попробуй указать номер тикета.'}
};
$('inbox').onchange=()=>{$('ticketNumber').value=$('inbox').value};
$('ticketNumber').oninput=()=>{$('inbox').value=''};
$('ticketForm').onsubmit=async e=>{
 e.preventDefault();
 const session=ticketSession;
 const id=$('ticketNumber').value.toUpperCase().match(/(?:^|[\/#])(RACE-[0-9A-F]{16})(?:\.PNG)?(?:$|[?#])/i)?.[1];
 if(!id){$('ticketInfo').textContent='Нужен номер RACE- и 16 символов или ссылка на PNG.';return}
 $('loadTicket').disabled=true;$('ticketInfo').textContent='Получение анкеты…';
 try{
  if(!key&&id!==demoTicket.ticket_id)throw Error('Для настоящих тикетов открой состав с ключом.');
  const ticket=key?(await request(key,null,'?ticket='+id)).ticket:demoTicket;
  if(session!==ticketSession)return;
  const byTicket=rows.find(p=>p.ticket_id===ticket.ticket_id);
  const known=rows.find(p=>p.nick.toLowerCase()===ticket.nick.toLowerCase());
  if(byTicket&&byTicket!==known)throw Error('Этот тикет уже привязан к другому нику.');
  if(known?.ticket_id&&known.ticket_id!==id)throw Error('У этого бойца уже есть другой тикет. Привязка сохранена.');
  $('tickets').close();
  openCard(known,null,null,ticket);
 }catch(err){
  if(session===ticketSession)$('ticketInfo').textContent=err.name==='AbortError'||err instanceof TypeError?'Не удалось получить анкету. Повтори попытку.':err.message;
 }finally{if(session===ticketSession)$('loadTicket').disabled=false}
};
