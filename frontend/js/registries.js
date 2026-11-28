/* Configured registry selection only: unknown QR contract addresses are rejected. */
window.AgriRegistries = (()=>{
  async function load() {
    const activeResponse=await fetch('/config/deployment.json',{cache:'no-store'});
    if(!activeResponse.ok)throw Error('Deployment configuration unavailable.');
    const active=await activeResponse.json();let archived=[];
    const archiveResponse=await fetch('/config/registries.json',{cache:'no-store'});
    if(archiveResponse.ok)archived=(await archiveResponse.json()).archives||[];
    const choices=[{...active,label:active.version>=3?'Current package tracking':active.version>=2?'Current products & packing':'Current legacy registry'},...archived.map(x=>({...x,readOnly:true,label:'Earlier records · read only'}))];
    const requested=new URLSearchParams(location.search).get('contract');
    const selected=requested?choices.find(x=>x.address.toLowerCase()===requested.toLowerCase()):choices[0];
    if(!selected)throw Error('This QR belongs to an unknown registry. No records have been substituted.');
    let bar=document.getElementById('registry-selector');
    if(!bar){bar=document.createElement('div');bar.id='registry-selector';bar.className='chain-toolbar';document.querySelector('.site-header')?.after(bar);if(!bar.isConnected)document.body.prepend(bar);}
    bar.replaceChildren();const label=document.createElement('label');label.textContent='Registry: ';const select=document.createElement('select');select.setAttribute('aria-label','Registry');
    for(const c of choices){const opt=document.createElement('option');opt.value=c.address;opt.textContent=c.label+' · '+c.address.slice(0,10);opt.selected=c.address===selected.address;select.append(opt);}
    select.onchange=()=>{const url=new URL(location.href);url.searchParams.set('contract',select.value);url.searchParams.delete('package');url.hash='workspace/farmer/batches';location.href=url.href;};label.append(select);bar.append(label);
    const p=document.createElement('p');p.setAttribute('role','status');p.textContent=selected.readOnly?'Earlier registry — read only. These records keep their original batch-based workflow. Select Current package tracking for independent seal shipments.':selected.version>=3?'Package tracking active: transport and receipt use individual seals. Batches group production and certification.':'Batch tracking registry. The package tracking upgrade is not active in this registry.';bar.append(p);
    return selected;
  }
  return {load};
})();
