/* Dashboard views share the original state key and record collections. */
const dashboardViews = {
  admin: [['overview','Overview'],['stakeholders','Stakeholders'],['transactions','Transactions']],
  supplier: [['inputs','Input Records'],['transactions','Transactions']],
  farmer: [['batches','Batches'],['iot','IoT Monitor'],['transactions','Transactions']],
  certifier: [['certificates','Certificates'],['compliance','Compliance']],
  transporter: [['shipments','Shipments'],['conditions','Conditions']],
  retailer: [['receipts','Received Batches'],['qr','QR Verification']]
};
const currentViews = {};
let dashboardsReady = false;
let sensorTimer = null;
let feedEnabled = true;
let generatedBatch = '';
const byId = id => document.getElementById(id);
const safe = escapeHtml;
const panel = (title, content) => `<div class="panel"><div class="panel-head"><div><small>YOUR WORKSPACE</small><h2>${safe(title)}</h2></div></div>${content}</div>`;
const empty = message => `<div class="empty-state">${safe(message)}</div>`;
const button = (label, action, value = '', style = 'secondary') => `<button class="btn btn-${style} btn-sm" data-action="${safe(action)}" data-value="${safe(value)}">${safe(label)}</button>`;
function table(headers, rows) {
  return rows.length ? `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${safe(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty('No matching records.');
}
function field(id, label, content) {
  return `<div class="form-group"><label for="${id}">${label}</label>${content}</div>`;
}
function batchSelect(id, all = false) {
  return `<select id="${id}" data-batch-select="${all ? 'all' : 'one'}" aria-label="Select batch"></select>`;
}
function synchronizeRecords() {
  for (const key of ['users','inputs','batches','certs','shipments','retailReceipts','sensorHistory','reviewEvents']) {
    if (!Array.isArray(state[key])) state[key] = [];
  }
  if (!state.reviews || typeof state.reviews !== 'object' || Array.isArray(state.reviews)) state.reviews = {};
  for (const [collection,counter] of [['inputs','nextInputId'],['batches','nextBatchId'],['certs','nextCertId']]) {
    state[counter] = Math.max(Number(state[counter]) || 1, ...state[collection].map(r => (Number(String(r.id).split('-').pop()) || 0) + 1));
  }
  state.schemaVersion = 2;
}
function ledgerRecords() {
  const definitions = [
    ['users','Admin','Stakeholder registered',r=>r.address],
    ['inputs','Supplier','Input recorded',r=>r.id],
    ['batches','Farmer','Batch registered',r=>r.id],
    ['certs','Certifier','Certificate issued',r=>r.batchId],
    ['shipments','Transporter','Shipment checkpoint',r=>r.batchId],
    ['retailReceipts','Retailer','Retail receipt',r=>r.batchId],
    ['reviewEvents','Certifier','Compliance reviewed',r=>r.batchId]
  ];
  return definitions.flatMap(([key,role,event,reference]) => state[key].map(record=>({
    ...record, role, event, reference:reference(record), timestamp:record.createdAt || record.timestamp || '',
    description:record.name || record.product || record.status || record.outlet || record.certType || ''
  }))).sort((a,b)=>(Number(b.block)||0)-(Number(a.block)||0));
}
function batchTransactions(id) {
  const batch = state.batches.find(b=>b.id===id);
  return ledgerRecords().filter(r=>r.reference===id || (r.role==='Supplier' && batch?.inputIds?.includes(r.reference)));
}
function dateText(value) { return value ? new Date(value).toLocaleString() : 'Legacy record — time unavailable'; }
function activeCertificate(id) { return [...state.certs].reverse().find(c=>c.batchId===id && c.status==='Active' && c.expiry>=todayISO()); }
function initializeDashboards() {
  synchronizeRecords();
  for (const [role, views] of Object.entries(dashboardViews)) {
    const screen = byId(`screen-${role}`);
    const content = screen.querySelector('.app-content');
    const first = document.createElement('div');
    first.id = `view-${role}-${views[0][0]}`;
    first.className = 'dashboard-view';
    while(content.children.length>1) first.append(content.children[1]);
    content.append(first);
    for (const [key,label] of views.slice(1)) {
      const view = document.createElement('div');
      view.id = `view-${role}-${key}`;
      view.className = 'dashboard-view';
      view.hidden = true;
      content.append(view);
    }
    screen.querySelectorAll('.side-link').forEach((link,index)=>{
      link.dataset.role = role;
      link.dataset.view = views[index][0];
      link.addEventListener('click',()=>openDashboard(role,views[index][0]));
    });
    currentViews[role] = views[0][0];
  }
  byId('view-admin-stakeholders').append(byId('admin-table-body').closest('.panel'));
  const registry = byId('view-admin-stakeholders');
  registry.insertAdjacentHTML('afterbegin', panel('Search stakeholder registry', `<div class="toolbar">${field('stakeholder-search','Name or wallet','<input id="stakeholder-search" placeholder="Search registered stakeholders">')}${field('stakeholder-role','Role','<select id="stakeholder-role"><option value="">All roles</option><option>Input Supplier</option><option value="Farmer">Producer</option><option>Packager</option><option>Certifier</option><option>Transporter</option><option>Retailer</option></select>')}${button('Register stakeholder','register-view')}</div>`));
  byId('admin-table-body').closest('table').querySelector('thead tr').innerHTML='<th>Name</th><th>Wallet Address</th><th>Role</th><th>Status</th><th>Block</th><th>Transaction</th>';
  for (const role of ['admin','supplier','farmer']) {
    byId(`view-${role}-transactions`).innerHTML=panel('Transaction history',`<p class="view-note">${role==='farmer' ? 'Activity for batches in this demo farm, including their linked supplier inputs.' : 'Transaction references come directly from saved operational records.'} Confirmed events from the selected registry.</p><div class="toolbar">${field(`tx-search-${role}`,'Search',`<input id="tx-search-${role}" placeholder="Reference, event or hash">`)}${role==='farmer' ? field('tx-batch-farmer','Batch',batchSelect('tx-batch-farmer',true)) : ''}${button('Export ledger CSV','export-ledger',role)}</div><div id="ledger-${role}"></div>`);
  }
  byId('view-farmer-iot').innerHTML=panel('Live farm monitoring',`<p class="view-note">Simulated readings every 5 seconds while this monitor is open. Each reading is saved against the selected batch; up to 120 readings per batch are retained.</p><div class="toolbar">${field('iot-batch','Batch',batchSelect('iot-batch'))}${button('Pause feed','toggle-feed')}${button('Take reading','take-reading')}</div><p id="feed-status" role="status"></p><div id="iot-current"></div><div id="iot-chart"></div><div id="iot-history"></div>`);
  byId('view-certifier-compliance').innerHTML=panel('Batch compliance review',`<div class="toolbar">${field('review-batch','Batch',batchSelect('review-batch'))}${field('review-filter','Review status','<select id="review-filter"><option value="">All batches</option><option>Awaiting review</option><option>Approved</option><option>Changes requested</option></select>')}</div><div id="compliance-summary"></div><div id="compliance-evidence"></div><div class="form-grid"><div class="form-group full"><label for="review-notes">Assessment notes</label><textarea id="review-notes" placeholder="Record your findings and any corrections needed"></textarea></div><label class="check-row"><input type="checkbox" id="review-origin"> Origin and harvest reviewed</label><label class="check-row"><input type="checkbox" id="review-inputs"> Linked input evidence reviewed</label></div><div id="review-alert" role="status"></div><div class="form-actions">${button('Approve review','approve-review','','primary')}${button('Request changes','reject-review')}${button('Prepare certificate','prepare-cert')}</div><div id="compliance-list"></div>`);
  const shipmentForm = byId('tr-temp').closest('.form-grid');
  shipmentForm.insertAdjacentHTML('beforeend',field('tr-humidity','Humidity %','<input id="tr-humidity" type="number" min="0" max="100" step="0.1" value="68">'));
  byId('view-transporter-shipments').insertAdjacentHTML('beforeend',panel('Shipment checkpoint history','<div id="shipment-history"></div>'));
  byId('view-transporter-conditions').innerHTML=panel('Transport conditions',`<p class="view-note">Recorded checkpoint conditions. Demo alert thresholds: temperature above 30°C or humidity above 80%. These are illustrative, not product safety standards.</p><div class="toolbar">${field('conditions-batch','Batch',batchSelect('conditions-batch'))}${button('Record another checkpoint','checkpoint-view')}</div><div id="condition-summary"></div><div id="condition-chart"></div><div id="condition-history"></div>`);
  byId('view-retailer-receipts').insertAdjacentHTML('beforeend',panel('Received batches','<div id="receipt-history"></div>'));
  byId('view-retailer-qr').innerHTML=panel('Generate batch verification QR',`<p class="view-note">The QR contains a link to this app and the selected batch. Records are stored in this browser only. Another device needs the app hosted at an accessible address and the same demo data imported.</p><div class="toolbar">${field('qr-batch','Batch',batchSelect('qr-batch'))}${button('Generate QR','generate-qr','','primary')}</div><div id="qr-result" aria-live="polite"></div>`);
  document.querySelectorAll('.form-group').forEach(group=>{
    const label = group.querySelector('label'); const control = group.querySelector('input,select,textarea');
    if(label && control?.id) label.htmlFor=control.id;
  });
  document.querySelectorAll('[id^="tx-search"], #stakeholder-search').forEach(el=>el.addEventListener('input',refreshDashboard));
  document.querySelectorAll('[data-batch-select], #review-filter, #stakeholder-role').forEach(el=>el.addEventListener('change',()=>{
    if(el.id==='review-batch') loadReviewForm();
    if(el.id==='qr-batch') { generatedBatch=''; byId('qr-result').innerHTML=''; }
    refreshDashboard();
  }));
  document.addEventListener('click',dashboardAction);
  document.addEventListener('agrichain:change',refreshDashboard);
  window.addEventListener('hashchange',readRoute);
  document.addEventListener('keydown',event=>{ if(event.key==='Escape') closeModal(); });
  document.querySelector('.site-footer').insertAdjacentHTML('beforeend',`<div class="form-actions">${button('Export demo data','export-data')}${button('Import demo data','import-data')}<input type="file" accept="application/json,.json" id="import-data-file" hidden></div>`);
  byId('import-data-file').addEventListener('change',importDemoData);
  dashboardsReady = true;
  refreshDashboard(); loadReviewForm(); readRoute();
  sensorTimer = setInterval(()=>{
    if(!IS_LIVE && feedEnabled && !document.hidden && byId('screen-farmer').classList.contains('active') && currentViews.farmer==='iot' && byId('iot-batch').value) refreshSensors(false);
  },5000);
  window.addEventListener('pagehide',()=>clearInterval(sensorTimer));
  window.addEventListener('storage',event=>{
    if(IS_LIVE || event.key!==STORAGE_KEY || !event.newValue) return;
    try { Object.assign(state,JSON.parse(event.newValue)); synchronizeRecords(); refreshDashboard(); loadReviewForm(); } catch(error) { console.warn('Cannot refresh shared demo state',error); }
  });
}
function openDashboard(role, view, updateRoute = true) {

  if(!dashboardViews[role]?.some(([key])=>key===view)) return;
  currentViews[role]=view;
  byId(`screen-${role}`).querySelectorAll('.dashboard-view').forEach(el=>el.hidden=el.id!==`view-${role}-${view}`);
  byId(`screen-${role}`).querySelectorAll('.side-link').forEach(el=>{
    const active = el.dataset.view===view;
    el.classList.toggle('active',active);
    if(active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
  });
  const label = dashboardViews[role].find(([key])=>key===view)[1];
  byId(`screen-${role}`).querySelector('.app-title h1').textContent=label;
  showScreen(role);
  if(view==='compliance') loadReviewForm();
  if(updateRoute) history.replaceState(null,'',`#workspace/${role}/${view}`);
}
function readRoute() {
  const parts = location.hash.slice(1).split('/');
  if(parts[0]==='workspace') openDashboard(parts[1],parts[2],false);
  if(parts[0]==='verify' && parts[1]) {
    try { previewBatch(decodeURIComponent(parts[1]),false); } catch(error) { toast('Invalid verification link'); }
  }
}
function updateBatchOptions() {
  document.querySelectorAll('[data-batch-select]').forEach(select=>{
    const value=select.value;
    const role=select.closest('.screen')?.id.slice(7),pool=window.AgriJourney&&role&&role!=='consumer'?AgriJourney.batches(role):state.batches;
    const prefix=select.dataset.batchSelect==='all' ? '<option value="">All batches</option>' : (!state.batches.length ? '<option value="">Register a batch first</option>' : '');
    const options=prefix+pool.map(b=>`<option value="${safe(b.id)}">${safe(b.id)} · ${safe(b.name)}</option>`).join('');
    if(select.innerHTML!==options) { select.innerHTML=options; if([...select.options].some(o=>o.value===value)) select.value=value; }
  });
}
function refreshDashboard() {
  if(!dashboardsReady) return;
  updateBatchOptions(); renderStakeholders(); renderLedger('admin'); renderLedger('supplier'); renderLedger('farmer');
  renderInputsTable(); renderBatchesTable(); renderCertsTable(); renderIoT(); renderCompliance(); renderLogistics();
  const all=ledgerRecords();
  const kpis=byId('screen-admin').querySelectorAll('.kpi strong');
  kpis[0].textContent=state.users.length;
  kpis[1].textContent=new Set(state.users.map(u=>u.role)).size;
  kpis[2].textContent='Simulation';
  byId('screen-admin').querySelector('.kpi:last-child small').textContent='Local browser ledger';
  byId('screen-admin').querySelector('.activity-list').innerHTML=all.slice(0,5).map(r=>`<div><span class="activity-icon"><svg><use href="#i-blocks"></use></svg></span><p><strong>${safe(r.event)}</strong><small>${safe(r.reference)}</small></p><time>${safe(r.timestamp ? new Date(r.timestamp).toLocaleTimeString() : 'Legacy')}</time></div>`).join('') || empty('No activity yet.');
  if(byId('screen-consumer').classList.contains('active') && byId('verify-id').value) verifyProduct();
}
function renderStakeholders() {
  const query=byId('stakeholder-search').value.trim().toLowerCase(), role=byId('stakeholder-role').value;
  const users=state.users.filter(u=>(!role || u.role===role) && `${u.name} ${u.address}`.toLowerCase().includes(query));
  byId('admin-table-body').innerHTML=users.map(u=>`<tr><td>${safe(u.name)}</td><td class="hash">${safe(u.address)}</td><td>${safe(u.role)}</td><td><span class="badge">${safe(u.status || 'Active')}</span></td><td>${safe(u.block)}</td><td>${button(shortHash(u.txHash,6),'transaction',u.txHash)}</td></tr>`).join('') || '<tr><td colspan="6">No matching stakeholders.</td></tr>';
}
// The original navigation calls this name; use the same live registry everywhere.
renderAdminTable = function() { if(dashboardsReady) renderStakeholders(); };
function filteredLedger(role) {
  let rows=ledgerRecords();
  if(role==='supplier') rows=rows.filter(r=>r.role==='Supplier');
  if(role==='farmer') {
    const selected=byId('tx-batch-farmer').value;
    const ids=new Set((selected ? batchTransactions(selected) : state.batches.flatMap(b=>batchTransactions(b.id))).map(r=>r.txHash));
    rows=rows.filter(r=>ids.has(r.txHash));
  }
  const query=byId(`tx-search-${role}`).value.trim().toLowerCase();
  return rows.filter(r=>`${r.reference} ${r.event} ${r.role} ${r.txHash} ${r.description}`.toLowerCase().includes(query));
}
function renderLedger(role) {
  byId(`ledger-${role}`).innerHTML=table(['Event / role','Reference','Recorded','Block','Simulated transaction'],filteredLedger(role).map(r=>[
    `${safe(r.event)}<br><small>${safe(r.role)}</small>`,safe(r.reference),safe(dateText(r.timestamp)),safe(r.block),button(shortHash(r.txHash,6),'transaction',r.txHash)
  ]));
}
refreshSensors = function(notify = true) {
  const batchId=byId('iot-batch')?.value || state.batches[0]?.id;
  if(!batchId) { if(notify) toast('Register a batch before collecting sensor readings'); return; }
  const reading={...generateSensorReading(),batchId,timestamp:new Date().toISOString()};
  state.sensorHistory.push(reading);
  const batchReadings=state.sensorHistory.filter(r=>r.batchId===batchId);
  if(batchReadings.length>120) state.sensorHistory=state.sensorHistory.filter(r=>r!==batchReadings[0]);
  saveState();
  for(const [id,key] of [['s-temp','temperature'],['s-hum','humidity'],['s-soil','soil'],['s-gps','gps']]) setText(id,reading[key]);
  if(notify) toast(`Sensor reading saved for ${batchId}`);
  return reading;
};
function chart(readings,key,label,unit) {
  const values=readings.map(r=>Number(r[key])).filter(Number.isFinite);
  if(!values.length) return empty(`No ${label.toLowerCase()} readings yet.`);
  const min=Math.min(...values)-1, max=Math.max(...values)+1;
  const points=values.map((v,i)=>`${20+i*560/Math.max(1,values.length-1)},${125-(v-min)/(max-min)*100}`).join(' ');
  return `<figure class="history-chart"><figcaption>${safe(label)} (${safe(unit)}) · ${values.length} readings · ${Math.min(...values).toFixed(1)}–${Math.max(...values).toFixed(1)} ${safe(unit)}</figcaption><svg viewBox="0 0 600 150" role="img" aria-label="${safe(label)} history, oldest to newest"><path d="M20 20V130H580" stroke="#dfe6e1"/><polyline points="${points}" fill="none" stroke="#1f6b45" stroke-width="2.5"/>${values.length===1 ? `<circle cx="20" cy="${125-(values[0]-min)/(max-min)*100}" r="4" fill="#1f6b45"/>` : ''}</svg><small>Oldest → newest (equally spaced readings)</small></figure>`;
}
function sensorTable(records) {
  return table(['Recorded','Temperature °C','Humidity %','Soil %','GPS'],[...records].reverse().map(r=>[safe(dateText(r.timestamp)),safe(r.temperature),safe(r.humidity),safe(r.soil),safe(r.gps)]));
}
function renderIoT() {
  const id=byId('iot-batch').value, readings=state.sensorHistory.filter(r=>r.batchId===id), latest=readings.at(-1);
  for(const [element,key] of [['s-temp','temperature'],['s-hum','humidity'],['s-soil','soil'],['s-gps','gps']]) setText(element,latest?.[key] ?? '—');
  byId('feed-status').textContent=!id ? 'No batch selected' : `${feedEnabled ? 'Live simulation' : 'Feed paused'} · ${latest ? 'Last update: '+dateText(latest.timestamp) : 'Waiting for first reading'}`;
  byId('iot-current').innerHTML=latest ? `<div class="kpi-row">${[['Temperature',latest.temperature+'°C'],['Humidity',latest.humidity+'%'],['Soil moisture',latest.soil+'%']].map(([name,value])=>`<div class="kpi"><span>${name}</span><strong>${safe(value)}</strong><small>Simulated sensor</small></div>`).join('')}</div><p class="view-note">GPS: ${safe(latest.gps)}</p>` : empty('Take a reading or wait for the live feed.');
  byId('iot-chart').innerHTML=chart(readings,'temperature','Temperature','°C')+chart(readings,'humidity','Humidity','%');
  byId('iot-history').innerHTML=sensorTable(readings);
}
renderConsumerSensors = function(batchId) {
  const records=state.sensorHistory.filter(r=>r.batchId===batchId).slice(-4);
  byId('v-sensors').innerHTML=records.length ? records.map(r=>`<div class="sensor-tile"><div class="val">${safe(r.temperature)}°C</div><div class="unit">${safe(dateText(r.timestamp))}</div><div class="label">Humidity ${safe(r.humidity)}% · Soil ${safe(r.soil)}%<br>GPS ${safe(r.gps)}</div></div>`).join('') : empty('No batch-specific sensor readings recorded. Legacy unassigned readings are not evidence for this batch.');
};
function loadReviewForm() {
  const review=state.reviews[byId('review-batch').value];
  byId('review-notes').value=review?.notes || '';
  byId('review-origin').checked=!!review?.origin;
  byId('review-inputs').checked=!!review?.inputs;
  setAlert('review-alert');
}
function renderCompliance() {
  const id=byId('review-batch').value, batch=state.batches.find(b=>b.id===id), review=state.reviews[id], cert=activeCertificate(id);
  byId('compliance-summary').innerHTML=batch ? `<p><span class="badge">${safe(review?.status || 'Awaiting review')}</span> · ${safe(batch.name)} · ${cert ? 'Active certificate: '+safe(cert.id) : 'No active certificate'}</p><p class="view-note">Origin: ${safe(batch.location)} · Harvest: ${safe(batch.harvest)} · ${review ? 'Last review: '+safe(dateText(review.timestamp)) : 'No assessment saved'}</p>` : empty('Register a batch to begin its review.');
  const inputs=state.inputs.filter(i=>batch?.inputIds?.includes(i.id));
  const certs=state.certs.filter(c=>c.batchId===id);
  byId('compliance-evidence').innerHTML=table(['Input','Compliance','Supporting document CID'],inputs.map(i=>[safe(i.id),safe(i.compliance),`<code class="breakable">${safe(i.cid || 'No CID supplied')}</code>`])) + (certs.length ? table(['Certificate','Evidence filename','Document CID'],certs.map(c=>[safe(c.id),safe(c.evidenceName || 'Legacy evidence reference'),`<code class="breakable">${safe(c.cid)}</code>`])) : '') + '<p class="view-note">Document names and CIDs are demo references. Files are not uploaded to IPFS.</p>';
  const filter=byId('review-filter').value;
  byId('compliance-list').innerHTML=table(['Batch','Review','Certification','Action'],state.batches.filter(b=>!filter || (state.reviews[b.id]?.status || 'Awaiting review')===filter).map(b=>[safe(b.id),safe(state.reviews[b.id]?.status || 'Awaiting review'),activeCertificate(b.id) ? 'Active' : 'Pending / expired',button('Review','review-batch',b.id)]));
}
function saveReview(status) {
  const id=byId('review-batch').value, notes=byId('review-notes').value.trim(), origin=byId('review-origin').checked, inputs=byId('review-inputs').checked;
  if(!id) { setAlert('review-alert','error','Choose a registered batch.'); return; }
  const batch=state.batches.find(b=>b.id===id);
  const linked=state.inputs.filter(i=>batch.inputIds?.includes(i.id));
  if(!notes || (status==='Approved' && (!origin || !inputs || !linked.length || linked.some(i=>i.compliance!=='Compliant')))) {
    setAlert('review-alert','error','Add assessment notes. Approval also requires both checks and linked compliant input records.'); return;
  }
  const review={batchId:id,status,notes,origin,inputs,timestamp:new Date().toISOString(),txHash:fakeTxHash(),block:fakeBlock()};
  state.reviews[id]=review; state.reviewEvents.push({...review}); saveState();
  setAlert('review-alert','success',`${id}: ${status}.`);
}
function shipmentRows(records) {
  return [...records].reverse().map(r=>[safe(r.batchId),safe(dateText(r.timestamp)),safe(r.location),safe(r.status),safe(r.temperature),safe(r.humidity ?? 'Not recorded'),button(shortHash(r.txHash,6),'transaction',r.txHash)]);
}
function renderLogistics() {
  const headers=['Batch','Recorded','Location','Status','°C','Humidity %','Transaction'];
  byId('shipment-history').innerHTML=table(headers,shipmentRows(state.shipments));
  byId('receipt-history').innerHTML=table(['Batch','Product','Outlet','Received','Verification'],[...state.retailReceipts].reverse().map(r=>[safe(r.batchId),safe(state.batches.find(b=>b.id===r.batchId)?.name),safe(r.outlet),safe(dateText(r.timestamp)),button('Generate QR','receipt-qr',r.batchId)]));
  const id=byId('conditions-batch').value, records=state.shipments.filter(r=>r.batchId===id), latest=records.at(-1);
  const alert=latest && (Number(latest.temperature)>30 || Number(latest.humidity)>80);
  byId('condition-summary').innerHTML=latest ? `<div class="alert alert-${alert ? 'error' : 'info'}">${alert ? 'Condition alert: demo threshold exceeded.' : 'Latest checkpoint within demo thresholds.'} ${safe(latest.status)} · ${safe(latest.location)} · ${safe(dateText(latest.timestamp))}</div>` : empty('No shipment checkpoint recorded for this batch.');
  byId('condition-chart').innerHTML=chart(records,'temperature','Transport temperature','°C');
  byId('condition-history').innerHTML=table(headers,shipmentRows(records));
}
function previewBatch(id, updateRoute = true) {
  id=String(id || '').trim().toUpperCase();
  if(!id) { toast('Enter or select a batch to preview'); return; }
  selectRole('consumer'); byId('verify-id').value=id; verifyProduct();
  if(updateRoute) history.replaceState(null,'',`#verify/${encodeURIComponent(id)}`);
}
function generateQR() {
  const id=byId('qr-batch').value, batch=state.batches.find(b=>b.id===id);
  if(!batch) { toast('Register a batch first'); return; }
  const url=new URL(location.href); url.hash=`verify/${encodeURIComponent(id)}`;
  const qr=qrcode(0,'M'); qr.addData(url.href); qr.make();
  generatedBatch=id;
  byId('qr-result').innerHTML=`<div class="qr-layout"><div class="qr-code">${qr.createSvgTag({cellSize:4,margin:16,scalable:true})}</div><div><span class="badge">${activeCertificate(id) ? 'Active certification' : 'Certification pending / expired'}</span><h3>${safe(batch.name)}</h3><p>${safe(id)} · ${safe(batch.stage)}</p><label for="qr-url">Verification link</label><input id="qr-url" readonly value="${safe(url.href)}"><div class="form-actions">${button('Preview consumer view','preview-qr','','primary')}${button('Download QR SVG','download-qr')}${button('Copy link','copy-qr')}</div><p class="view-note">${location.protocol==='file:' ? 'A file link works only on this computer. Serve the project over HTTP to share its URL.' : 'The destination browser must contain this batch’s saved records.'}</p></div></div>`;
}
function downloadFile(name,content,type) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function importDemoData(event) {
  try {
    const file=event.target.files[0]; if(!file) return;
    if(file.size>5000000) throw new Error('Choose a JSON export smaller than 5 MB.');
    const data=JSON.parse(await file.text());
    for(const key of ['users','inputs','batches','certs','sensorHistory','shipments','retailReceipts']) if(!Array.isArray(data[key])) throw new Error('This is not a complete AgriChain data export.');
    for(const key of ['users','inputs','batches','certs','sensorHistory','shipments','retailReceipts']) {
      if(data[key].some(record=>!record || typeof record!=='object' || Array.isArray(record))) throw new Error('Invalid record in '+key+'.');
    }
    for(const [key,prefix] of [['inputs','INP'],['batches','BATCH'],['certs','CERT']]) {
      if(data[key].some(record=>!new RegExp('^'+prefix+'-\\d+$').test(record.id))) throw new Error('Invalid record ID in '+key+'.');
      if(new Set(data[key].map(record=>record.id)).size!==data[key].length) throw new Error('Duplicate IDs in '+key+'.');
    }
    if(!confirm('Replace this browser’s demo records with the imported export? Export current data first if you need to keep it.')) return;
    Object.assign(state,structuredClone(defaultState),{reviews:{},reviewEvents:[]},data); synchronizeRecords(); saveState(); loadReviewForm(); toast('Demo data imported');
  } catch(error) { toast(`Import failed: ${error.message}`); }
  event.target.value='';
}
async function dashboardAction(event) {
  const target=event.target.closest('[data-action]'); if(!target) return;
  const {action,value}=target.dataset;
  if(action==='register-view') { openDashboard('admin','overview'); byId('reg-name').focus(); }
  if(action==='transaction') { const r=ledgerRecords().find(r=>r.txHash===value); if(r) showModal(r.txHash,r.block); }
  if(action==='toggle-feed') { feedEnabled=!feedEnabled; target.textContent=feedEnabled ? 'Pause feed' : 'Resume feed'; renderIoT(); }
  if(action==='take-reading') refreshSensors();
  if(action==='approve-review') saveReview('Approved');
  if(action==='reject-review') saveReview('Changes requested');
  if(action==='review-batch') { byId('review-batch').value=value; loadReviewForm(); renderCompliance(); }
  if(action==='prepare-cert') { const id=byId('review-batch').value; if(id) { openDashboard('certifier','certificates'); byId('cert-batch').value=id; } }
  if(action==='checkpoint-view') { const id=byId('conditions-batch').value; openDashboard('transporter','shipments'); byId('tr-batch').value=id; byId('tr-location').focus(); }
  if(action==='receipt-qr') { openDashboard('retailer','qr'); byId('qr-batch').value=value; generateQR(); }
  if(action==='generate-qr') generateQR();
  if(action==='preview-qr') previewBatch(generatedBatch);
  if(action==='download-qr') downloadFile(`${generatedBatch}-verification.svg`,byId('qr-result').querySelector('svg').outerHTML,'image/svg+xml');
  if(action==='copy-qr') {
    try { await navigator.clipboard.writeText(byId('qr-url').value); toast('Verification link copied'); }
    catch(error) { byId('qr-url').select(); toast('Select and copy the verification link'); }
  }
  if(action==='export-data') downloadFile('agrichain-demo-data.json',JSON.stringify(state,null,2),'application/json');
  if(action==='import-data') byId('import-data-file').click();
  if(action==='export-ledger') {
    const quote = value => '"'+String(value ?? '').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
    const csv=[['Event','Role','Reference','Timestamp','Block','Transaction'],...filteredLedger(value).map(r=>[r.event,r.role,r.reference,r.timestamp,r.block,r.txHash])].map(row=>row.map(quote).join(',')).join('\r\n');
    downloadFile(`${value}-transactions.csv`,csv,'text/csv');
  }
}
