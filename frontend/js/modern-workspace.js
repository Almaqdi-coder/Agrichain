/* Homepage seal verification. Producer UI is owned by producer-complete.js. */
(()=>{const $=id=>document.getElementById(id);
document.addEventListener('DOMContentLoaded',()=>{
$('home-seal-form').onsubmit=e=>{e.preventDefault();const seal=$('home-seal').value.trim();if(!seal){$('home-seal-error').textContent='Enter the seal number on your package.';return;}$('home-seal-error').textContent='';selectRole('consumer');$('verify-id').value=seal;$('verify-id').dispatchEvent(new Event('input',{bubbles:true}));verifyProduct();};$('home-scan').onclick=()=>{selectRole('consumer');AgriUX.scan('verify-id');};
});
})();
