'use strict';
// The files are immutable inputs to a local worker. Only downloads from the mirror are allowed.
window.tabReader=(()=>{
 const base='https://ksenonbro09-lgtm.github.io/race-ticket/attendance/ocr/';
 const bundles={
  'tesseract.min.js.bin':'sha256-AAwn2c0N72Vfd7NscqOJwKsTeTqjHLTXqrVtCcCvvH4=',
  'worker.min.js.bin':'sha256-V2t99+M5PhN+UYSTV8mttT/nrBu2m/oGzz1hUg8YLG0=',
  'core-lstm.bin':'sha256-7vX4svjiDhUGgLIK2uxKYLq6/uOtvoqUWDyB/uRuhoA=',
  'eng.bin':'sha256-RbTLNGckrBd08cNvQvGCuIe82yjr5j5v/5CsQfP8/5E=',
  'rus.bin':'sha256-9R9e3JkiSf+bcKInsi8kLfpHsrG7x64Op0kIZAwQH2o='
 };
 let engine,progress;
 async function load(){
  const parts=await Promise.all(Object.entries(bundles).map(async([name,integrity])=>{
   const res=await fetch(base+name,{integrity,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(60000)});
   if(!res.ok)throw Error('download');
   return res.blob();
  }));
  const urls=[];
  function temporary(items,type='text/javascript'){
   const url=URL.createObjectURL(new Blob(items,{type}));urls.push(url);return url;
  }
  try{
   const [script,worker,core,eng,rus]=parts;
   if(!window.Tesseract)await new Promise((ok,fail)=>{
    const tag=document.createElement('script');
    tag.onload=ok;tag.onerror=fail;
    tag.src=temporary([script]);document.head.append(tag);
   });
   // Preload the portable LSTM core. The worker can fetch only the two verified model blobs.
   const models={eng:temporary([eng],'application/octet-stream'),rus:temporary([rus],'application/octet-stream')};
   const bootstrap=`
    const localModels=${JSON.stringify(models)};
    const loadModel=self.fetch.bind(self);
    self.fetch=url=>{
      const m=/\\/(eng|rus)\\.traineddata\\.gz$/.exec(String(url));
      if(!m)throw Error('Unknown OCR asset');
      return loadModel(localModels[m[1]]);
    };
   `;
   const workerPath=temporary([bootstrap,core,'\n;',worker]);
   const instance=await Tesseract.createWorker(['eng','rus'],1,{
    workerPath,workerBlobURL:false,cacheMethod:'none',langPath:location.origin+'/attendance/ocr',
    logger:step=>{if(step.status==='recognizing text')progress?.(Math.round(step.progress*100))},
    errorHandler:()=>{}
   },{load_system_dawg:'0',load_freq_dawg:'0'});
   await instance.setParameters({tessedit_pageseg_mode:Tesseract.PSM.SPARSE_TEXT,preserve_interword_spaces:'1'});
   return instance;
  }finally{urls.forEach(url=>URL.revokeObjectURL(url))}
 }
 function close(){
  const prev=engine;engine=null;progress=null;
  prev?.then(w=>w.terminate(),()=>{});
 }
 async function read(file,onProgress){
  progress=onProgress;
  let timer;
  try{
   engine??=load();
   const job=engine.then(async worker=>{
    const bitmap=await createImageBitmap(file);
    try{
     const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
     const scale=Math.min(2,3400/bitmap.width,3400/bitmap.height);
     canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
     ctx.filter='grayscale(100%) contrast(160%)';
     ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
     const {data}=await worker.recognize(canvas);
     return data.text.trim().replace(/\n{2,}/g,'\n');
    }finally{bitmap.close()}
   });
   return await Promise.race([job,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('timeout')),130000)})]);
  }catch(e){close();throw e}finally{clearTimeout(timer);progress=null}
 }
 return {read,close};
})();
