/* Multi-product and organisation packing workflow. V1 records remain readable. */
window.AgriProducts=(()=>{
  const categories=['Coffee','Honey','Dates'],units=['kg','L','items'];
  const hints=['Review variety, processing records and inspection evidence.','Review floral-source claims, extraction records and relevant test evidence.','Review variety, harvest/processing records and inspection evidence.'];
  const api=()=>window.agriChainActions,live=()=>window.agriChainConnection;
  const isV2=()=>live()?.config?.version>=2, val=id=>byId(id)?.value.trim()||'';
  const label=(q,u)=>`${Number(q)/(Number(u)===2?1:1000)} ${units[Number(u)]}`;
  const batch=id=>state.batches.find(b=>b.id===id), bnum=id=>api().numericId(id,'BATCH');
  const qty=(id,b)=>api().positive(val(id),b.productUnit===2?1:1000);
  const input=(id,placeholder='')=>`<input id="${id}" placeholder="${safe(placeholder)}">`;
  const area=id=>`<textarea id="${id}" rows="3"></textarea>`;
  const action=(id,text,role)=>`<button id="${id}" class="btn btn-primary" data-chain-role="${role}">${text}</button>`;
  let installed=false;
  function getBatch(id){const b=batch(val(id));if(!b?.product)throw Error('Select a batch in the current products registry.');return b;}
  async function evidence(notesId,fileId,extra={}){
    const notes=api().required(notesId,'evidence / assessment notes');
    const file=byId(fileId)?.files?.[0];
    return api().metadataRef({...extra,notes,...(file?{evidence:await AgriChainStorage.uploadFile(file)}:{})});
  }
  function checked(id,message){if(!byId(id).checked)throw Error(message);}
  function packForm(prefix,role){return `<div class="product-v2">${panel('Record packaging',`
    <p class="view-note">One packing record per batch. Package quantities must equal the batch total; discrepancies must be reported. No splitting or repacking in this version.</p>
    <div class="form-grid">${field(prefix+'-batch','Batch',batchSelect(prefix+'-batch'))}<p id="${prefix}-unit" class="view-note"></p>
    ${field(prefix+'-rows','One package per line: quantity | seal number',area(prefix+'-rows'))}${field(prefix+'-notes','Packing evidence / notes',area(prefix+'-notes'))}${field(prefix+'-file','Supporting document (optional)','<input type="file" id="'+prefix+'-file" accept=".pdf,.png,.jpg,.jpeg,.txt">')}</div>
    <label class="check-row"><input type="checkbox" id="${prefix}-custody"> I confirm these are the inspected goods and custody has remained controlled since inspection.</label>
    <div id="${prefix}-alert" role="status"></div><div class="form-actions">${action(prefix+'-seal','Record packages',role)}${action(prefix+'-release','Confirm release to transporter',role)}</div>
    <div id="${prefix}-packages"></div>`)}</div>`;}
  function issueForm(prefix,role){return `<div class="product-v2">${panel('Report a discrepancy',`<p class="view-note">Missing packages, broken seals or quantity differences place the batch on hold. A certifier must record a resolution.</p><div class="form-grid">${field(prefix+'-issue-batch','Batch',batchSelect(prefix+'-issue-batch'))}${field(prefix+'-issue-notes','Discrepancy and evidence',area(prefix+'-issue-notes'))}</div><div id="${prefix}-issue-alert" role="status"></div>${action(prefix+'-issue','Place batch on hold',role)}`)}</div>`;}
  if(IS_LIVE){
    dashboardViews.packager=[['assigned','Assigned Batches'],['packaging','Packaging'],['handover','Handover'],['history','History']];
    const screen=document.createElement('section');screen.id='screen-packager';screen.className='screen app-screen';
    screen.innerHTML=`<div class="app-shell"><aside class="sidebar"><div class="sidebar-title">CERTIFICATION ORGANISATION</div>${dashboardViews.packager.map(([k,v])=>`<button class="side-link">${v}</button>`).join('')}</aside><div class="app-content"><div class="app-title"><div><span class="page-kicker">Packager workspace</span><h1>Assigned Batches</h1><p>Receive inspected goods, seal packages and confirm release from the organisation.</p></div><span class="wallet-badge">Connect the authorised packager</span></div><div id="packager-status" class="view-note">Product workflow loads with the current registry.</div><div id="packager-assigned"></div></div></div>`;
    byId('screen-consumer').before(screen);
    document.querySelector('.workspace-grid').insertAdjacentHTML('beforeend','<button class="workspace-card" onclick="selectRole(\'packager\')"><span class="workspace-icon"><svg><use href="#i-box"></use></svg></span><span><strong>Packager</strong><small>Organisation packing & handover</small></span><svg class="arrow"><use href="#i-arrow"></use></svg></button>');
  }
  function install(){
    if(installed)return;installed=true;
    document.querySelectorAll('select option[value="Farmer"]').forEach(e=>e.value='Producer');
    byId('reg-role').insertAdjacentHTML('beforeend','<option>Packager</option>');
    const grid=byId('bat-name').closest('.form-grid');
    grid.insertAdjacentHTML('afterbegin',`<div class="form-group product-v2"><label for="bat-category">Product category</label><select id="bat-category"><option value="0">Coffee</option><option value="1">Honey</option><option value="2">Dates</option></select></div>`);
    grid.insertAdjacentHTML('beforeend',`<div class="form-group product-v2"><label for="bat-unit">Quantity unit</label><select id="bat-unit"><option value="0">kg</option><option value="1">L</option><option value="2">Items</option></select></div><div class="form-group product-v2"><label for="bat-assurance">Requested assurance</label><select id="bat-assurance"><option value="0">Standard · producer packed</option><option value="1">Controlled · organisation packed</option></select></div><div class="form-group full product-v2"><label for="bat-details">Product details (optional)</label><textarea id="bat-details" placeholder="Variety / floral source and relevant production details"></textarea></div><div class="form-group full product-v2"><label for="bat-production">Production evidence and input explanation</label><textarea id="bat-production" placeholder="Describe production records; if no supplier inputs are linked, explain why."></textarea></div><div class="form-group product-v2"><label for="bat-evidence">Production document (optional)</label><input type="file" id="bat-evidence" accept=".pdf,.png,.jpg,.jpeg,.txt"></div>`);
    byId('bat-weight').closest('.form-group').querySelector('label').textContent='Quantity';byId('bat-weight').placeholder='Positive amount in the selected unit';
    byId('bat-inputs').placeholder='Optional: INP-001, INP-002 (must belong to this producer)';
    byId('bat-category').onchange=()=>{const honey=val('bat-category')==='1';byId('bat-unit').options[1].disabled=!honey;if(!honey&&val('bat-unit')==='1')byId('bat-unit').value='0';byId('bat-variety').closest('.form-group').querySelector('label').textContent=honey?'Floral source (declared)':'Variety';byId('bat-harvest').closest('.form-group').querySelector('label').textContent=honey?'Extraction / Production date':'Harvest / Production date';};byId('bat-category').onchange();
    byId('view-farmer-batches').insertAdjacentHTML('beforeend',packForm('fp','FARMER')+issueForm('fp','FARMER'));
    byId('view-packager-packaging').innerHTML=packForm('pk','PACKAGER');
    byId('view-packager-handover').innerHTML=panel('Handover readiness','<p class="view-note">Confirm release from Packaging after inspection, sealing and certification. The transporter independently checks and accepts the same package list.</p><div id="packager-handover"></div>')+issueForm('pk','PACKAGER');
    byId('view-packager-history').innerHTML=panel('Packing and custody history','<div id="packager-history"></div>');
    byId('view-packager-assigned').insertAdjacentHTML('beforeend',`<div class="product-v2">${panel('Receive goods at the organisation',`<p class="view-note">Receipt must precede inspection approval. Keep goods here from inspection through sealed handover.</p><div class="form-grid">${field('facility-batch','Assigned batch',batchSelect('facility-batch'))}${field('facility-qty','Quantity received (kg, L or items as shown below)',input('facility-qty'))}${field('facility-notes','Facility location and receipt evidence',area('facility-notes'))}${field('facility-file','Receipt evidence (optional)','<input type="file" id="facility-file" accept=".pdf,.png,.jpg,.jpeg,.txt">')}</div><p id="facility-unit" class="view-note"></p><div id="facility-alert"></div>${action('facility-submit','Confirm facility receipt','PACKAGER')}`)}</div>`);
    byId('view-certifier-compliance').insertAdjacentHTML('afterbegin',`<div class="product-v2">${panel('Controlled packing assignment',`<p class="view-note">Select the batch below. Assign a different authorised member of your organisation. The goods must be received at the controlled facility before approval.</p>${field('packager-wallet','Organisation packager','<select id="packager-wallet" data-chain-wallets="Packager"></select>')}<div id="packager-assign-alert"></div>${action('packager-assign','Assign packager to selected batch','CERTIFIER')}`)}</div>`);
    byId('review-inputs').closest('.form-grid').insertAdjacentHTML('beforeend','<label class="check-row product-v2"><input type="checkbox" id="review-product"> Product-specific evidence reviewed</label><p class="view-note product-v2" id="product-review-hint"></p>');
    byId('view-certifier-compliance').insertAdjacentHTML('beforeend',`<div class="product-v2">${panel('Resolve a discrepancy',`<p class="view-note">Clear a hold only after reinspection confirms the existing immutable package record. If repacking is needed, cancel this batch and create a newly inspected one.</p><div class="form-grid">${field('resolve-batch','Batch',batchSelect('resolve-batch'))}${field('resolve-choice','Decision','<select id="resolve-choice"><option value="clear">Clear after verified reinspection</option><option value="cancel">Cancel affected batch</option></select>')}${field('resolve-notes','Reinspection evidence and reason',area('resolve-notes'))}</div><div id="resolve-alert"></div>${action('resolve-submit','Record certifier decision','CERTIFIER')}`)}</div>`);
    for(const [role,prefix] of [['transporter','tr'],['retailer','rt']]){
      byId(`${prefix}-batch`).closest('.panel').insertAdjacentHTML('beforeend',`<div class="product-v2"><p class="view-note">For ${prefix==='tr'?'collection':'receipt'}, inspect all packages in their recorded order. Enter each package ID and observed seal: PKG-001 | SEAL-01. Standard unsealed packages use an empty seal after the separator.</p><div class="form-grid">${field(prefix+'-manifest','Observed packages and seals',area(prefix+'-manifest'))}${field(prefix+'-qty','Observed total quantity (kg / L / items)',input(prefix+'-qty'))}</div><label class="check-row"><input type="checkbox" id="${prefix}-checked"> I checked the package count, identities, quantities and seal condition.</label></div>`);
      byId(`view-${role}-${prefix==='tr'?'shipments':'receipts'}`).insertAdjacentHTML('beforeend',issueForm(prefix,prefix==='tr'?'TRANSPORTER':'RETAILER'));
    }
    bind();
    document.addEventListener('change',e=>{if(e.target.matches('#pk-batch,#fp-batch,#facility-batch,#review-batch'))render();});
    document.addEventListener('click',e=>{const q=e.target.closest('[data-package-qr]');if(q)packageQR(q.dataset.batch,q.dataset.packageQr);});
  }
  function bind(){
    const oldRegister=registerBatch,oldReview=saveReview,oldShipment=confirmShipment,oldReceipt=confirmRetailReceipt;
    registerBatch=()=>!isV2()?oldRegister():api().write('FARMER','farmer-alert',async()=>{
      const a=api(),category=Number(val('bat-category')),unit=Number(val('bat-unit'));
      if(unit===1&&category!==1)throw Error('Litres are supported for honey; use mass or count for coffee and dates.');
      const harvest=Date.parse(a.required('bat-harvest','a harvest/production date')+'T00:00:00Z')/1000;
      if(!Number.isFinite(harvest)||harvest>Date.now()/1000)throw Error('Enter an actual harvest/production date, not a future date.');
      const metadata={name:a.required('bat-name','a product name'),variety:val('bat-variety'),location:a.required('bat-location','a production location'),gi:val('bat-gi'),category:categories[category],productDetails:val('bat-details'),displayUnit:units[unit]};
      Object.assign(metadata,await AgriJourney.productMetadata());
      if(window.AgriPlanning)metadata.packagingPlan=JSON.stringify(AgriPlanning.registrationPlan());
      const source=await a.metadataRef({category:categories[category],notes:metadata.inputReason||'Supplier input evidence linked below; actual production is reviewed by the certifier.',inputAllocations:metadata.inputAllocations,inputReason:metadata.inputReason});
      return {method:'registerProductBatch',args:[category,unit,a.positive(val('bat-weight'),unit===2?1:1000),harvest,val('bat-inputs')?val('bat-inputs').split(',').map(x=>a.numericId(x,'INP')):[],Number(val('bat-assurance')),await a.metadataRef(metadata),source]};
    });
    saveReview=status=>!isV2()?oldReview(status):api().write('CERTIFIER','review-alert',async()=>({method:'reviewProductBatch',args:[bnum(val('review-batch')),status==='Approved'?1:0,byId('review-origin').checked,byId('review-inputs').checked,byId('review-product').checked,await evidence('review-notes',null)]}));
    byId('review-batch').addEventListener('change',()=>{byId('review-product').checked=false;});
    byId('packager-assign').onclick=()=>api().write('CERTIFIER','packager-assign-alert',async()=>({method:'assignPackager',args:[bnum(val('review-batch')),api().required('packager-wallet','an organisation packager')]}));
    byId('facility-submit').onclick=()=>api().write('PACKAGER','facility-alert',async()=>{const b=getBatch('facility-batch');return {method:'receiveForPacking',args:[bnum(b.id),qty('facility-qty',b),await evidence('facility-notes','facility-file')]};});
    for(const [prefix,role] of [['fp','FARMER'],['pk','PACKAGER']]){
      byId(prefix+'-seal').onclick=()=>api().write(role,prefix+'-alert',async()=>{
        const b=getBatch(prefix+'-batch');if(b.assurance===1)checked(prefix+'-custody','Confirm uninterrupted controlled custody of the inspected goods.');
        if(window.AgriPlanning)await AgriPlanning.check(b);
        const lines=api().required(prefix+'-rows','package quantities and seals').split(/\r?\n/).filter(x=>x.trim());
        const quantities=[],seals=[];for(const line of lines){const parts=line.split('|');if(parts.length!==2)throw Error('Use quantity | seal for every package.');quantities.push(api().positive(parts[0].trim(),b.productUnit===2?1:1000));seals.push(parts[1].trim().toUpperCase());}
        if(quantities.reduce((a,x)=>a+x,0n)!==BigInt(b.quantity))throw Error('The package quantities must exactly equal the batch quantity. Report any discrepancy.');
        return {method:'sealBatch',args:[bnum(b.id),quantities,seals,await evidence(prefix+'-notes',prefix+'-file',window.AgriPlanning?AgriPlanning.evidence(b):{})]};
      });
      byId(prefix+'-release').onclick=()=>api().write(role,prefix+'-alert',async()=>({method:'releasePacking',args:[bnum(val(prefix+'-batch'))]}));
    }
    const manifest=(prefix,b)=>{
      checked(prefix+'-checked','Confirm the physical package and seal checks before accepting.');
      const ids=[],seals=[];for(const line of api().required(prefix+'-manifest','the observed package list').split(/\r?\n/).filter(x=>x.trim())){const parts=line.split('|');if(parts.length!==2)throw Error('Use PKG-001 | SEAL-01 on each line.');ids.push(api().numericId(parts[0].trim(),'PKG'));seals.push(parts[1].trim().toUpperCase());}
      return [ids,seals,qty(prefix+'-qty',b)];
    };
    confirmShipment=()=>{
      if(!isV2())return oldShipment();const b=batch(val('tr-batch').toUpperCase());
      if(!b||b.custody!==0)return oldShipment();
      return api().write('TRANSPORTER','tr-alert',async()=>{
        if(val('tr-status')!=='Collected')throw Error('Select Collected for the first handover.');
        const a=api(),t=Number(a.required('tr-temp','temperature'))*100,h=Number(a.required('tr-humidity','humidity'))*100;
        if(!Number.isInteger(t)||!Number.isInteger(h)||t< -5000||t>8000||h<0||h>10000)throw Error('Enter valid temperature and humidity with at most two decimals.');
        return {method:'collectCheckedBatch',args:[bnum(b.id),...manifest('tr',b),[t,h],await a.metadataRef({location:a.required('tr-location','collection location')})]};
      });
    };
    confirmRetailReceipt=()=>!isV2()?oldReceipt():api().write('RETAILER','rt-alert',async()=>{const b=batch(val('rt-batch').toUpperCase());if(!b?.product)throw Error('Enter a current batch ID.');return {method:'confirmCheckedReceipt',args:[bnum(b.id),...manifest('rt',b),await api().metadataRef({outlet:api().required('rt-outlet','retailer outlet')})]};});
    for(const [prefix,role] of [['fp','FARMER'],['pk','PACKAGER'],['tr','TRANSPORTER'],['rt','RETAILER']])byId(prefix+'-issue').onclick=()=>api().write(role,prefix+'-issue-alert',async()=>({method:'reportDiscrepancy',args:[bnum(val(prefix+'-issue-batch')),await evidence(prefix+'-issue-notes',null)]}));
    byId('resolve-submit').onclick=()=>api().write('CERTIFIER','resolve-alert',async()=>({method:'resolveDiscrepancy',args:[bnum(val('resolve-batch')),val('resolve-choice')==='cancel',await evidence('resolve-notes',null)]}));
  }
  async function hydrate(read,data){
    for(const b of data.batches){
      const [r,p,list]=await Promise.all([read('getProduct',b.numericId),read('getPacking',b.numericId),read('getPackages',b.numericId)]);
      Object.assign(b,{product:true,category:Number(r.category),productUnit:Number(r.unit),quantity:String(r.quantity),quantityLabel:label(r.quantity,r.unit),assurance:Number(r.assurance),productionEvidenceCID:r.productionEvidenceCID,
        packing:Object.fromEntries(['certifier','packager','packedBy','received','packed','released','collectionChecked','receiptChecked','onHold','cancelled','facilityCID','evidenceCID','issueCID','resolutionCID'].map(k=>[k,p[k]])),
        packages:list.map(x=>({id:'PKG-'+String(x.id).padStart(3,'0'),quantity:String(x.quantity),seal:x.seal}))});
      const [prod,facility,packing]=await Promise.all([api().metadata(r.productionEvidenceCID),p.facilityCID?api().metadata(p.facilityCID):{},p.evidenceCID?api().metadata(p.evidenceCID):{}]);
      b.inputAllocations=b.inputAllocations||prod.inputAllocations;b.inputReason=b.inputReason||prod.inputReason;b.productionNotes=prod.notes;b.productionDocument=prod.evidence;b.facilityNotes=facility.notes;b.packingNotes=packing.notes;
      if(p.cancelled)b.stage='Cancelled';else if(p.onHold)b.stage='On hold';
    }
  }
  function assurance(b){
    const p=b.packing;if(!p)return 'Packaging assurance not recorded';
    if(p.cancelled)return 'Cancelled';if(p.onHold)return 'On hold — discrepancy';
    if(live()?.config?.version>=3&&p.packed)return (b.assurance===1?'Organisation packed':'Producer packed')+' · track each seal separately';
    if(b.assurance===0)return p.packed?'Standard · producer-declared packing':'Standard · packing pending';
    if(!p.packed)return p.received?'Controlled facility · inspection / packing pending':'Controlled packing pending · facility receipt required';
    if(!p.collectionChecked)return 'Organisation packed · collection checks pending';
    return p.receiptChecked?'Controlled packing · collection and receipt checked':'Controlled packing · collection checked';
  }
  function packageTable(b){return !b?.packages?.length?empty('No packages recorded.'):table(['Package','Quantity','Seal','Verification'],b.packages.map(p=>[safe(p.id),safe(label(p.quantity,b.productUnit)),safe(p.seal||'Not sealed (standard)'),`<button class="btn btn-secondary btn-sm" data-package-qr="${safe(p.id)}" data-batch="${safe(b.id)}">Preview QR</button>`]));}
  function render(){
    if(!installed)return;
    document.querySelectorAll('.product-v2').forEach(e=>e.hidden=!isV2());
    byId('packager-status').textContent=isV2()?'Organisation staff role. Physical receipt and checks are signed declarations.':'This registry predates the product and packing workflow. Earlier records have no packaging assurance.';
    if(!isV2())return;
    const mine=state.batches.filter(b=>b.assurance===1&&(live().account&&api().same(b.packing.packager,live().account)));
    const rows=mine.map(b=>[safe(b.id),safe(categories[b.category]),safe(b.name),safe(b.quantityLabel),safe(assurance(b))]);
    byId('packager-assigned').innerHTML=table(['Batch','Product','Name','Quantity','Status'],rows);byId('packager-handover').innerHTML=table(['Batch','Product','Name','Quantity','Status'],rows);
    const ids=new Set(mine.flatMap(b=>[b.id,...b.packages.map(p=>p.id)]));byId('packager-history').innerHTML=table(['Event','Batch','Block','Transaction'],live().events.filter(e=>ids.has(e.reference)).map(e=>[safe(e.event),safe(e.reference),safe(e.block),safe(e.txHash)]));
    for(const prefix of ['fp','pk']){const b=batch(val(prefix+'-batch'));byId(prefix+'-unit').textContent=b?.product?`${b.quantityLabel} · enter quantities in ${units[b.productUnit]}. ${assurance(b)}`:'';byId(prefix+'-packages').innerHTML=packageTable(b);byId(prefix+'-custody').closest('label').hidden=b?.assurance!==1;}
    const f=batch(val('facility-batch'));byId('facility-unit').textContent=f?.product?`Expected ${f.quantityLabel}; use ${units[f.productUnit]}.`:'';
    const b=batch(val('review-batch'));byId('product-review-hint').textContent=b?.product?`${categories[b.category]}: ${hints[b.category]} ${assurance(b)}. Review linked supplier evidence, or the no-external-inputs declaration, and perform an independent product inspection.`:'';
    if(b?.inputIds){const h=byId('compliance-evidence');for(const id of b.inputIds){const i=state.inputs.find(x=>x.id===id);if(i?.evidence)h.insertAdjacentHTML('beforeend',`<p>${safe(id)} · ${safe(i.product)} · supplied ${safe(i.qty)} <button class="btn btn-secondary" data-ipfs-document="${safe(i.cid)}">Download supplier evidence</button></p>`);}let allocations=[];try{allocations=JSON.parse(b.inputAllocations||'[]');}catch{}if(allocations.length)h.insertAdjacentHTML('beforeend',table(['Input','Declared quantity used'],allocations.map(x=>[safe(x.id),safe(x.quantity+' '+x.unit)])));}
    if(b?.productionEvidenceCID){const holder=byId('compliance-evidence');if(!holder.querySelector('[data-production-evidence]'))holder.insertAdjacentHTML('beforeend',`<div data-production-evidence><p>Product details: ${safe(b.productDetails||'Metadata unavailable')}</p><p>Input declaration: ${safe(b.inputReason||b.productionNotes||'Metadata unavailable')} <code>${safe(b.productionEvidenceCID)}</code></p>${b.productionDocument?`<button class="btn btn-secondary" data-ipfs-document="${safe(b.productionEvidenceCID)}">Download production evidence</button>`:''}<p>Facility receipt: ${safe(b.facilityNotes||'Not recorded')}</p><p>Packing evidence: ${safe(b.packingNotes||'Not recorded')}</p></div>`);}
  }
  function consumer(b,cert){
    let section=byId('product-assurance');if(!section){section=document.createElement('div');section.id='product-assurance';byId('verify-result').append(section);}
    if(!b.product){section.innerHTML=panel('Packaging assurance','<p>Not recorded in this earlier registry.</p>');return;}
    const p=b.packing;
    const history=live().events.filter(e=>e.reference===b.id).slice().reverse();
    byId('provenance-timeline').innerHTML=history.map(e=>`<div class="timeline-item"><h4>${safe(e.event)}</h4><p>${safe(e.role)} · Block ${safe(e.block)} · ${safe(shortHash(e.txHash,10))}</p></div>`).join('');
    const stages=[['Production',true],['Certification',!!cert],['Packing',p.packed],['Collection',p.collectionChecked],['Delivery',b.custody>=2],['Receipt',p.receiptChecked]];
    byId('batch-steps').innerHTML=stages.map(([name,done])=>`<div class="step ${done?'done':''}"><div class="step-dot"></div><div class="step-label">${name}</div><div class="step-date">${done?'Recorded':'Pending'}</div></div>`).join('');
    section.innerHTML=panel('Product and packaging assurance',`<p><strong>${safe(categories[b.category])} · ${safe(b.quantityLabel)}</strong></p><p>${safe(assurance(b))}</p><p>Declared origin: ${safe(b.gi||b.location)}. A declaration is not protected GI certification.</p><p>Product details: ${safe(b.productDetails||'Metadata unavailable')}</p><p>Packed by: <code>${safe(p.packedBy==='0x0000000000000000000000000000000000000000'?'Pending':p.packedBy)}</code></p><p>Certificate status and physical handover checks are separate. These records are participant attestations, not a guarantee against substitution.</p>${packageTable(b)}${p.issueCID?`<p>Discrepancy reference: <code>${safe(p.issueCID)}</code></p>`:''}`);
    if(p.onHold||p.cancelled)setTrust('amber',p.cancelled?'Batch cancelled':'Verification on hold','A custody discrepancy prevents this batch being shown as fully verified, regardless of certificate status.');
    const requested=new URLSearchParams(location.search).get('package');
    if(requested){const found=b.packages.find(x=>x.id===requested);section.insertAdjacentHTML('afterbegin',`<p class="live-note">${found?'Package '+safe(found.id)+' · recorded seal '+safe(found.seal||'none'):'Package not found in this batch'}</p>`);if(!found)setTrust('red','Package not found','This package identifier does not belong to the selected batch.');}
  }
  function packageQR(batchId,packageId){
    const url=new URL(location.href);url.search='';url.searchParams.set('mode','live');url.searchParams.set('chain','31337');url.searchParams.set('contract',live().config.address);url.searchParams.set('package',packageId);url.hash='verify/'+batchId;
    let box=byId('package-qr-dialog');if(!box){box=document.createElement('dialog');box.id='package-qr-dialog';box.style.maxWidth='min(760px,94vw)';document.body.append(box);}
    const q=qrcode(0,'M');q.addData(url.href);q.make();box.innerHTML=`<h3>${safe(packageId)}</h3><div style="max-width:480px;margin:auto">${q.createSvgTag({cellSize:4,margin:12,scalable:true})}</div><p class="view-note">Local verification link; scanning alone does not prove the physical package is genuine.</p><a class="btn btn-primary" href="${safe(url.href)}">Open verification</a><button class="btn btn-secondary" id="package-qr-close">Close</button>`;const save=document.createElement('button');save.className='btn btn-secondary';save.textContent='Download package QR';save.onclick=()=>downloadFile(packageId+'-QR.svg',box.querySelector('svg').outerHTML,'image/svg+xml');box.append(save);byId('package-qr-close').onclick=()=>box.close();box.showModal();
  }
  return {install,hydrate,render,consumer,label};
})();
