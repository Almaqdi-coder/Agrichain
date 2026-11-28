/* Workspace scoping is a presentation rule; public chain data remains public. */
window.AgriJourney=(()=>{
 const $=id=>document.getElementById(id),connection=()=>window.agriChainConnection;
 const equal=(a,b)=>!!a&&!!b&&a.toLowerCase()===b.toLowerCase();
 const nonzero=a=>a&&!/^0x0{40}$/i.test(a);
 let installed=false,lastAccount='',previewURL=null;
 const photoCache=new Map();
 function batches(role){
  const wallet=connection()?.account;if(!wallet)return [];
  return state.batches.filter(b=>{
   if(role==='admin')return connection().roles.includes('ADMIN');
   if(role==='farmer')return equal(b.farmer,wallet);
   if(role==='supplier')return b.inputIds.some(id=>state.inputs.some(i=>i.id===id&&equal(i.supplier,wallet)));
   if(role==='certifier'){
    const owner=nonzero(b.packing?.certifier)?b.packing.certifier:state.reviews[b.id]?.certifier||b.assignedCertifier;
    return owner?equal(owner,wallet):connection().roles.includes('CERTIFIER'); // Explicit legacy unassigned queue.
   }
   if(role==='packager')return equal(b.packing?.packager,wallet);
   if(role==='transporter')return equal(b.transporter,wallet)||b.packages?.some(p=>equal(p.transporter,wallet));
   if(role==='retailer')return equal(b.retailer,wallet)||b.packages?.some(p=>equal(p.retailer,wallet));
   return true;
  });
 }
 function scoped(role,fn,...args){
  const saved={batches:state.batches,inputs:state.inputs,certs:state.certs};
  const visible=batches(role),ids=new Set(visible.map(b=>b.id));
  state.batches=visible;
  if(role==='supplier')state.inputs=saved.inputs.filter(i=>equal(i.supplier,connection()?.account));
  state.certs=saved.certs.filter(c=>ids.has(c.batchId));
  try{return fn(...args);}finally{Object.assign(state,saved);}
 }
 function invalid(id,message){const el=$(id);if(el){el.setAttribute('aria-invalid','true');let note=$(id+'-error');if(!note){note=document.createElement('small');note.id=id+'-error';note.className='field-error';el.after(note);}note.textContent=message;el.setAttribute('aria-describedby',note.id);el.focus();}throw Object.assign(Error(message),{fieldId:id});}
 function inputUnit(i){return ['g','ml','items'][i.unit];}
 function allocation(i){return [...document.querySelectorAll('#source-inputs input[type=checkbox]:checked')].some(e=>e.value===i.id);}
 function used(i){return state.batches.reduce((total,b)=>{try{return total+JSON.parse(b.inputAllocations||'[]').filter(x=>x.id===i.id).reduce((n,x)=>n+Number(x.quantity||0),0);}catch{return total;}},0);}
 function sourceRows(){
  if(!installed)return;
  $('source-inputs').querySelectorAll('.input-choice').forEach(label=>{
   const check=label.querySelector('input[type=checkbox]'),i=state.inputs.find(x=>x.id===check.value);if(!i)return;
   let row=label.nextElementSibling;
   if(!row?.classList.contains('input-allocation')){row=document.createElement('div');row.className='input-allocation';row.innerHTML=`<label for="use-${safe(i.id)}">Quantity used for this batch (${inputUnit(i)})</label><input type="number" id="use-${safe(i.id)}" min="1" step="1" inputmode="numeric"><small></small>`;label.after(row);}
   row.hidden=!check.checked||$('no-external').checked;
   row.querySelector('small').textContent=`Supplied: ${i.qty}. Already declared: ${used(i)} ${inputUnit(i)}. Supplier: ${state.users.find(u=>equal(u.address,i.supplier))?.name||i.supplier}. Usage is a producer declaration, not a measured inventory balance.`;
  });
  const none=$('no-external').checked;$('source-inputs').hidden=none;$('input-code-row').hidden=none;$('no-input-reason-group').hidden=!none;
 }
 function validateSources(){
  if($('no-external').checked){if(!$('no-input-reason').value.trim())invalid('no-input-reason','Explain why no external inputs were used.');return {ids:[],allocations:[],reason:$('no-input-reason').value.trim()};}
  const codes=[...$('source-inputs').querySelectorAll('input[type=checkbox]:checked')].map(e=>e.value);
  if(!codes.length)invalid('source-inputs','Select a supplier input, add its INP code, or choose “No external inputs used”.');
  if(codes.length>20)invalid('source-inputs','Choose at most 20 inputs.');
  const allocations=codes.map(id=>{const i=state.inputs.find(x=>x.id===id);if(!i||!equal(i.farmer,connection()?.account))invalid('source-inputs','This input is not supplied to your connected producer wallet.');if(i.compliance!=='Compliant')invalid('source-inputs',id+' is not marked compliant.');const q=Number($('use-'+id)?.value);if(!Number.isSafeInteger(q)||q<=0)invalid('use-'+id,'Enter a positive whole number in '+inputUnit(i)+'.');if(q+used(i)>Number(i.quantity))invalid('use-'+id,'Declared use exceeds the supplied quantity remaining in the loaded records.');return {id,quantity:q,unit:inputUnit(i)};});
  return {ids:codes,allocations,reason:''};
 }
 function updateQuantity(){
  const u=$('bat-unit').value,labels=['kilograms (kg)','litres (L)','items'],short=['kg','L','items'];
  $('bat-weight').closest('.form-group').querySelector('label').textContent='Batch quantity ('+short[u]+')';$('bat-weight').step=u==='2'?'1':'0.001';$('bat-weight').min=u==='2'?'1':'0.001';
  $('quantity-explanation').textContent=$('bat-weight').value?`This batch contains ${$('bat-weight').value} ${labels[u]}. Packaging and handovers must account for this same total.`:'Enter the finished product quantity, not the quantity of supplier inputs.';
 }
 function assertPhoto(file){if(!file)return;if(!['image/png','image/jpeg'].includes(file.type)||file.size===0||file.size>5*1024*1024)invalid('batch-photo','Choose a JPG or PNG photo up to 5 MB.');}
 async function productMetadata(){
  const source=validateSources();const wallet=$('batch-certifier').value;
  if(!state.users.some(u=>equal(u.address,wallet)&&u.roles.includes('Certifier')))invalid('batch-certifier','Choose an active certifier to receive this batch for review.');
  if(equal(wallet,connection()?.account))invalid('batch-certifier','Choose an independent certifier wallet.');
  const file=$('batch-photo').files[0];assertPhoto(file);
  if(file){try{const bitmap=await createImageBitmap(file);bitmap.close();}catch{invalid('batch-photo','This file could not be opened as a photo.');}}
  const photoRef=file?await AgriChainStorage.save({evidence:await AgriChainStorage.uploadFile(file)}):'';
  return {assignedCertifier:wallet,inputAllocations:JSON.stringify(source.allocations),inputReason:source.reason,photoRef};
 }
 async function imageURL(ref){
  if(!AgriChainStorage.isReference(ref))return 'assets/product-placeholder.svg';
  if(photoCache.has(ref))return photoCache.get(ref);
  const job=(async()=>{try{const r=await fetch('/api/storage/document/'+ref.slice(7));if(!r.ok||!['image/png','image/jpeg'].includes(r.headers.get('Content-Type')))throw Error();const blob=await r.blob();return URL.createObjectURL(blob);}catch{photoCache.delete(ref);return 'assets/product-placeholder.svg';}})();photoCache.set(ref,job);return job;
 }
 function photograph(b,large=false){return `<figure class="batch-picture ${large?'large':''}"><img src="assets/product-placeholder.svg" ${b.photoRef?`data-batch-photo="${safe(b.photoRef)}"`:''} alt="${b.photoRef?'Producer-provided batch photo':'No batch photo supplied'}"><figcaption>${b.photoRef?'Producer-provided photo':'No photo supplied'}</figcaption></figure>`;}
 function loadPhotos(){document.querySelectorAll('[data-batch-photo]').forEach(img=>{const ref=img.dataset.batchPhoto;if(img.dataset.loaded===ref)return;img.dataset.loaded=ref;imageURL(ref).then(url=>{if(img.isConnected&&img.dataset.batchPhoto===ref){img.src=url;if(url.includes('placeholder'))img.alt='Batch photo currently unavailable';}});});}
 function render(){
  if(!installed)return;const wallet=connection()?.account||'';
  if(wallet!==lastAccount){lastAccount=wallet;document.querySelectorAll('[data-batch-select]').forEach(e=>e.value='');$('input-code').value='';$('no-external').checked=false;$('no-input-reason').value='';$('batch-photo').value='';$('batch-certifier').value='';clearPhoto();}
  updateBatchOptions();window.AgriExperience.render();sourceRows();updateQuantity();
  // Enforce role-specific options after the shared UX layer has refreshed.
  document.querySelectorAll('[data-batch-select]').forEach(select=>{const role=select.closest('.screen')?.id.slice(7);if(!role||role==='consumer')return;const allowed=new Set(batches(role).map(b=>b.id));[...select.options].forEach(o=>{if(o.value&&!allowed.has(o.value))o.remove();});});
  const registry=$('batches-tbody');for(const row of registry.rows){const id=row.querySelector('.badge')?.textContent,b=state.batches.find(b=>b.id===id);if(b&&row.cells[1])row.cells[1].innerHTML=photograph(b)+`<strong>${safe(b.name)}</strong><small class="quantity-label">${safe(b.quantityLabel||b.weight+' kg')}</small>`;}
  const current=$('verify-id').value.toUpperCase(),b=state.batches.find(b=>b.id===current)||window.AgriPackages?.batchForSeal(current);let holder=$('verified-batch-photo');if(!holder){holder=document.createElement('div');holder.id='verified-batch-photo';$('verify-result').prepend(holder);}holder.innerHTML=b?photograph(b,true):'';
  loadPhotos();
 }
 function clearPhoto(){if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;$('photo-preview').src='assets/product-placeholder.svg';$('photo-remove').hidden=true;}
 function install(){
  installed=true;
  $('bat-production').closest('.form-group').remove();$('bat-evidence').closest('.form-group').remove();
  $('bat-inputs').closest('.form-group').querySelector('label').textContent='Supplier inputs used for this batch';
  $('source-inputs').insertAdjacentHTML('beforebegin',`<label class="check-row"><input type="checkbox" id="no-external"> No external inputs used</label><div id="input-code-row" class="input-code-row"><label for="input-code">Add a supplier input code</label><input id="input-code" placeholder="INP-001"><button type="button" class="btn btn-secondary" id="input-code-add">Add input</button></div><div id="no-input-reason-group" hidden><label for="no-input-reason">Why were no external inputs used?</label><textarea id="no-input-reason" placeholder="For example: own established colonies; no purchased feed or treatments used for this harvest."></textarea></div>`);
  $('bat-unit').innerHTML='<option value="0">Kilograms (kg)</option><option value="1">Litres (L) — honey only</option><option value="2">Individual items</option>';
  $('bat-weight').after($('bat-unit'));$('bat-weight').insertAdjacentHTML('afterend','<small id="quantity-explanation" aria-live="polite"></small>');document.querySelector('label[for="bat-unit"]').closest('.form-group').remove();$('bat-unit').setAttribute('aria-label','Batch quantity unit');
  $('bat-details').closest('.form-group').insertAdjacentHTML('afterend',`<div class="form-group"><label for="batch-certifier">Send to certifier</label><select id="batch-certifier" data-chain-wallets="Certifier"><option value="">Select an active certifier</option></select><small>The selected certifier sees this batch in their review workspace.</small></div><div class="form-group"><label for="batch-photo">Batch photo (optional)</label><input id="batch-photo" type="file" accept="image/png,image/jpeg"><small>JPG or PNG, up to 5 MB. Uploaded photos are public and labelled producer-provided.</small><img id="photo-preview" class="upload-preview" src="assets/product-placeholder.svg" alt="Batch photo preview"><button type="button" id="photo-remove" class="btn btn-ghost" hidden>Remove photo</button></div>`);
  $('photo-preview').insertAdjacentHTML('afterend','<small id="photo-warning" class="field-error" role="status"></small>');
  $('batch-photo').onchange=async()=>{clearPhoto();$('photo-warning').textContent='';const file=$('batch-photo').files[0];if(!file)return;try{assertPhoto(file);const bitmap=await createImageBitmap(file);bitmap.close();previewURL=URL.createObjectURL(file);$('photo-preview').src=previewURL;$('photo-remove').hidden=false;}catch(e){$('batch-photo').value='';const message=e.fieldId?e.message:'Choose a readable JPG or PNG photo.';$('photo-warning').textContent=message;try{invalid('batch-photo',message);}catch{}}};$('photo-remove').onclick=()=>{$('batch-photo').value='';$('photo-warning').textContent='';clearPhoto();};
  $('input-code-add').onclick=()=>{try{const id=$('input-code').value.trim().toUpperCase(),i=state.inputs.find(x=>x.id===id);if(!i||!equal(i.farmer,connection()?.account))invalid('input-code','No input with this code was supplied to your connected wallet.');const check=[...$('source-inputs').querySelectorAll('input[type=checkbox]')].find(x=>x.value===id);if(check){check.checked=true;sourceRows();$('input-code').value='';}}catch(e){toast(e.message);}};
  $('no-external').onchange=()=>{if($('no-external').checked)$('source-inputs').querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=false);sourceRows();};$('source-inputs').addEventListener('change',sourceRows);$('bat-weight').addEventListener('input',updateQuantity);$('bat-unit').addEventListener('change',updateQuantity);$('bat-category').addEventListener('change',()=>{$('bat-unit').value='0';updateQuantity();});
  $('inp-type').insertAdjacentHTML('beforeend','<option>Bee colony</option><option>Supplemental bee feed</option><option>Hive treatment</option><option>Beehive equipment</option>');
  $('inp-type').addEventListener('change',()=>{const t=$('inp-type').value;if(['Bee colony','Beehive equipment'].includes(t))$('inp-unit').value='2';else if(t==='Supplemental bee feed')$('inp-unit').value='0';else if(t==='Hive treatment')$('inp-unit').value='1';});
  $('inp-qty').closest('.form-group').querySelector('label').textContent='Quantity supplied';$('inp-date').closest('.form-group').querySelector('label').textContent='Supply date';$('inp-field').closest('.form-group').querySelector('label').textContent='Destination farm / apiary';
  $('inp-cid').closest('.form-group').insertAdjacentHTML('afterend','<div class="form-group"><label for="supplier-file">Supplier evidence (optional)</label><input type="file" id="supplier-file" accept=".pdf,.png,.jpg,.jpeg,.txt"><small>Attach input specifications, treatment details or supply records. Public IPFS document, maximum 5 MB.</small></div>');
  $('next-supplier').textContent='Record what you supplied, its quantity and recipient. Share the INP code with the producer. Honey inputs can include colonies, feed or hive treatments.';
  const grid=document.querySelector('.workspace-grid');const cards=[...grid.children];const order=['supplier','farmer','certifier','packager','transporter','retailer'];for(const role of order){const card=cards.find(c=>c.getAttribute('onclick')?.includes("'"+role+"'"));if(card)grid.append(card);}
  const consumer=document.createElement('button');consumer.className='workspace-card';consumer.innerHTML='<span class="workspace-icon"><svg><use href="#i-qr"/></svg></span><span><strong>Consumer</strong><small>Verify product & packages</small></span>';consumer.onclick=()=>selectRole('consumer');grid.append(consumer);
  const admin=cards.find(c=>c.getAttribute('onclick')?.includes("'admin'"));const management=document.createElement('div');management.className='management-access';management.innerHTML='<h3>Platform management</h3>';if(admin)management.append(admin);grid.after(management);
  render();
 }
 const originalPrepare=AgriExperience.prepare;AgriExperience.prepare=alert=>{
  if(alert==='farmer-alert'&&installed){const s=validateSources();$('bat-inputs').value=s.ids.join(',');if(!$('batch-certifier').value)invalid('batch-certifier','Select the certifier for this batch.');assertPhoto($('batch-photo').files[0]);}
  originalPrepare(alert);
  if(alert==='farmer-alert'&&installed)$('bat-inputs').value=validateSources().ids.join(',');
  if(['review-alert','cert-alert','packager-assign-alert','resolve-alert'].includes(alert)){const id=alert==='cert-alert'?$('cert-batch').value:alert==='resolve-alert'?$('resolve-batch').value:$('review-batch').value;if(!batches('certifier').some(b=>b.id===id))invalid(alert==='cert-alert'?'cert-batch':'review-batch','This batch is assigned to another certifier.');}
 };
 const oldInputs=renderInputsTable;renderInputsTable=()=>scoped('supplier',oldInputs);
 const oldBatches=renderBatchesTable;renderBatchesTable=()=>{scoped('farmer',oldBatches);if(!batches('farmer').length)$('batches-tbody').replaceChildren();if(installed){for(const row of $('batches-tbody').rows){const b=state.batches.find(b=>b.id===row.querySelector('.badge')?.textContent);if(b)row.cells[1].innerHTML=photograph(b)+`<strong>${safe(b.name)}</strong><small class="quantity-label">${safe(b.quantityLabel||b.weight+' kg')}</small>`;}loadPhotos();}};
 const oldCerts=renderCertsTable;renderCertsTable=()=>scoped('certifier',oldCerts);
 const oldCompliance=renderCompliance;renderCompliance=()=>scoped('certifier',oldCompliance);
 const oldLogistics=renderLogistics;renderLogistics=()=>{const s=state.shipments,r=state.retailReceipts,tr=new Set(batches('transporter').map(b=>b.id)),rt=new Set(batches('retailer').map(b=>b.id));state.shipments=s.filter(x=>tr.has(x.batchId));state.retailReceipts=r.filter(x=>rt.has(x.batchId));try{return oldLogistics();}finally{state.shipments=s;state.retailReceipts=r;}};
 const oldRefresh=refreshDashboard;refreshDashboard=()=>{oldRefresh();render();};
 const oldVerify=verifyProduct;verifyProduct=()=>{oldVerify();if(installed)render();};
 document.addEventListener('DOMContentLoaded',install);
 return {batches,productMetadata,validateSources,render,photograph,loadPhotos};
})();
