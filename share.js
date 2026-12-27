// Botão "Compartilhar" reutilizável. No celular (navegador ou instalado como app) abre o
// menu nativo do aparelho — o mesmo que aparece ao compartilhar uma foto, com WhatsApp,
// Mensagens, E-mail já prontos. No computador, que não tem esse menu, mostra um próprio com
// WhatsApp Web, copiar link e e-mail. O cartão com foto e título que aparece ao colar o link
// no WhatsApp vem das tags da própria página (ver api/og.js) — não deste arquivo.
(function () {
  function ensureStyle() {
    if (document.getElementById('edina-share-style')) return;
    const css = document.createElement('style');
    css.id = 'edina-share-style';
    css.textContent = `
      [data-edina-share-menu]{position:absolute;z-index:120;background:#fffdf8;border:1px solid #ddd3bd;box-shadow:0 8px 28px rgba(20,17,10,.18);min-width:190px;font-family:'Manrope',sans-serif}
      [data-edina-share-menu] button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:none;padding:12px 16px;font-size:13.5px;color:#1d1a15;cursor:pointer;font-family:'Manrope',sans-serif}
      [data-edina-share-menu] button:hover{background:#f3ede0}
      [data-edina-share-menu] button+button{border-top:1px solid #ece5d6}
      [data-edina-share-toast]{position:fixed;left:50%;bottom:28px;transform:translate(-50%,0);background:#1d1a15;color:#fff;padding:11px 20px;font-size:13px;border-radius:3px;z-index:300;font-family:'Manrope',sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)}
    `;
    document.head.appendChild(css);
  }

  function toast(msg) {
    const el = document.createElement('div');
    el.setAttribute('data-edina-share-toast', '');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function closeMenu(ev) {
    const el = document.querySelector('[data-edina-share-menu]');
    // Clique dentro do próprio menu não fecha por aqui — o botão clicado cuida de fechar
    // depois de agir. Fechar também neste listener apagava o menu antes do clique do botão
    // rodar, porque o listener global (fase de captura) dispara primeiro.
    if (el && ev && el.contains(ev.target)) return;
    if (el) el.remove();
    document.removeEventListener('mousedown', closeMenu, true);
  }

  async function copiarLink(url) {
    try { await navigator.clipboard.writeText(url); toast('Link copiado!'); return; } catch (e) {}
    const inp = document.createElement('textarea');
    inp.value = url; inp.style.position = 'fixed'; inp.style.opacity = '0';
    document.body.appendChild(inp); inp.select();
    try { document.execCommand('copy'); toast('Link copiado!'); } catch (e2) {}
    inp.remove();
  }

  function openMenu(anchorEl, data) {
    closeMenu();
    const menu = document.createElement('div');
    menu.setAttribute('data-edina-share-menu', '');
    const rect = anchorEl.getBoundingClientRect();
    const menuWidth = 190;
    let left = rect.right + window.scrollX - menuWidth;
    if (left < 8) left = Math.max(8, rect.left + window.scrollX);
    menu.style.top = (rect.bottom + window.scrollY + 6) + 'px';
    menu.style.left = left + 'px';

    const waText = encodeURIComponent(`${data.text}\n${data.url}`);
    menu.innerHTML = `
      <button data-act="wa">💬 WhatsApp</button>
      <button data-act="copy">🔗 Copiar link</button>
      <button data-act="mail">✉️ E-mail</button>
    `;
    menu.querySelector('[data-act="wa"]').onclick = (e) => {
      e.stopPropagation();
      window.open(`https://wa.me/?text=${waText}`, '_blank', 'noopener');
      closeMenu();
    };
    menu.querySelector('[data-act="copy"]').onclick = (e) => { e.stopPropagation(); copiarLink(data.url); closeMenu(); };
    menu.querySelector('[data-act="mail"]').onclick = (e) => {
      e.stopPropagation();
      window.location.href = `mailto:?subject=${encodeURIComponent(data.title)}&body=${encodeURIComponent(data.text + '\n' + data.url)}`;
      closeMenu();
    };
    document.body.appendChild(menu);
    setTimeout(() => document.addEventListener('mousedown', closeMenu, true), 0);
  }

  // data: { title, text, url }. anchorEl: elemento de referência para posicionar o menu
  // próprio quando não há compartilhamento nativo.
  window.EdinaShare = function (data, anchorEl) {
    ensureStyle();
    if (navigator.share) {
      navigator.share({ title: data.title, text: data.text, url: data.url }).catch(() => {});
      return;
    }
    openMenu(anchorEl, data);
  };
})();
