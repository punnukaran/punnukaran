// Supabase കണക്ഷൻ വിവരങ്ങൾ (publishable key പരസ്യമായി വയ്ക്കാവുന്നതാണ്).
window.PK_CONFIG = {
  SUPABASE_URL: "https://pdmozsdmcobmifjfrtkq.supabase.co",
  SUPABASE_KEY: "sb_publishable_XcNcehqQdIDJQ3zuC2dVPw_CU1ItVmn"
};

/* Punnukaran brand mark */
(() => {
  const brand = document.querySelector('.top > div');
  if (!brand) return;
  brand.classList.add('pk-brand');
  brand.innerHTML = '<img class="pk-logo" src="/punnukaran-logo.svg" alt="Punnukaran logo"><span class="pk-brand-copy"><b>punnukaran.cv</b><br><small>നമ്മുടെ നാട് · നമ്മുടെ സ്വന്തം ഡയറക്ടറി</small></span>';
  const style = document.createElement('style');
  style.textContent = `
    .top .pk-brand{display:flex;align-items:center;gap:12px}
    .top .pk-logo{width:48px;height:48px;flex:0 0 48px;object-fit:cover;border-radius:50%;border:2px solid rgba(255,255,255,.9);box-shadow:0 3px 12px rgba(0,0,0,.2);background:#fff}
    .top .pk-brand-copy{display:block;min-width:0}
    .top .pk-brand-copy b{display:block;font-size:1.12rem;line-height:1.35;letter-spacing:.2px}
    .top .pk-brand-copy small{display:block;font-size:.72rem;line-height:1.4;color:#e4f2e8}
    .top .pk-brand:before{display:none!important;content:none!important}
  `;
  document.head.appendChild(style);
})();
