/* Administrator-only website explorer. Blockchain RPC itself remains publicly readable. */
(()=>{
 const $=id=>document.getElementById(id),escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const short=s=>s.slice(0,10)+'…'+s.slice(-6),label=id=>'BATCH-'+String(id).padStart(3,'0');
 let provider,contract,config,events=[],batches=[],busy=false;
 async function json(url){const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Could not load '+url);return r.json();}
 async function metadata(ref){if(!/^ipfs:\/\/bafkrei[a-z2-7]{52}$/.test(ref))return {};try{return(await json('/api/storage/metadata/'+ref.slice(7))).data;}catch{return {};}}
 async function refresh(){
  if(busy)return;busy=true;$('review-refresh').disabled=true;$('review-batch-select').disabled=true;
  try{
   const session=await json('/api/admin/session');const accounts=await window.ethereum?.request({method:'eth_accounts'});if(accounts?.[0]?.toLowerCase()!==session.wallet.toLowerCase()){await fetch('/api/admin/logout',{method:'POST'});location.reload();return;}
   config=await AgriRegistries.load();if(config.chainId!==31337)throw Error('Expected chain 31337.');
   if(provider)provider.destroy();provider=new ethers.JsonRpcProvider((await AgriShared.connection()).rpcUrl,undefined,{cacheTimeout:-1,batchMaxCount:1});
   if((await provider.getNetwork()).chainId!==31337n)throw Error('Incorrect RPC network.');
   const deployment=await provider.getTransactionReceipt(config.transactionHash);if(!deployment||deployment.contractAddress?.toLowerCase()!==config.address.toLowerCase())throw Error('Contract is missing. Check the saved chain and selected registry; do not redeploy to restore records.');
   contract=new ethers.Contract(config.address,config.abi,provider);const block=await provider.getBlockNumber(),read=(method,...args)=>contract[method](...args,{blockTag:block});
   events=(await provider.getLogs({address:config.address,fromBlock:config.deploymentBlock,toBlock:block})).map(log=>{try{return {...log,event:contract.interface.parseLog(log)};}catch{return null;}}).filter(e=>e?.event);
   const count=await read('nextBatchId');batches=[];
   for(let id=1n;id<count;id++){
    const r=await read('getBatch',id),data=await metadata(r.metadataCID);let certificate=null;
    if(r.currentCertificateId>0n){const c=await read('getCertificate',r.currentCertificateId);certificate={id:String(c.id),valid:await read('isCertificateValid',c.id),data:await metadata(c.evidenceCID),reference:c.evidenceCID};}
    const product=config.version>=2 ? await read('getProduct',id) : null;
    const packages=config.version>=3?await Promise.all((await read('getPackages',id)).map(p=>read('getPackageJourney',p.id))):[];
    batches.push({packages,product,id:String(id),name:data.name||label(id)+' · legacy metadata unavailable',data,record:r,certificate});
   }
   const old=$('review-batch-select').value,preferred=batches.find(b=>b.name.startsWith('Supervisor Demo'));
   $('review-batch-select').innerHTML=batches.map(b=>`<option value="${b.id}">${escape(label(b.id)+' · '+b.name)}</option>`).join('');
   $('review-batch-select').value=batches.some(b=>b.id===old)?old:preferred?.id||batches.at(-1)?.id||'';
   $('review-metrics').innerHTML=`<article><small>CONFIRMED BLOCK HEIGHT</small><strong>${block}</strong><small>Local Ethereum · 31337</small></article><article><small>REGISTRY TRANSACTIONS</small><strong>${new Set(events.map(e=>e.transactionHash)).size}</strong><small>${batches.length} batches · ${events.length} events</small></article><article><small>DEPLOYED CONTRACT</small><strong>AgriChainRegistry</strong><small>${escape(config.address)}</small></article>`;
   $('review-status').className='';$('review-status').textContent='Connected · records read at block '+block+' · '+new Date().toLocaleTimeString();render();
  }catch(error){batches=[];events=[];$('review-batch-select').innerHTML='';$('review-metrics').innerHTML='';$('receipt-dialog').close();$('review-status').className='review-error';$('review-status').textContent='Connection unavailable: '+(error.shortMessage||error.message)+'. Keep both servers running.';$('review-product').innerHTML='<p>Current verification is unavailable. Refresh after restoring the connection.</p>';$('review-transactions').innerHTML='';$('review-consumer').removeAttribute('href');}
  finally{busy=false;$('review-refresh').disabled=false;$('review-batch-select').disabled=!batches.length;}
 }
 function render(){
  const b=batches.find(b=>b.id===$('review-batch-select').value);
  if(!b){$('review-product').textContent='Prepare a demonstration batch first.';$('review-consumer').removeAttribute('href');return;}
  const c=b.certificate,url=new URL('/?mode=live',location.origin);url.searchParams.set('chain','31337');url.searchParams.set('contract',config.address);url.hash='verify/'+label(b.id);$('review-consumer').href=url.href;
  $('review-product').innerHTML=`<h3>${escape(b.name)}</h3><div class="review-facts"><span>${label(b.id)}</span><span>${b.product ? (Number(b.product.quantity)/(Number(b.product.unit)===2?1:1000))+' '+['kg','L','items'][Number(b.product.unit)] : Number(b.record.weightGrams)/1000+' kg'}</span><span>${config.version>=3?'Certificate batch · see packages below':['Registered','In transit','Delivered','Received by retailer'][Number(b.record.custody)]}</span><span>${c?.valid?'Current certificate valid':'No current valid certificate'}</span></div><p>${escape(b.data.location||'Legacy location metadata unavailable')} · ${escape(b.data.variety||'Variety not available')}</p><p>Metadata reference: <code>${escape(b.record.metadataCID)}</code></p>${c?`<p>Certificate ${c.id} · ${escape(c.data.body||'Issuer metadata unavailable')}</p>`:''}${c?.data.evidence?`<a class="btn btn-secondary" href="/api/storage/document/${escape(c.reference.slice(7))}">Download sample certificate evidence</a>`:''}`;
  if(config.version>=3)$('review-product').insertAdjacentHTML('beforeend','<h4>Independent package journeys</h4><div class="table-wrap"><table><thead><tr><th>Seal</th><th>Quantity</th><th>Status</th><th>Transporter</th><th>Retailer</th></tr></thead><tbody>'+b.packages.map(p=>`<tr><td>${escape(p.seal)}</td><td>${Number(p.quantity)/(Number(b.product.unit)===2?1:1000)} ${['kg','L','items'][Number(b.product.unit)]}</td><td>${p.cancelled?'Cancelled':p.onHold?'On hold':['Ready','In transit','Delivered','Received'][Number(p.custody)]}</td><td>${escape(p.transporter)}</td><td>${escape(p.retailer)}</td></tr>`).join('')+'</tbody></table></div>');
  const inputs=new Set(b.record.inputIds.map(String));
  const relevant=$('review-filter').checked?events.filter(e=>String(e.event.args.batchId)===b.id||(e.event.args.inputId!==undefined&&inputs.has(String(e.event.args.inputId)))):events;
  const grouped=new Map();for(const e of relevant){if(!grouped.has(e.transactionHash))grouped.set(e.transactionHash,{...e,names:[]});grouped.get(e.transactionHash).names.push(e.event.name);}
  $('review-transactions').innerHTML=[...grouped.values()].reverse().map(e=>`<tr><td>${e.blockNumber}</td><td>${escape(e.names.join(', '))}</td><td><button class="btn btn-secondary btn-sm" data-receipt="${e.transactionHash}">${short(e.transactionHash)}</button></td><td>Open receipt</td></tr>`).join('')||'<tr><td colspan="4">No events for this selection.</td></tr>';
 }
 async function receipt(hash){
  $('receipt-content').textContent='Reading the transaction and receipt…';$('receipt-dialog').showModal();
  try{
   const [tx,r]=await Promise.all([provider.getTransaction(hash),provider.getTransactionReceipt(hash)]);if(!tx||!r)throw Error('Receipt is unavailable.');
   const details=events.filter(e=>e.transactionHash===hash).map(e=>({event:e.event.name,fields:Object.fromEntries(e.event.fragment.inputs.map((input,i)=>[input.name,String(e.event.args[i])]))}));
   $('receipt-content').innerHTML=`<dl>${[['Hash',hash],['Status',r.status===1?'Confirmed successfully':'Reverted'],['Block',r.blockNumber],['From',tx.from],['To',tx.to],['Gas used',String(r.gasUsed)],['Network','Local chain 31337']].map(([k,v])=>`<dt>${k}</dt><dd><code>${escape(v)}</code></dd>`).join('')}</dl><h3>Decoded contract events</h3><pre>${escape(JSON.stringify(details,null,2))}</pre>`;
  }catch(error){$('receipt-content').textContent=error.shortMessage||error.message;}
 }
 $('review-refresh').onclick=refresh;$('review-batch-select').onchange=render;$('review-filter').onchange=render;$('receipt-close').onclick=()=>$('receipt-dialog').close();document.addEventListener('click',e=>{const target=e.target.closest('[data-receipt]');if(target)receipt(target.dataset.receipt);});
 window.ethereum?.on?.('accountsChanged',async()=>{document.querySelector('main').hidden=true;await fetch('/api/admin/logout',{method:'POST'});location.reload();});window.ethereum?.on?.('chainChanged',()=>location.reload());
 window.addEventListener('pagehide',()=>provider?.destroy());refresh();
})();
