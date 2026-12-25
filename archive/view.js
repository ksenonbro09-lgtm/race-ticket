'use strict';
const byId=id=>document.getElementById(id);
const input=byId('key'),image=byId('image'),button=byId('open'),closeButton=byId('close'),message=byId('status');
let request;
function reset(){
  request?.abort();
  if(image.src)URL.revokeObjectURL(image.src);
  image.removeAttribute('src');image.hidden=true;
  const valid=/^#RACE-[0-9A-F]{16}$/.test(location.hash);
  byId('number').textContent=valid?location.hash.slice(1):'';
  button.disabled=false;button.hidden=!valid;closeButton.hidden=true;
  message.textContent=valid?'Для просмотра выбери личный файл RACE.key.':'Открой ссылку из уведомления или отсканируй QR-код тикета.';
}
button.onclick=()=>input.click();
closeButton.onclick=reset;
window.addEventListener('hashchange',reset);
window.addEventListener('pagehide',reset);
input.onchange=async()=>{
  const file=input.files[0];input.value='';
  if(!file)return;
  const id=byId('number').textContent;
  if(!id)return;
  const ctrl=request=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),22000);
  button.disabled=true;message.textContent='Загружаем тикет…';
  try{
    if(file.name.toLowerCase()!=='race.key'||file.size>100)throw Error('key');
    const key=(await file.text()).trim();
    if(!/^[a-f0-9]{64}$/.test(key))throw Error('key');
    const result=await fetch('/api/roster?image='+id,{signal:ctrl.signal,credentials:'omit',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+key}});
    if(!result.ok)throw Error(result.status===401?'key':result.status===404?'missing':'server');
    const png=await result.blob();
    if(png.type!=='image/png')throw Error('server');
    if(ctrl.signal.aborted||location.hash!=='#'+id)return;
    image.src=URL.createObjectURL(png);image.hidden=false;
    message.textContent='Тикет из закрытого архива';button.hidden=true;closeButton.hidden=false;
  }catch(err){
    if(location.hash==='#'+id)message.textContent=err.message==='key'?'Проверь файл RACE.key.':err.message==='missing'?'Тикет пока не найден в архиве.':'Не удалось получить тикет. Повтори попытку.';
  }finally{clearTimeout(timer);button.disabled=false}
};
reset();
