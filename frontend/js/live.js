/* Local-chain adapter. Demo mode keeps the original handlers and storage. */
(() => {
  const original = { verifyProduct, ledgerRecords, filteredLedger, refreshDashboard, generateQR, readRoute, renderIoT, renderCompliance, renderConsumerCert, renderLedger };
  const roleNames = ['Input Supplier','Producer','Certifier','Transporter','Retailer','Packager'];
  const roleKeys = ['SUPPLIER','FARMER','CERTIFIER','TRANSPORTER','RETAILER','PACKAGER'];
  const fmt = (prefix,id) => `${prefix}-${String(id).padStart(3,'0')}`;
  const iso = seconds => new Date(Number(seconds)*1000).toISOString();
  const value = id => document.getElementById(id)?.value.trim() || '';
  const same = (a,b) => String(a).toLowerCase()===String(b).toLowerCase();
  const live = { ready:false,busy:false,syncing:false,account:'',roles:[],events:[],config:null,provider:null,contract:null,wallet:null,revision:0 };
  // Exposes connection status only; no keys or unlocked RPC signers are used here.
  window.agriChainConnection = live;
  window.agriChainActions = {write,metadataRef,value,positive,numericId,required,same,metadata};

  document.addEventListener('DOMContentLoaded', async () => {
    const bar=document.createElement('section');bar.className='chain-toolbar';bar.id='chain-toolbar';
    bar.innerHTML=IS_LIVE ? `<div><strong>Local blockchain · 31337</strong><span id="chain-status" role="status">Loading contract records…</span><code id="chain-address"></code></div><div class="chain-actions"><button class="btn btn-primary" id="connect-wallet">Connect MetaMask</button><button class="btn btn-secondary" id="switch-chain">Select local network</button><button class="btn btn-secondary" id="refresh-chain">Refresh records</button></div><p id="transaction-status" role="status" aria-live="polite"></p>` : `<div><strong>Demo mode</strong><span>Simulated records saved in this browser.</span></div><a class="btn btn-primary" href="?mode=live">Open local blockchain</a>`;
    document.querySelector('.site-header').after(bar);
    if(!IS_LIVE) return;
    installLiveUI();
    byId('connect-wallet').onclick=connectWallet;
    byId('switch-chain').onclick=switchChain;
    byId('refresh-chain').onclick=()=>{AgriChainStorage.retry();sync().catch(report);};
    await AgriChainStorage.init();
    try {
      live.config=await AgriRegistries.load();
      if(live.config.chainId!==31337 || !ethers.isAddress(live.config.address)) throw Error('Invalid local deployment configuration.');
      const params=new URLSearchParams(location.search);
      if((params.has('chain') && params.get('chain')!=='31337') || (params.has('contract') && !same(params.get('contract'),live.config.address))) throw Error('This verification link belongs to another deployment. Load its matching configuration.');
      live.provider=new ethers.JsonRpcProvider((await AgriShared.connection()).rpcUrl,undefined,{cacheTimeout:-1,batchMaxCount:1});
      live.contract=new ethers.Contract(live.config.address,live.config.abi,live.provider);
      byId('chain-address').textContent=live.config.address;
      if(window.ethereum) {
        window.ethereum.on('accountsChanged',()=>walletChanged().catch(report));
        window.ethereum.on('chainChanged',()=>walletChanged().catch(report));
        window.ethereum.on('disconnect',()=>{live.account='';live.roles=[];live.revision++;permissions();});
        await walletChanged().catch(error=>txStatus(explain(error)));
      }
      await sync();
      readRoute();
      window.__chainTimer=setInterval(()=>{if(!document.hidden && !live.busy) sync().catch(report);},15000);
    } catch(error) { report(error); }
    window.addEventListener('pagehide',()=>{clearInterval(window.__chainTimer);live.provider?.destroy();});
  });
  if(!IS_LIVE) return;

  function status(message) { if(byId('chain-status')) byId('chain-status').textContent=message; }
  function txStatus(message) { if(byId('transaction-status')) byId('transaction-status').textContent=message; }
  function explain(error) {
    if(error.code===4001 || error.code==='ACTION_REJECTED') return 'Cancelled in MetaMask. No blockchain record was added; any earlier IPFS upload remains public.';
    let name=error.revert?.name;
    let data=error.data || error.info?.error?.data;
    if(typeof data==='object') data=data?.data;
    if(!name && data && live.contract) {try{name=live.contract.interface.parseError(data)?.name;}catch{}}
    const messages={AccessControlUnauthorizedAccount:'This wallet does not have the required role.',NotOwner:'Only the producer who owns this batch can do that.',WrongAssignee:'Use the transporter or retailer assigned to this batch.',WrongInputFarmer:'The linked input belongs to another producer.',WrongCustody:'This action is not allowed at the batch’s current delivery stage.',SelfCertification:'The producer cannot certify their own batch.',ReviewNotApproved:'Use the latest approved compliance review.',NotReviewAuthor:'The certifier who approved this review must issue its certificate.',IncompleteReview:'Complete all required review checks before approval.',NonCompliantInput:'One or more linked inputs are not compliant.',InvalidCertificate:'A current valid certificate is required.',InvalidHarvest:'Harvest/production date must not be in the future. Check the computer and saved-chain clocks.',InvalidQuantity:'Quantities must be positive and package totals must equal the batch quantity.',UseProductWorkflow:'Use the product and checked-handover forms.',FacilityReceiptRequired:'The assigned packager must receive the goods at the facility before approval.',PackingLocked:'This packing step is already complete or locked. Report a discrepancy rather than changing history.',PackingIncomplete:'Complete packaging, release and the approved review first.',PackageMismatch:'Package IDs, seal numbers or total quantity do not match the recorded packages.',DuplicateSeal:'A seal number was already used. Choose a new unique seal.',InvalidSeal:'Controlled packages need unique uppercase seal numbers (letters, numbers and hyphens).',NotIndependent:'The producer, inspector, packager and collection checker must use the required separate accounts.',OnHold:'This batch is on hold or cancelled. The certifier must review the discrepancy.',InvalidExpiry:'Choose a future certificate expiry.',RecordNotFound:'That record does not exist on this contract.',NotIssuer:'Only the certificate issuer can revoke it.',AlreadyRegistered:'That wallet is already registered.',Unregistered:'Register the participant before assigning it.',MissingAssignment:'Assign a transporter and retailer before collection.',AlreadyRevoked:'This certificate is already revoked.'};
    return messages[name] || error.reason || error.shortMessage || error.message || 'Request failed.';
  }
  function report(error) { status('Connection needs attention: '+explain(error));permissions(); }
  async function walletChanged() {
    const revision=++live.revision;live.roles=[];live.account='';permissions();
    if(!window.ethereum) {permissions();return;}
    const accounts=await window.ethereum.request({method:'eth_accounts'});
    const chain=await window.ethereum.request({method:'eth_chainId'});
    if(revision!==live.revision)return;
    if(BigInt(chain)!==31337n) {permissions();txStatus('MetaMask is on another network. Select AgriChain Local before signing.');return;}
    if(revision!==live.revision)return;
    const account=accounts[0] || '', roles=[];
    live.account=account;
    live.wallet=new ethers.BrowserProvider(window.ethereum,'any');
    if(live.account && live.contract) {
      for(const role of ['ADMIN',...roleKeys]) {
        if(await live.contract.hasRole(role==='ADMIN' ? ethers.ZeroHash : ethers.id(role+'_ROLE'),account)) roles.push(role);
      }
    }
    if(revision!==live.revision)return;
    live.roles=roles;permissions();
    if(live.ready) refreshDashboard();
  }
  async function connectWallet() {
    try {
      if(!window.ethereum) throw Error('Open this page in the browser where you installed MetaMask.');
      await window.ethereum.request({method:'eth_requestAccounts'});
      await walletChanged();
      txStatus(live.account ? 'Wallet connected. Signing is requested only when you submit an action.' : 'Select AgriChain Local in MetaMask.');
    } catch(error) {txStatus(explain(error));}
  }
  async function switchChain() {
    try {
      if(!window.ethereum) throw Error('MetaMask is not available in this browser.');
      try {await window.ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x7a69'}]});}
      catch(error) {
        if(error.code!==4902) throw error;
        await window.ethereum.request({method:'wallet_addEthereumChain',params:[{chainId:'0x7a69',chainName:'AgriChain Local',nativeCurrency:{name:'Local test Ether',symbol:'ETH',decimals:18},rpcUrls:[(await AgriShared.connection()).rpcUrl]}]});
      }
      await walletChanged();
      if(live.account)txStatus('Local network selected. Wallet ready.');
    } catch(error) {txStatus(explain(error));}
  }
  function permissions() {
    document.querySelectorAll('[data-chain-role]').forEach(el=>{
      el.disabled=!!live.config?.readOnly || !live.ready || live.busy || !live.roles.includes(el.dataset.chainRole);
      el.title=el.disabled ? `Connect the ${el.dataset.chainRole.toLowerCase()} wallet on AgriChain Local.` : '';
    });
    window.AgriExperience?.permissions();
    if(byId('connect-wallet')) byId('connect-wallet').textContent=live.account ? `${live.account.slice(0,6)}…${live.account.slice(-4)}` : 'Connect MetaMask';
    document.querySelectorAll('.wallet-badge').forEach(el=>el.textContent=live.account ? `${live.roles.join(', ') || 'Read-only wallet'} · ${live.account.slice(0,6)}…${live.account.slice(-4)}` : 'Read only · connect a role wallet to write');
  }

  const metaKey=()=>`agrichain_metadata:${live.config.chainId}:${live.config.address.toLowerCase()}`;
  async function metadata(ref) {
    if(AgriChainStorage.isReference(ref))return AgriChainStorage.read(ref);
    try {
      const data=JSON.parse(localStorage.getItem(metaKey()) || '{}')[ref];
      return data && ref==='local:sha256:'+ethers.sha256(new TextEncoder().encode(JSON.stringify(data))).slice(2) ? data : {};
    }
    catch{return {};}
  }
  async function metadataRef(data) { return AgriChainStorage.save(data); }
  function numericId(text,prefix) {
    const match=String(text).trim().toUpperCase().match(new RegExp(`^(?:${prefix}-)?([1-9][0-9]*|0+[1-9][0-9]*)$`));
    if(!match) throw Error(`Enter a valid ${prefix} ID.`);
    return BigInt(match[1]);
  }
  function positive(text,scale=1) {
    const number=Number(text)*scale, rounded=Math.round(number);
    if(!Number.isSafeInteger(rounded) || Math.abs(number-rounded)>1e-7 || rounded<=0) throw Error('Enter a positive quantity in the stated unit.');
    return BigInt(rounded);
  }
  function required(id,label) {const text=value(id);if(!text) throw Error(`Enter ${label}.`);return text;}
  async function write(role,alertId,operation) {
    if(live.busy) return {ok:false,confirmed:false};
    live.busy=true;live.lastUXAlert=alertId;window.AgriUX?.tx('preparing','Checking the wallet and your entries…');permissions();
    let confirmed=false;
    try {
      if(live.config?.readOnly) throw Error('This is the preserved read-only registry. Select Current products to write new records.');
      if(!live.ready) throw Error('Refresh the local blockchain connection first.');
      await walletChanged();
      if(!live.account || !live.roles.includes(role)) throw Error(`Connect the registered ${role.toLowerCase()} wallet on AgriChain Local.`);
      const account=live.account, revision=live.revision;
      if((await AgriShared.connection()).shared){const deployment=await live.wallet.getTransactionReceipt(live.config.transactionHash);if(!deployment||!same(deployment.contractAddress,live.config.address))throw Error('MetaMask is connected to a different local chain. Set network 31337 to the shared RPC URL shown on this website.');}
      const signer=await live.wallet.getSigner(account);
      const contract=live.contract.connect(signer);
      window.AgriExperience?.prepare(alertId);
      const request=await operation();
      if(revision!==live.revision || !same(account,live.account)) throw Error('Wallet changed. Submit again from the intended account.');
      window.AgriUX?.tx('wallet','Confirm this action in MetaMask.');txStatus('Confirm this action in MetaMask…');
      const tx=await contract[request.method](...request.args);
      txStatus(`Pending confirmation · ${tx.hash}`);
      window.AgriUX?.tx('confirming','Waiting for blockchain confirmation…');let receipt;
      try {receipt=await tx.wait();}
      catch(error) {if(error.code==='TRANSACTION_REPLACED' && !error.cancelled) receipt=error.receipt; else throw error;}
      if(!receipt || receipt.status!==1) throw Error('Transaction reverted; no successful record was added.');
      confirmed=true;window.AgriUX?.tx('complete','Record confirmed on the blockchain.');
      AgriChainStorage.confirmed();
      txStatus(`Confirmed · block ${receipt.blockNumber} · ${receipt.hash}`);
      setAlert(alertId,'success',`Confirmed on the local blockchain at block ${receipt.blockNumber}.`);
      showModal(receipt.hash,receipt.blockNumber);
      await sync();
      await walletChanged();
      return {ok:true,confirmed:true,receipt};
    } catch(error) {
      if(!confirmed)AgriChainStorage.failed();
      const message=confirmed ? 'Transaction confirmed, but refreshing records failed. Refresh before continuing.' : explain(error);
      window.AgriUX?.tx(confirmed?'complete':'error',message+' Your entries remain available.');txStatus(message+' Any completed IPFS upload remains pinned even if this transaction failed.');setAlert(alertId,'error',message);window.AgriExperience?.error(alertId,error,message);
        return {ok:false,confirmed,error:message};
    } finally {live.busy=false;permissions();window.AgriOperations?.render();}
  }

  async function sync() {
    if(live.syncing) {await live.syncFinished;return sync();}
    live.syncing=true;
    let finish;live.syncFinished=new Promise(resolve=>{finish=resolve;});
    try {
      if((await live.provider.getNetwork()).chainId!==31337n) throw Error('RPC is not the expected local chain.');
      if(await live.provider.getCode(live.config.address)==='0x') throw Error('Contract not found. Check that the correct saved chain and deployment configuration are loaded. Do not redeploy an existing saved chain.');
      const deployment=await live.provider.getTransactionReceipt(live.config.transactionHash);
      if(!deployment || !same(deployment.contractAddress,live.config.address)) throw Error('Deployment does not match this node. Copy the latest deployments/local.json to config/deployment.json.');
      const block=await live.provider.getBlockNumber();
      const read=(method,...args)=>live.contract[method](...args,{blockTag:block});
      const logs=await live.provider.getLogs({address:live.config.address,fromBlock:live.config.deploymentBlock,toBlock:block});
      const events=logs.sort((a,b)=>a.blockNumber-b.blockNumber||a.index-b.index).map(log=>{try{return {...log,decoded:live.contract.interface.parseLog(log)}}catch{return null}}).filter(e=>e?.decoded);
      const data={users:[],inputs:[],batches:[],certs:[],shipments:[],retailReceipts:[],reviewEvents:[],reviews:{},sensorHistory:[]};
      const times=new Map();
      async function evidence(e) {
        if(!e) return {};
        if(!times.has(e.blockNumber)) times.set(e.blockNumber,iso((await live.provider.getBlock(e.blockNumber)).timestamp));
        return {txHash:e.transactionHash,block:String(e.blockNumber),timestamp:times.get(e.blockNumber),createdAt:times.get(e.blockNumber)};
      }
      const event=(name,key,id)=>events.find(e=>e.decoded.name===name && String(e.decoded.args[key])===String(id));
      for(const e of events.filter(e=>e.decoded.name==='StakeholderRegistered').filter((e,i,a)=>a.findIndex(x=>same(x.decoded.args.wallet,e.decoded.args.wallet))===i)) {
        const address=e.decoded.args.wallet, record=await read('getStakeholder',address), roles=[];
        for(let i=0;i<roleKeys.length;i++) if(await read('hasRole',ethers.id(roleKeys[i]+'_ROLE'),address)) roles.push(roleNames[i]);
        const historicalRoles=roleKeys.filter(key=>events.some(x=>x.decoded.name==='RoleGranted'&&same(x.decoded.args.account,address)&&x.decoded.args.role===ethers.id(key+'_ROLE')));
        const profile=await metadata(record.profileCID);
        data.users.push({...profile,registrationNumber:data.users.length+1,historicalRoles,address,name:profile.name || 'Registered participant',role:roles.join(', '),roles,status:roles.length ? 'Active' : 'Roles revoked',...(await evidence(e))});
      }
      const [nextInput,nextBatch,nextCert,nextReview]=await Promise.all(['nextInputId','nextBatchId','nextCertificateId','nextReviewId'].map(method=>read(method)));
      for(let id=1n;id<nextInput;id++) {
        const r=await read('getInput',id), m=await metadata(r.metadataCID);
        data.inputs.push({...m,id:fmt('INP',id),numericId:String(id),type:m.type || ['Grams','Millilitres','Count'][Number(r.unit)],product:m.product || 'Metadata unavailable in this browser',qty:`${r.quantity} ${['g','ml','items'][Number(r.unit)]}`,quantity:String(r.quantity),unit:Number(r.unit),compliance:['Pending Review','Compliant','NonCompliant'][Number(r.compliance)],farmer:r.farmer,supplier:r.supplier,cid:r.metadataCID,date:m.date || iso(r.createdAt).slice(0,10),statusHistory:await Promise.all(events.filter(e=>e.decoded.name==='InputComplianceUpdated'&&String(e.decoded.args.inputId)===String(id)).map(async e=>({compliance:['Pending Review','Compliant','NonCompliant'][Number(e.decoded.args.compliance)],evidenceCID:e.decoded.args.evidenceCID,...await evidence(e)}))),...(await evidence(event('InputRecorded','inputId',id)||event('InputImported','inputId',id)))});
      }
      for(let id=1n;id<nextCert;id++) {
        const r=await read('getCertificate',id), m=await metadata(r.evidenceCID), valid=await read('isCertificateValid',id);
        const status=r.revoked ? 'Revoked' : Number(r.expiresAt)*1000<=Date.now() ? 'Expired' : valid ? 'Active' : 'Superseded / review changed';
        data.certs.push({...m,evidenceName:m.evidence?.name || '',id:fmt('CERT',id),numericId:String(id),batchId:fmt('BATCH',r.batchId),certType:['Organic','Quality Assurance','Origin Verification'][Number(r.certificateType)],body:m.body || r.issuer,issuer:r.issuer,expiry:iso(r.expiresAt).slice(0,10),expiresAt:Number(r.expiresAt),status,cid:r.evidenceCID,valid,...(await evidence(event('CertificateIssued','certificateId',id)))});
      }
      for(let id=1n;id<nextBatch;id++) {
        const r=await read('getBatch',id),m=await metadata(r.metadataCID),valid=data.certs.some(c=>c.batchId===fmt('BATCH',id)&&c.valid);
        data.batches.push({...m,id:fmt('BATCH',id),numericId:String(id),name:m.name || `Batch ${id} · descriptive metadata unavailable`,variety:m.variety || 'Not available',location:m.location || 'See metadata reference',metadataCID:r.metadataCID,weight:Number(r.weightGrams)/1000,harvest:iso(r.harvestTime).slice(0,10),farmer:r.farmer,transporter:r.transporter,retailer:r.retailer,custody:Number(r.custody),stage:Number(r.custody)===0 ? (valid ? 'Certified' : 'Registered') : ['','In Transit','Transported','Retail'][Number(r.custody)],inputIds:r.inputIds.map(n=>fmt('INP',n)),latestReviewId:String(r.latestReviewId),...(await evidence(event('BatchRegistered','batchId',id)))});
      }
      for(let id=1n;id<nextReview;id++) {
        const r=await read('getReview',id),m=await metadata(r.assessmentCID),batchId=fmt('BATCH',r.batchId);
        const review={batchId,numericId:String(id),status:Number(r.decision)===1 ? 'Approved' : 'Changes requested',origin:r.originChecked,inputs:r.inputsChecked,notes:m.notes || `Assessment reference: ${r.assessmentCID}`,certifier:r.certifier,...(await evidence(event('BatchReviewed','reviewId',id)))};
        data.reviewEvents.push(review);data.reviews[batchId]=review;
      }
      for(const e of events.filter(e=>e.decoded.name==='CheckpointRecorded')) {
        const r=e.decoded.args,m=await metadata(r.locationCID);
        data.shipments.push({batchId:fmt('BATCH',r.batchId),status:Number(r.custody)===2 ? 'Delivered' : 'In Transit',location:m.location || r.locationCID,temperature:Number(r.temperatureCentiC)/100,humidity:Number(r.humidityBasisPoints)/100,...(await evidence(e))});
      }
      for(const e of events.filter(e=>e.decoded.name==='ReceiptConfirmed')) {
        const r=e.decoded.args,m=await metadata(r.outletCID);
        data.retailReceipts.push({batchId:fmt('BATCH',r.batchId),outlet:m.outlet || r.outletCID,...(await evidence(e))});
      }
      const names={StakeholderRegistered:['Admin','Stakeholder registered'],StakeholderProfileUpdated:['Admin','Profile updated'],RoleGranted:['Admin','Role granted'],RoleRevoked:['Admin','Role revoked'],InputRecorded:['Supplier','Input recorded'],InputImported:['Supplier','Input imported'],InputComplianceUpdated:['Supplier','Input status updated'],BatchRegistered:['Producer','Batch registered'],LogisticsAssigned:['Producer','Logistics assigned'],BatchReviewed:['Certifier','Compliance reviewed'],CertificateIssued:['Certifier','Certificate issued'],CertificateRevoked:['Certifier','Certificate revoked'],CheckpointRecorded:['Transporter','Shipment checkpoint'],ReceiptConfirmed:['Retailer','Retail receipt'],ProductRegistered:['Producer','Product classified'],PackagerAssigned:['Certifier','Packager assigned'],FacilityReceived:['Packager','Facility receipt'],BatchPacked:['Packager','Packaging recorded'],PackingReleased:['Packager','Goods released'],PackagesChecked:['Custody','Packages checked'],DiscrepancyReported:['Custody','Discrepancy reported'],DiscrepancyResolved:['Certifier','Discrepancy resolved']};
      const ledger=[];
      for(const e of events) {
        if(!names[e.decoded.name]) continue;
        const a=e.decoded.args;let [role,eventName]=names[e.decoded.name];if(['BatchPacked','PackingReleased'].includes(e.decoded.name)&&data.batches.find(b=>b.id===fmt('BATCH',a.batchId))?.assurance===0)role='Producer';
        ledger.push({role,event:eventName,reference:a.batchId!==undefined ? fmt('BATCH',a.batchId) : a.inputId!==undefined ? fmt('INP',a.inputId) : a.wallet || a.account || '',logIndex:e.index,...(await evidence(e))});
      }
      if(live.config.version>=2) await AgriProducts.hydrate(read,data);
      for(const e of ledger)if(['Packaging recorded','Goods released'].includes(e.event)&&data.batches.find(b=>b.id===e.reference)?.assurance===0)e.role='Producer';
      if(live.config.version>=3)await AgriPackages.hydrate(read,data,events,metadata,evidence,ledger);
        if(live.config.version>=3&&window.AgriPlanning)await AgriPlanning.hydrate(data);
        // Only publish a complete successful snapshot; never mix chain and demo collections.
      Object.assign(state,data);live.events=ledger.sort((a,b)=>Number(b.block)-Number(a.block)||(b.logIndex||0)-(a.logIndex||0));live.ready=true;
      state.nextInputId=Number(nextInput);state.nextBatchId=Number(nextBatch);state.nextCertId=Number(nextCert);
      refreshDashboard();status(`Connected · block ${block} · ${data.batches.length} batches · refreshed ${new Date().toLocaleTimeString()}`);
      document.querySelectorAll('[data-chain-wallets]').forEach(select=>{
        const old=select.value,role=select.dataset.chainWallets;
        select.innerHTML='<option value="">Select a registered wallet</option>'+data.users.filter(u=>u.roles.includes(role)).map(u=>`<option value="${safe(u.address)}">${safe(u.name)} · ${safe(u.address)}</option>`).join('');select.value=old;
      });
      permissions();
    } catch(error) {
      live.ready=false;permissions();
      if(byId('verify-result').style.display!=='none') setTrust('amber','Live verification unavailable','Refresh the connection. Previously displayed records may be stale.');
      throw error;
    } finally {live.syncing=false;finish();}
  }

  function installLiveUI() {
    feedEnabled=false;
    const add=(parent,id,label,input)=>parent.insertAdjacentHTML('beforeend',field(id,label,input));
    const wallet=(id,role)=>`<select id="${id}" data-chain-wallets="${role}"><option value="">Loading registered wallets…</option></select>`;
    add(byId('inp-type').closest('.form-grid'),'inp-farmer','Recipient producer',wallet('inp-farmer','Producer'));
    add(byId('inp-type').closest('.form-grid'),'inp-unit','Quantity unit','<select id="inp-unit"><option value="0">Grams</option><option value="1">Millilitres</option><option value="2">Count</option></select>');
    byId('view-farmer-batches').insertAdjacentHTML('beforeend',panel('Assign logistics',`<p class="view-note">The owning farmer assigns wallets before collection.</p><div class="form-grid">${field('assign-batch','Batch ID','<input id="assign-batch" placeholder="BATCH-001">')}${field('assign-transporter','Transporter',wallet('assign-transporter','Transporter'))}${field('assign-retailer','Retailer',wallet('assign-retailer','Retailer'))}</div><div id="assign-alert"></div><div class="form-actions"><button class="btn btn-primary" id="assign-submit" data-chain-role="FARMER">Assign logistics</button></div>`));
    byId('assign-submit').onclick=()=>write('FARMER','assign-alert',async()=>({method:'assignLogistics',args:[numericId(value('assign-batch'),'BATCH'),required('assign-transporter','a transporter'),required('assign-retailer','a retailer')]}));
    byId('view-certifier-certificates').insertAdjacentHTML('beforeend',panel('Revoke a certificate',`<div class="form-grid">${field('revoke-id','Certificate ID','<input id="revoke-id" placeholder="CERT-001">')}${field('revoke-reason','Reason','<input id="revoke-reason" placeholder="Reason for revocation">')}</div><div id="revoke-alert"></div><div class="form-actions"><button class="btn btn-primary" id="revoke-submit" data-chain-role="CERTIFIER">Revoke certificate</button></div>`));
    byId('revoke-submit').onclick=()=>write('CERTIFIER','revoke-alert',async()=>({method:'revokeCertificate',args:[numericId(value('revoke-id'),'CERT'),await metadataRef({reason:required('revoke-reason','a reason')})]}));
    const handlers={registerStakeholder:'ADMIN',recordInput:'SUPPLIER',registerBatch:'FARMER',issueCert:'CERTIFIER',confirmShipment:'TRANSPORTER',confirmRetailReceipt:'RETAILER'};
    for(const [name,role] of Object.entries(handlers)) document.querySelectorAll(`[onclick="${name}()"]`).forEach(el=>el.dataset.chainRole=role);
    document.querySelectorAll('[data-action="approve-review"],[data-action="reject-review"]').forEach(el=>el.dataset.chainRole='CERTIFIER');
    document.querySelectorAll('button').forEach(el=>{
      const handler=el.getAttribute('onclick') || '';
      if(/fillDemo|loadDemoVerify|refreshSensors/.test(handler) || ['take-reading','toggle-feed','import-data','export-data'].includes(el.dataset.action)) {el.disabled=true;el.title='Available in demo mode only.';}
    });
    byId('cert-file').disabled=false;byId('cert-file').accept='.pdf,.png,.jpg,.jpeg,.txt';
    byId('cert-file').closest('.form-group').insertAdjacentHTML('beforeend','<small>Public IPFS upload: PDF, PNG, JPEG or text, up to 5 MB. Use non-sensitive evidence.</small>');
    byId('inp-cid').placeholder='Optional existing evidence CID (no upload here)';
    byId('inp-qty').placeholder='Whole number in the selected unit';
    byId('view-farmer-iot').querySelector('.view-note').textContent='Live IoT integration is pending. Shipment conditions are participant-submitted readings; simulated farm readings are available in demo mode.';
    document.querySelectorAll('.network-pill').forEach(el=>el.textContent='Local chain · 31337');
    document.querySelectorAll('.sidebar-bottom strong').forEach(el=>el.textContent='Local development');
    document.querySelectorAll('.panel-head small').forEach(el=>{if(el.textContent.includes('PROTOTYPE'))el.textContent='LOCAL BLOCKCHAIN';});
    for(const role of ['admin','supplier','farmer']) {
      const section=byId(`view-${role}-transactions`);section.querySelector('h2').textContent='Blockchain activity';
      section.querySelector('.view-note').textContent='Confirmed contract events. One transaction may emit multiple events; each row is an event.';
    }
    byId('view-retailer-qr').querySelector('.view-note').textContent='QR links identify the chain, contract and batch. Verification reads the local node; another device cannot reach this computer through its own localhost address.';
    const storageStatus=document.createElement('p');storageStatus.id='ipfs-status';storageStatus.className='live-note';storageStatus.setAttribute('role','status');byId('chain-toolbar').after(storageStatus);
    const note=document.createElement('p');note.className='live-note';note.textContent='Evidence uploads are public. Use production records suitable for sharing; keep personal details and credentials private.';byId('chain-toolbar').after(note);
    document.querySelectorAll('.blockchain-card p').forEach(el=>el.textContent='Records are read from the configured local Ethereum contract. Certification reflects an authorized issuer’s statement, not independent proof of product quality.');
    document.querySelectorAll('.chain-row strong').forEach((el,i)=>el.textContent=i===0 ? 'Local · 31337' : 'IPFS / legacy references');
    document.querySelector('.product-record .verified-badge').textContent='Local contract record';
    document.querySelector('.modal-card small').textContent='LOCAL BLOCKCHAIN TRANSACTION';
    document.querySelector('.modal-card p').textContent='This transaction was confirmed by your local blockchain.';
    AgriProducts.install();
    permissions();
  }

  registerStakeholder=()=>write('ADMIN','admin-alert',async()=>{
    const address=required('reg-address','a wallet address'),role=roleNames.indexOf(value('reg-role'));
    if(!ethers.isAddress(address)||role<0) throw Error('Enter a valid wallet address and select a role.');
    return {method:'registerStakeholder',args:[address,ethers.id(roleKeys[role]+'_ROLE'),await metadataRef({name:required('reg-name','an organization name')})]};
  });
  recordInput=()=>write('SUPPLIER','supplier-alert',async()=>{
    const m={type:required('inp-type','an input type'),product:required('inp-product','a product name'),date:required('inp-date','an application date'),field:required('inp-field','a field'),notes:value('inp-notes'),evidenceCID:value('inp-cid')};
    if(byId('supplier-file')?.files[0])m.evidence=await AgriChainStorage.uploadFile(byId('supplier-file').files[0]);
    const compliance=value('inp-compliance');if(!compliance)throw Error('Select compliance status.');
    return {method:'recordInput',args:[required('inp-farmer','a recipient farmer'),positive(value('inp-qty')),Number(value('inp-unit')),compliance==='Compliant'?1:0,await metadataRef(m)]};
  });
  registerBatch=()=>write('FARMER','farmer-alert',async()=>{
    const inputs=required('bat-inputs','linked input IDs').split(',').map(id=>numericId(id,'INP'));
    const harvest=Date.parse(required('bat-harvest','a harvest date')+'T00:00:00Z')/1000;
    if(!Number.isFinite(harvest))throw Error('Enter a valid harvest date.');
    return {method:'registerBatch',args:[inputs,positive(value('bat-weight'),1000),harvest,await metadataRef({name:required('bat-name','a product name'),variety:value('bat-variety'),location:required('bat-location','a farm location'),gi:value('bat-gi')})]};
  });
  saveReview=status=>write('CERTIFIER','review-alert',async()=>({method:'reviewBatch',args:[numericId(value('review-batch'),'BATCH'),status==='Approved'?1:0,byId('review-origin').checked,byId('review-inputs').checked,await metadataRef({notes:required('review-notes','assessment notes')})]}));
  issueCert=()=>write('CERTIFIER','cert-alert',async()=>{
    const id=numericId(value('cert-batch'),'BATCH'),batch=await live.contract.getBatch(id);
    const type=['Organic','Quality Assurance','Origin Verification'].indexOf(value('cert-type'));
    const expiry=Date.parse(required('cert-expiry','an expiry date')+'T23:59:59Z')/1000;
    if(type<0||!Number.isFinite(expiry))throw Error('Select certificate type and expiry.');
    const body=required('cert-body','an issuing body'),notes=value('cert-notes');
    if(expiry<=Date.now()/1000)throw Error('Choose a future expiry date.');
    if(batch.latestReviewId===0n)throw Error('Approve a compliance review first.');
    const review=await live.contract.getReview(batch.latestReviewId);
    if(Number(review.decision)!==1||!same(review.certifier,live.account))throw Error('The current wallet must approve the latest review before issuing its certificate.');
    const evidence=await AgriChainStorage.uploadFile(byId('cert-file').files[0]);
    return {method:'issueCertificate',args:[id,batch.latestReviewId,type,await metadataRef({body,notes,evidence}),expiry]};
  });
  confirmShipment=()=>write('TRANSPORTER','tr-alert',async()=>{
    const id=numericId(value('tr-batch'),'BATCH'),batch=await live.contract.getBatch(id),selection=required('tr-status','a shipment status');
    const rawTemp=Number(required('tr-temp','temperature'))*100,rawHum=Number(required('tr-humidity','humidity'))*100;
    const temp=Math.round(rawTemp),hum=Math.round(rawHum);
    if(Math.abs(temp-rawTemp)>1e-7 || Math.abs(hum-rawHum)>1e-7)throw Error('Use at most two decimal places for conditions.');
    if(!Number.isSafeInteger(temp)||!Number.isSafeInteger(hum)||temp < -5000||temp>8000||hum<0||hum>10000)throw Error('Enter valid temperature (-50 to 80°C) and humidity (0 to 100%).');
    const method=selection==='Delivered'?'deliverBatch':Number(batch.custody)===0?'collectBatch':'recordCheckpoint';
    return {method,args:[id,[temp,hum],await metadataRef({location:required('tr-location','a checkpoint location')})]};
  });
  confirmRetailReceipt=()=>write('RETAILER','rt-alert',async()=>({method:'confirmReceipt',args:[numericId(value('rt-batch'),'BATCH'),await metadataRef({outlet:required('rt-outlet','an outlet')})]}));
  ensureDemoData=()=>{throw Error('Demo seeding is disabled in live mode.');};
  refreshSensors=()=>toast('Real IoT integration is a later step. Use demo mode for simulated readings.');
  importDemoData=()=>toast('Import demo records in demo mode only.');
  renderIoT=()=>{
    original.renderIoT();
    byId('iot-current').innerHTML=empty('No live sensor gateway connected. Simulated readings remain in demo mode.');
    byId('iot-chart').innerHTML='';byId('iot-history').innerHTML='';byId('feed-status').textContent='IoT integration pending';
  };
  renderCompliance=()=>{
    original.renderCompliance();
    byId('compliance-evidence').querySelectorAll('th').forEach(el=>{el.textContent=el.textContent.replace('Supporting document CID','Metadata reference').replace('Document CID','Evidence reference');});
    byId('compliance-evidence').insertAdjacentHTML('beforeend',state.certs.filter(c=>c.batchId===byId('review-batch').value&&c.evidence&&AgriChainStorage.isReference(c.cid)).map(c=>`<button class="btn btn-secondary btn-sm" data-ipfs-document="${safe(c.cid)}">Download ${safe(c.id)} evidence</button>`).join(''));
    byId('compliance-evidence').querySelector('.view-note').textContent='New metadata references and certificate evidence are stored on IPFS. Older local references may be unavailable in another browser.';
  };
  renderConsumerCert=cert=>{
    original.renderConsumerCert(cert);
    if(cert?.evidence&&AgriChainStorage.isReference(cert.cid))byId('v-cert-body').insertAdjacentHTML('beforeend',`<button class="btn btn-primary btn-sm" data-ipfs-document="${safe(cert.cid)}">Download certificate evidence</button>`);
    byId('v-cert-body').querySelectorAll('span').forEach(el=>{if(el.textContent==='IPFS CID')el.textContent='Evidence reference';});
  };
  ledgerRecords=()=>live.events;
  renderLedger=role=>{
    original.renderLedger(role);
    byId(`ledger-${role}`).querySelectorAll('th').forEach(el=>{if(el.textContent==='Simulated transaction')el.textContent='Transaction';});
  };
  filteredLedger=role=>{
    let records=live.events;
    if(role==='supplier') {const ids=new Set(state.inputs.filter(r=>same(r.supplier,live.account)).map(r=>r.id));records=records.filter(r=>r.role==='Supplier'&&ids.has(r.reference));}
    if(role==='farmer') {
      const chosen=byId('tx-batch-farmer').value;
      const batches=state.batches.filter(b=>same(b.farmer,live.account)&&(!chosen||b.id===chosen));
      const refs=new Set(batches.flatMap(b=>[b.id,...b.inputIds,...(b.packages||[]).map(p=>p.id)]));records=records.filter(r=>refs.has(r.reference));
    }
    const query=value(`tx-search-${role}`).toLowerCase();
    return records.filter(r=>`${r.reference} ${r.event} ${r.txHash} ${r.role}`.toLowerCase().includes(query));
  };
  refreshDashboard=()=>{
    original.refreshDashboard();if(!dashboardsReady)return;
    AgriProducts.render();
    const kpis=byId('screen-admin').querySelectorAll('.kpi strong');kpis[2].textContent='Local · 31337';
    byId('screen-admin').querySelector('.kpi:last-child small').textContent='Confirmed contract records';
    byId('iot-current').innerHTML=empty('No live sensor gateway connected. Simulated readings remain in demo mode.');
    byId('iot-chart').innerHTML='';byId('iot-history').innerHTML='';byId('feed-status').textContent='IoT integration pending';
    document.querySelectorAll('#screen-farmer .app-title>.live').forEach(el=>el.textContent='LOCAL CHAIN · NO SENSOR GATEWAY');
    permissions();
  };
  verifyProduct=()=>{
    if(!live.ready) {byId('verify-result').style.display='block';byId('product-assurance')?.replaceChildren();setTrust('amber','Live verification unavailable','Connect to the configured local node, then refresh.');clearVerificationPanels();return;}
    original.verifyProduct();
    const batch=state.batches.find(b=>b.id===value('verify-id').toUpperCase());
    if(!batch){byId('product-assurance')?.replaceChildren();setTrust('red','Batch not found','No matching batch exists in the configured local contract.');return;}
    const cert=state.certs.find(c=>c.batchId===batch.id&&c.valid&&c.expiresAt*1000>Date.now());
    setTrust(cert?'green':'amber',cert?'Valid on-chain certificate':'Batch found — no current valid certificate',`Local chain 31337 · ${live.config.address}. Physical product claims are supplied by the recorded participants.`);
    renderConsumerCert(cert);byId('v-sensors').innerHTML=empty('No live IoT evidence has been connected to this registry.');
    AgriProducts.consumer(batch,cert);
    toast(`${batch.id}: contract record loaded`);
  };
  generateQR=()=>{
    if(!live.ready){toast('Refresh blockchain records first.');return;}
    original.generateQR();if(!generatedBatch)return;
    const url=new URL(location.href);url.searchParams.set('mode','live');url.searchParams.set('chain','31337');url.searchParams.set('contract',live.config.address);url.hash='verify/'+encodeURIComponent(generatedBatch);
    const qr=qrcode(0,'M');qr.addData(url.href);qr.make();byId('qr-result').querySelector('.qr-code').innerHTML=qr.createSvgTag({cellSize:4,margin:16,scalable:true});byId('qr-url').value=url.href;
    byId('qr-result').querySelector('.view-note').textContent='Local development link: destination needs access to this same local node and deployment. Descriptive metadata may be unavailable in another browser.';
  };
})();
