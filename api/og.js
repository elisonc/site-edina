// api/og.js — Serve a própria página do imóvel, mas com as tags do <helmet> (título,
// descrição, foto) trocadas pelas do imóvel pedido antes de sair.
//
// Por quê: o WhatsApp (e o Facebook, o Telegram...) não abre JavaScript para montar a
// prévia do link — ele só lê o HTML bruto que o servidor devolve. Como esta página é
// desenhada pelo framework no navegador, as tags que já existiam no arquivo eram sempre as
// mesmas, genéricas, para qualquer imóvel. Esta função devolve o HTML de sempre, mas com as
// tags já certas para aquele id, então tanto o rastreador quanto a pessoa veem a página
// certa — a pessoa nem percebe que passou por aqui.
//
// O nome e o preço bastam para montar a prévia; eles vêm de um único documento
// (edina/properties) já lido em outras partes do site. Guardar o resultado por 10 minutos
// evita reler o banco a cada compartilhamento — o mesmo cuidado que resolveu o estouro de
// cota de leitura do Firestore (ver firebase-db.js).
const fs = require('fs');
const path = require('path');

const PROJECT_ID = 'site-edina-final';
const SITE_URL = 'https://www.edinaoliveiraimoveis.com.br';
const CACHE_TTL_MS = 10 * 60 * 1000;

let cache = { at: 0, list: null };

function fval(f) {
  if (!f) return undefined;
  if ('stringValue' in f) return f.stringValue;
  if ('integerValue' in f) return parseInt(f.integerValue, 10);
  if ('doubleValue' in f) return f.doubleValue;
  if ('booleanValue' in f) return f.booleanValue;
  return undefined;
}

async function carregarProperties() {
  const agora = Date.now();
  if (cache.list && (agora - cache.at) < CACHE_TTL_MS) return cache.list;
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/edina/properties`);
    if (!r.ok) return cache.list || [];
    const j = await r.json();
    const vals = (j.fields && j.fields.data && j.fields.data.arrayValue.values) || [];
    const list = vals.map(v => {
      const f = v.mapValue.fields;
      return {
        id: fval(f.id), title: fval(f.title), location: fval(f.location),
        price: fval(f.price), image: fval(f.image), published: fval(f.published)
      };
    });
    cache = { at: agora, list };
    return list;
  } catch (e) {
    return cache.list || [];
  }
}

function money(n) {
  const v = Number(n);
  if (!v) return 'Valor a consultar';
  return 'R$ ' + v.toLocaleString('pt-BR');
}

function escapeAttr(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

module.exports = async (req, res) => {
  const html = fs.readFileSync(path.join(process.cwd(), 'imovel-detalhe.dc.html'), 'utf8');
  const servirPadrao = () => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(html);
  };

  const url = new URL(req.url, SITE_URL);
  const id = parseInt(url.searchParams.get('id'), 10);
  if (!id) return servirPadrao();

  const lista = await carregarProperties();
  const p = lista.find(x => x.id === id && x.published !== false);
  if (!p) return servirPadrao();

  let imagemUrl, imagemTipo;
  if (p.image && p.image.indexOf('fotodoc:') !== 0 && p.image.indexOf('idb') !== 0) {
    imagemUrl = p.image.indexOf('http') === 0 ? p.image : `${SITE_URL}/${String(p.image).replace(/^\/+/, '')}`;
    const ext = (String(p.image).match(/\.(\w+)$/) || [])[1] || 'jpg';
    imagemTipo = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  } else {
    imagemUrl = `${SITE_URL}/api/og-image/${id}`;
    imagemTipo = 'image/jpeg';
  }

  const titulo = `${p.title || 'Imóvel'} — Edina Oliveira`;
  const descricao = `${p.location || ''} · ${money(p.price)}`.trim();
  const paginaUrl = `${SITE_URL}/imovel-detalhe.dc.html?id=${id}`;

  const comTags = html
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(titulo)}</title>`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escapeAttr(titulo)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escapeAttr(descricao)}">`)
    .replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${escapeAttr(titulo)}">`)
    .replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${escapeAttr(descricao)}">`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeAttr(descricao)}" />`)
    .replace(
      '<meta property="og:type" content="website">',
      `<meta property="og:type" content="website">\n  <meta property="og:image" content="${escapeAttr(imagemUrl)}">\n  <meta property="og:image:secure_url" content="${escapeAttr(imagemUrl)}">\n  <meta property="og:image:type" content="${escapeAttr(imagemTipo)}">\n  <meta property="og:url" content="${escapeAttr(paginaUrl)}">\n  <meta name="twitter:image" content="${escapeAttr(imagemUrl)}">`
    );

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
  res.status(200).send(comTags);
};
