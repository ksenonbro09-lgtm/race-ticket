'use strict';
if(location.hostname.endsWith('.github.io')){
  location.replace('https://death-race.simpleocean16.chatgpt.site/players/');
}else if(top!==self){
  document.body.replaceChildren();
}else{
  const $=id=>document.getElementById(id);
  const el=(tag,text='',cls='')=>{
    const node=document.createElement(tag);node.textContent=text;node.className=cls;return node;
  };
  const fold=s=>(s||'').trim().normalize('NFKC').toLowerCase().replace(/\s+/g,'_');
  const date=d=>d.split('-').reverse().join('.');
  const msk=t=>new Date(Date.parse(t)+10800000).toISOString().slice(11,16);
  const q=$('query'), out=$('content');
  let key='',people=[],card=null,active='',view='gear',request,objectUrl,attempt=0;
  function reset(){
    request?.abort();request=new AbortController();
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    objectUrl=null;out.replaceChildren();
    return request.signal;
  }
  function hideCard(){
    reset();card=null;active='';
    $('profile').hidden=$('back').hidden=true;
    $('numbers').replaceChildren();$('person').replaceChildren();
    $('notice').textContent='';
  }
  function lock(message=''){
    attempt++;hideCard();people=[];key='';q.value='';
    $('workspace').hidden=$('access').hidden=$('searchBox').hidden=true;
    $('mode').textContent='Без ключа';$('mode').className='';
    $('gate').hidden=false;$('unlock').disabled=false;
    $('results').replaceChildren();$('count').textContent='';$('notice').textContent=message;
  }
  window.addEventListener('pagehide',()=>lock());
  $('access').onclick=()=>lock();
  async function get(params,signal){
    const res=await fetch('/api/roster?'+new URLSearchParams(params),{
      headers:{Authorization:'Bearer '+key},cache:'no-store',credentials:'omit',redirect:'error',signal
    });
    if(!res.ok){
      if(!signal.aborted&&[401,403].includes(res.status))lock('Доступ закрыт. Проверь файл RACE.key.');
      throw Error(String(res.status));
    }
    return params.image?res.blob():res.json();
  }
  function list(){
    hideCard();
    const text=fold(q.value);
    const rank=p=>[p.nick,p.alias,p.player_id].reduce((best,value)=>{
      const s=fold(value);return Math.min(best,s===text?0:s.startsWith(text)?1:s.includes(text)?2:3);
    },3);
    const matches=people.filter(p=>!text||rank(p)<3).sort((a,b)=>
      (text?rank(a)-rank(b):0)||a.nick.localeCompare(b.nick,'ru',{numeric:true}));
    $('count').textContent='Найдено '+matches.length+' из '+people.length;
    const results=$('results');results.replaceChildren();results.hidden=false;
    if(!matches.length)results.append(el('p','Совпадений нет. Проверь ник или введи часть имени.','hint'));
    for(const person of matches){
      const btn=el('button','','entry');
      const label=el('span');label.append(el('strong',person.nick),el('small',person.group+(person.alias?' · '+person.alias:'')));
      btn.append(label,el('code',person.player_id));
      btn.onclick=()=>open(person.player_id);
      results.append(btn);
    }
  }
  async function directory(){
    const id=active,tab=view;
    hideCard();$('results').replaceChildren();$('count').textContent='';
    const signal=request.signal;
    $('unlock').disabled=true;$('notice').textContent='Загружаю состав…';
    try{
      const data=await get({players:1},signal);
      if(signal.aborted)return;
      people=data.people;
      $('mode').textContent='Доступ открыт';$('mode').className='online';
      $('gate').hidden=true;$('workspace').hidden=$('access').hidden=$('searchBox').hidden=false;
      if(id&&people.some(p=>p.player_id===id))open(id,tab);
      else{list();q.focus({preventScroll:true})}
    }catch{if(!signal.aborted)lock('Не удалось загрузить состав. Открой раздел ещё раз.')}
  }
  $('unlock').disabled=false;
  $('unlock').onclick=()=>$('keyFile').click();
  $('keyFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    const n=++attempt;
    try{
      const value=file.size<1024?(await file.text()).trim():'';
      if(n!==attempt)return;
      if(!/^[a-f0-9]{64}$/.test(value))return lock('Выбери действующий файл RACE.key.');
      key=value;directory();
    }catch{if(n===attempt)lock('Не удалось прочитать файл ключа.')}
  };
  $('refresh').onclick=directory;
  $('back').onclick=()=>{q.value='';list();q.focus()};
  q.oninput=list;
  q.onkeydown=e=>{
    if(e.key==='Escape'){q.value='';list();e.preventDefault()}
    if(!$('results').hidden&&['Enter','ArrowDown'].includes(e.key)){
      const first=$('results').querySelector('button');
      if(e.key==='ArrowDown')first?.focus();else first?.click();
    }
  };
  async function open(id,tab='gear'){
    hideCard();active=id;
    const signal=request.signal;
    $('results').hidden=true;$('back').hidden=false;$('count').textContent=id;
    $('notice').textContent='Открываю карточку…';
    try{
      const result=await get({player:id},signal);
      if(signal.aborted)return;
      card=result;const {person:p,events,absences}=card;
      $('notice').textContent='';$('profile').hidden=false;
      $('count').textContent='Время по Москве';
      const name=el('h2',p.nick);name.tabIndex=-1;
      const left=el('div');left.append(name,el('p',[p.group,'Место '+p.slot,p.alias?'Второй ник — '+p.alias:''].filter(Boolean).join(' · ')));
      $('person').append(left,el('code',p.player_id));
      const count=status=>events.filter(e=>e.status===status).length;
      const seen=count('Присутствовал'),excused=count('Отписался'),missed=count('Без отписки'),total=seen+excused+missed;
      const pct=total?Math.round(seen*100/total)+'%':'—';
      for(const [value,title] of [[pct,'Посещаемость'],[seen,'В табе'],[excused,'Пропуск с отпиской'],[missed,'Без отписки'],[count('Уточнить'),'Уточнить']]){
        const cell=el('div');cell.append(el('strong',value),el('span',title));$('numbers').append(cell);
      }
      $('numbers').title='Доля присутствий среди проверенных выходов. Спорные отметки исключены.';
      $('views').querySelector('[data-view="events"]').textContent='Выходы · '+events.length;
      $('views').querySelector('[data-view="absences"]').textContent='Отписки · '+absences.length;
      show(tab);name.focus({preventScroll:true});window.scrollTo(0,0);
    }catch{if(!signal.aborted)$('notice').textContent='Карточка недоступна. Обнови данные.'}
  }
  for(const button of $('views').children)button.onclick=()=>show(button.dataset.view);
  function show(tab){
    const signal=reset();view=tab;
    for(const button of $('views').children)button.setAttribute('aria-pressed',String(tab===button.dataset.view));
    const {person:p,events,absences,ticket}=card;
    if(tab==='gear'){
      const fields=el('dl');
      for(const [k,title] of Object.entries({weapon:'Оружие',armor:'Броня',hp:'Приведа',speed:'Скорость',boost:'Приведа с бустом',
        extra_weapon:'Доп. оружие',extra_armor:'Доп. броня',hammer:'Кувалда',extras:'Дополнительно',note:'Примечание'})){
        if(!p[k]&&!['weapon','armor','hp','speed'].includes(k))continue;
        const pair=el('div');pair.append(el('dt',title),el('dd',p[k]||'—'));fields.append(pair);
      }
      out.append(fields);
      if(p.check==='1')out.append(el('p','Снаряжение требует сверки.','hint'));
    }
    if(tab==='events'){
      if(!events.length)return out.append(el('p','Для этого бойца пока нет сохранённых выходов.','hint'));
      out.append(el('p','Процент рассчитан по проверенным выходам. Отметки «Уточнить» исключены.','hint'));
      for(const event of events){
        const line=el('div','','eventRow'),[d,t]=event.event_msk.split(' ');
        line.append(el('time',date(d)+' · '+t),el('span',event.group_at_event),
          el('b',event.status,event.status==='Присутствовал'?'yes':event.status==='Без отписки'?'no':''));
        out.append(line);
      }
    }
    if(tab==='absences'){
      const current=absences.filter(r=>!r.cancelled_at);
      out.append(el('p','Подано — '+absences.length+' · Отменено — '+(absences.length-current.length)+
        ' · Дней с отпиской — '+new Set(current.map(r=>r.date)).size,'hint'));
      for(const a of absences){
        const item=el('details'),summary=el('summary',date(a.date)+' · '+msk(a.created_at)+'   ');
        summary.append(el('span',a.cancelled_at?'Отменена в '+msk(a.cancelled_at):'Показать причину'));
        const reason=el('p');item.append(summary,reason);out.append(item);
        let done=false;
        item.ontoggle=async()=>{
          if(!item.open||done||signal.aborted)return;
          done=true;reason.textContent='Загружаю…';
          try{
            const r=await get({player:p.player_id,day:a.date,time:a.created_at,version:a.version},signal);
            if(!signal.aborted)reason.textContent=r.reason;
          }catch{done=false;reason.textContent='Обнови карточку и открой отписку ещё раз.'}
        };
      }
    }
    if(tab==='ticket')showTicket(ticket,signal);
  }
  async function showTicket(ticket,signal){
    const notes={ambiguous:'Нужна сверка. Ник совпал у нескольких записей.',none:'У бойца пока нет привязанного тикета.',
      missing:'PNG тикета не найден в архиве.',error:'Не удалось проверить тикеты. Нажми «Обновить».'};
    if(!ticket.id)return out.append(el('p',notes[ticket.source],'hint'));
    out.append(el('p',ticket.id+(ticket.source==='nickname'?' · Совпадение по нику, привязка не подтверждена':' · Привязан к бойцу'),'hint'));
    const status=el('p','Загружаю PNG…','hint');out.append(status);
    try{
      const blob=await get({image:ticket.id},signal);
      if(signal.aborted)return;
      if(blob.type!=='image/png')throw Error('image');
      const img=el('img');img.alt='Тикет бойца';img.src=objectUrl=URL.createObjectURL(blob);
      await img.decode();if(signal.aborted)return;
      const box=el('div','','imageBox');box.append(img);
      const zoom=el('button','Увеличить');
      zoom.onclick=()=>{zoom.textContent=box.classList.toggle('zoom')?'По ширине':'Увеличить'};
      status.replaceWith(zoom,box);
    }catch{status.textContent='Не удалось открыть PNG. Обнови карточку и попробуй ещё раз.'}
  }
}
