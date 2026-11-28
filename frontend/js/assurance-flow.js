/* V4 final certification follows controlled packing; earlier registries retain their rules. */
window.AgriAssurance=(()=>{
 const $=id=>document.getElementById(id),live=()=>window.agriChainConnection;
 const v4=()=>live()?.config?.version>=4,admin=()=>!!live()?.ready&&live()?.roles?.includes('ADMIN');
 const selected=id=>state.batches.find(b=>b.id===$(id)?.value);
 const approved=b=>!!b&&state.reviews[b.id]?.status==='Approved'&&String(state.reviews[b.id]?.numericId)===String(b.latestReviewId);
 const controlled=b=>v4()&&b?.assurance===1;
 const packReady=b=>controlled(b)?approved(b)&&b.packing?.received:!!b&&!!activeCertificate(b.id);
 const certReady=b=>approved(b)&&(!controlled(b)||b.packing?.packed);
 let ready=false;
 function note(id,anchor,message){let e=$(id);if(!e){e=document.createElement('p');e.id=id;e.className='next-action';e.setAttribute('role','status');anchor.before(e);}e.textContent=message;return e;}
 const oldShow=showScreen;showScreen=name=>{if(name==='admin'&&!admin()){toast('The Admin workspace requires the Admin wallet.');return oldShow('home');}return oldShow(name);};
 const oldOpen=openDashboard;openDashboard=(role,view,update=true)=>{if(role==='admin'&&!admin()){toast('The Admin workspace requires the Admin wallet.');return oldShow('home');}return oldOpen(role,view,update);};
 function render(){if(!ready)return;
  document.querySelectorAll('[onclick*="selectRole(\'admin\')"],[onclick*="selectRole(&quot;admin&quot;)"]').forEach(e=>e.hidden=!admin());
  if(!admin()){for(const id of ['admin-table-body','stakeholder-table','admin-ledger'])$(id)?.replaceChildren();if($('screen-admin')?.classList.contains('active'))oldShow('home');}
  const b=selected('review-batch');const next=document.querySelector('[data-action="prepare-cert"]');next.textContent='Continue to certificate';next.disabled=!certReady(b)||!live()?.roles?.includes('CERTIFIER')||live()?.config?.readOnly;
  note('certificate-next-step',next.closest('.form-actions'),!b?'Select a batch to begin its compliance review.':!approved(b)?'Complete the compliance review first.':controlled(b)&&!b.packing?.packed?'Preliminary approval recorded. The packager must check receipt and seal the goods before final certification.':'Review complete. Continue to the certificate form.');
  const c=selected('cert-batch');const issue=document.querySelector('[onclick="issueCert()"]');if(issue)issue.disabled=!certReady(c)||!live()?.ready||live()?.busy||live()?.config?.readOnly||!live()?.roles?.includes('CERTIFIER');
  if(issue)note('final-certificate-status',issue.closest('.form-actions')||issue,!c?'Select an approved batch.':certReady(c)?'Ready for final certification. Review the recorded evidence before signing.':'Final certificate unavailable: finish compliance'+(controlled(c)?', receipt checks and packaging.':'.'));
  let manifest=$('final-certificate-packages');if(!manifest&&issue){manifest=document.createElement('div');manifest.id='final-certificate-packages';$('final-certificate-status').after(manifest);}if(manifest)manifest.innerHTML=controlled(c)?table(['Package','Quantity','Seal'],(c.packages||[]).map(p=>[safe(p.id),safe(AgriProducts.label(p.quantity,c.productUnit)),safe(p.seal)])):'';
  if(!v4())return;
  $('next-packager').textContent='Receive inspection-approved goods, confirm they match, then package and seal them. Release only after final certification.';
  $('next-farmer').textContent='Register the batch for compliance review. Controlled goods need checked facility receipt and sealed packages before final certification.';
  const f=selected('facility-batch'),receipt=$('facility-submit');receipt.disabled=!approved(f)||!!f?.packing?.received||!live()?.ready||live()?.busy||live()?.config?.readOnly||!live()?.roles?.includes('PACKAGER');
  note('facility-approval-status',receipt,!f?'Choose an assigned batch.':!approved(f)?'Receipt locked: the certifier must give preliminary inspection approval first.':f.packing?.received?'Receipt checks already recorded.':'Check the delivered goods against the preliminary inspection. Stop if the goods, quantity or transfer seals do not match.');
  $('facility-match').disabled=receipt.disabled;
  for(const prefix of ['fp','pk']){const batch=selected(prefix+'-batch');if(controlled(batch)){const status=$(prefix+'-certificate-gate');if(status)status.textContent=!approved(batch)?'Packaging locked: preliminary inspection approval is required.':!batch.packing.received?'Packaging locked: confirm matching goods at the facility first.':batch.packing.packed?'Packages recorded. Ask the certifier for the final certificate before release.':'Preliminary approval and receipt checks complete. Record sealed packages; release waits for the final certificate.';}}
  const receiptNote=$('facility-notes').closest('.panel').querySelector('.view-note');if(receiptNote)receiptNote.textContent='Receive only after preliminary inspection approval. Check identity, quantity, condition and any temporary transfer seals. Keep the goods under organisational custody from receipt through handover.';
  for(const prefix of ['fp','pk']){const label=$(prefix+'-custody').closest('label');label.lastChild.textContent=' I confirm these match the inspection-approved goods and organisational custody has remained controlled since receipt.';}
 }
 const permissions=AgriExperience.permissions;AgriExperience.permissions=()=>{permissions();render();};
 const oldRefresh=refreshDashboard;refreshDashboard=()=>{oldRefresh();render();};
 const verify=verifyProduct;verifyProduct=()=>{verify();const detail=$('package-verification');if(!detail?.textContent)return;const b=AgriPackages.batchForSeal($('verify-id').value.trim().toUpperCase());if(!b)return;const e=document.createElement('p');e.className='view-note';e.textContent=b.inputIds?.length?'Linked supplier inputs: '+b.inputIds.join(', '):'Producer declaration — no external inputs used: '+(b.inputReason||b.productionNotes||'No supporting explanation available.');detail.append(e);};
 const prepare=AgriExperience.prepare;AgriExperience.prepare=alert=>{if(v4()&&alert==='facility-alert'&&!$('facility-match').checked)throw Error('Confirm that the delivered goods match the preliminary inspection. Stop and contact the certifier if they differ.');if(alert==='cert-alert'&&!certReady(selected('cert-batch')))throw Error('Finish the review and required controlled packaging before final certification.');return prepare(alert);};
 document.addEventListener('DOMContentLoaded',()=>{
  dashboardViews.certifier=[['compliance','Compliance'],['certificates','Certificates']];currentViews.certifier='compliance';
  const complianceLink=document.querySelector('#screen-certifier [data-view="compliance"]');const certificateLink=document.querySelector('#screen-certifier [data-view="certificates"]');certificateLink.before(complianceLink);
  $('facility-submit').before(Object.assign(document.createElement('div'),{innerHTML:'<label class="check-row"><input id="facility-match" type="checkbox"> I checked product identity, quantity, condition and transfer seals against the preliminary inspection; all match.</label>'}));
  $('facility-batch').addEventListener('change',()=>$('facility-match').checked=false);
  document.addEventListener('change',render);document.addEventListener('click',()=>queueMicrotask(render));
  ready=true;render();
 });
 return {packReady,controlled,approved,render};
})();
