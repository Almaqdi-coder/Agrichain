/* Certificate-first packaging and an honest, read-only conditions monitor. */
(()=>{
 const $=id=>document.getElementById(id),live=()=>window.agriChainConnection;
 let ready=false;
 function packingGate(){if(!ready)return;for(const prefix of ['fp','pk']){
  const b=state.batches.find(b=>b.id===$(prefix+'-batch')?.value);
  const cert=b&&activeCertificate(b.id); const canPack=window.AgriAssurance?AgriAssurance.packReady(b):!!cert;
  const role=prefix==='fp'?'FARMER':'PACKAGER';
  const message=!b?'Choose a batch. Packaging stays locked until it has a valid certificate.':!canPack?'Packaging locked: the certifier must approve this batch and issue a valid certificate first.':b.packing?.packed?'Packages already recorded. Their quantities and seals cannot be changed.':b.packing?.onHold||b.packing?.cancelled?'Packaging locked: this batch is on hold or cancelled.':!live()?.ready||live()?.config?.readOnly||!live()?.roles?.includes(role)?'Connect the authorised '+(prefix==='fp'?'producer':'packager')+' wallet to package these goods.':'';
  let note=$(prefix+'-certificate-gate');if(!note){note=document.createElement('p');note.id=prefix+'-certificate-gate';note.className='next-action';note.setAttribute('role','status');$(prefix+'-batch').closest('.form-group').after(note);}
  note.textContent=message||'Certificate valid. You can now enter package quantities and seals.';
  const locked=!!message||live()?.busy;
  for(const selector of ['#'+prefix+'-builder input','#'+prefix+'-builder button','#'+prefix+'-add','#'+prefix+'-notes','#'+prefix+'-file','#'+prefix+'-custody','#'+prefix+'-seal'])document.querySelectorAll(selector).forEach(e=>{e.disabled=locked;e.setAttribute('aria-describedby',note.id);});
  const release=$(prefix+'-release');if(release)release.disabled=!!live()?.busy||!live()?.ready||!!live()?.config?.readOnly||!live()?.roles?.includes(role)||!cert||!b?.packing?.packed||b?.packing?.released||b?.packing?.onHold||b?.packing?.cancelled;
 }}
 function monitor(){if(!ready)return;const select=$('monitor-package');const list=window.AgriPackages?.mine('farmer')||[];const old=select.value;const html='<option value="">Choose one of your packages</option>'+list.map(p=>`<option value="${safe(p.id)}">${safe(p.seal)} · ${safe(p.id)}</option>`).join('');if(select.innerHTML!==html){select.innerHTML=html;select.value=list.some(p=>p.id===old)?old:'';}
 const readings=(state.packageEvents||[]).filter(e=>e.reference===select.value&&typeof e.temperature==='number');
 $('monitor-readings').innerHTML=readings.length?table(['Time','Location','Temperature °C','Humidity %','Source','Transaction'],readings.map(e=>[safe(dateText(e.timestamp)),safe(e.location),safe(e.temperature),safe(e.humidity),'Transporter entered',safe(shortHash(e.txHash,8))])):empty('No recorded conditions for the selected package. A transporter can record them during collection and checkpoints.');
 $('monitor-status').textContent='No live sensor gateway connected. These are recorded shipment observations, not automatic IoT readings.';
 }
 function refresh(){packingGate();monitor();if(live()?.config?.version>=3){for(const role of ['transporter','retailer']){const heading=document.querySelector('#screen-'+role+' .app-title h1');if(heading&&((role==='transporter'&&currentViews[role]==='shipments')||(role==='retailer'&&currentViews[role]==='receipts')))heading.textContent=role==='transporter'?'Package shipments':'Received packages';} }}
 const oldPermissions=AgriExperience.permissions;AgriExperience.permissions=()=>{oldPermissions();packingGate();};
 const oldRefresh=refreshDashboard;refreshDashboard=()=>{oldRefresh();refresh();};
 const oldPrepare=AgriExperience.prepare;AgriExperience.prepare=alert=>{if(['fp-alert','pk-alert'].includes(alert)){const prefix=alert.slice(0,2),b=state.batches.find(b=>b.id===$(prefix+'-batch')?.value);if(!b||!(window.AgriAssurance?AgriAssurance.packReady(b):activeCertificate(b.id)))throw Error('Packaging requires a valid certificate. Ask the certifier to approve and certify this batch first.');}return oldPrepare(alert);};
 document.addEventListener('DOMContentLoaded',()=>{
  const sidebar=document.querySelector('#screen-farmer .sidebar');if(!sidebar.querySelector('[data-view="iot"]')){const button=document.createElement('button');button.className='side-link';button.dataset.view='iot';button.textContent='IoT Monitor';button.onclick=()=>openDashboard('farmer','iot');sidebar.querySelector('[data-view="transactions"]').before(button);}
  const host=$('view-farmer-iot');host.insertAdjacentHTML('beforeend',panel('IoT and recorded package conditions','<p id="monitor-status" class="next-action" role="status"></p><div class="form-grid">'+field('monitor-package','Package seal','<select id="monitor-package"></select>')+'</div><button id="monitor-refresh" class="btn btn-secondary">Refresh records</button><div id="monitor-readings"></div>'));
  [...host.children].slice(0,-1).forEach(e=>e.hidden=true);
  $('monitor-package').onchange=monitor;$('monitor-refresh').onclick=()=>$('refresh-chain').click();
  ready=true;document.addEventListener('change',refresh);document.addEventListener('click',()=>queueMicrotask(packingGate));refresh();
 });
})();
