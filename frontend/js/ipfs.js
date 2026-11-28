/* Same-origin storage client. Pinata credentials are never sent to this browser. */
const AgriChainStorage=(()=>{
 const readCache=new Map(),uploaded=new Map(),files=new Map();let settings=null,readCooldown=0;
 const isReference=ref=>typeof ref==='string'&&/^ipfs:\/\/bafkrei[a-z2-7]{52}$/.test(ref);
 function message(text){if(text.startsWith("Uploading"))window.AgriUX?.tx("upload",text);const node=document.getElementById('ipfs-status');if(node)node.textContent=text;}
 async function request(url,options={}){
  const response=await fetch(url,{...options,signal:options.signal||AbortSignal.timeout(60000),cache:'no-store'});
  if(!response.ok){let detail;try{detail=(await response.json()).error;}catch{}throw Error(detail||'IPFS request failed. Start this folder with npm start.');}
  return response;
 }
 async function init(){
  try{settings=await(await request('/api/storage')).json();message(settings.configured?'Pinata configured · uploads are public':'IPFS setup needed · add your Pinata key to .env and restart');}
  catch{settings=null;message('IPFS service unavailable · start this folder with npm start');}
 }
 async function headers(extra={}){
  await window.AgriShared?.authorize();
  if(!settings)await init();
  if(!settings?.configured)throw Error('Configure Pinata in .env and restart npm start before creating new records.');
  return {'X-AgriChain-Token':settings.uploadToken,...extra};
 }
 async function save(data){
  const text=JSON.stringify(data);if(new TextEncoder().encode(text).length>30000)throw Error('The record details are too long.');
  if(uploaded.has(text))return uploaded.get(text);
  message('Uploading public record details to IPFS…');
  const response=await request('/api/storage/metadata',{method:'POST',headers:await headers({'Content-Type':'application/json'}),body:text});
  const {reference}=await response.json();if(!isReference(reference))throw Error('Invalid IPFS metadata reference.');
  uploaded.set(text,reference);message('Record details uploaded · awaiting blockchain confirmation');return reference;
 }
 async function read(ref){
  if(!isReference(ref))return {};
  const cached=readCache.get(ref);if(cached&&cached.until>Date.now())return cached.promise;
  if(Date.now()<readCooldown)return {};
  const entry={until:Infinity,promise:null};
  entry.promise=(async()=>{
   try{const result=await(await request('/api/storage/metadata/'+ref.slice(7),{signal:AbortSignal.timeout(5000)})).json();return result.data;}
   catch(error){if(error.name==='TimeoutError'||error.name==='TypeError')readCooldown=Date.now()+30000;entry.until=Date.now()+60000;message('Some IPFS details are unavailable. Blockchain records remain readable; refresh to retry.');return {};}
  })();readCache.set(ref,entry);return entry.promise;
 }
 async function uploadFile(file){
  if(!file)throw Error('Choose a certificate evidence file.');
  if(file.size<1||file.size>5*1024*1024)throw Error('Choose a non-empty file up to 5 MB.');
  const mime=file.type||(/\.txt$/i.test(file.name)?'text/plain':'');
  if(!['application/pdf','image/png','image/jpeg','text/plain'].includes(mime))throw Error('Use a PDF, PNG, JPEG or plain-text certificate.');
  const bytes=new Uint8Array(await file.arrayBuffer()),hash=ethers.sha256(bytes);
  if(files.has(hash))return {...files.get(hash),name:file.name.replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,160)};
  message('Uploading public certificate evidence to IPFS…');
  const response=await request('/api/storage/file',{method:'POST',headers:await headers({'Content-Type':mime,'X-File-Name':encodeURIComponent(file.name)}),body:bytes});
  const evidence=await response.json();if(evidence.sha256!==hash||evidence.size!==file.size)throw Error('Uploaded document integrity did not match.');
  files.set(hash,evidence);message('Evidence uploaded · preparing its certificate record');return evidence;
 }
 async function download(ref){
  if(!isReference(ref))throw Error('This older certificate has no downloadable IPFS evidence.');
  message('Retrieving and checking certificate evidence…');
  const response=await request('/api/storage/document/'+ref.slice(7));
  const blob=await response.blob(),name=response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1]||'certificate-evidence';
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Evidence integrity checked · download ready');
 }
 function retry(){readCooldown=0;for(const [ref,entry]of readCache)if(entry.until!==Infinity)readCache.delete(ref);}
 document.addEventListener('click',async event=>{const button=event.target.closest('[data-ipfs-document]');if(!button)return;button.disabled=true;try{await download(button.dataset.ipfsDocument);}catch(error){message(error.message);}finally{button.disabled=false;}});
 return {init,save,read,uploadFile,isReference,retry,
  confirmed:()=>message('IPFS upload complete · blockchain record confirmed'),
  failed:()=>message('Action not completed. Any earlier IPFS uploads remain public; check the transaction message.')};
})();
