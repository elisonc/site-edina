// api/og-image/[id].js — Devolve a capa do imóvel como arquivo de imagem de verdade.
//
// A capa não mora num arquivo do site: ela fica guardada dentro do Firestore (ver
// firebase-db.js, bloco "fotos_<id>_0"), porque é assim que o painel evita encher o
// armazenamento do navegador. Sem esta rota não haveria nenhum endereço de imagem que o
// WhatsApp pudesse buscar para montar a prévia — esta função decodifica a foto guardada e
// a entrega como um .jpg/.webp comum.
const PROJECT_ID = 'site-edina-final';
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = {};

module.exports = async (req, res) => {
  const id = parseInt(req.query && req.query.id, 10);
  if (!id) { res.status(404).end(); return; }

  const agora = Date.now();
  const guardado = cache[id];
  if (guardado && (agora - guardado.at) < CACHE_TTL_MS) {
    res.setHeader('Content-Type', guardado.tipo);
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    res.status(200).send(guardado.buf);
    return;
  }

  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/edina/fotos_${id}_0`);
    if (!r.ok) { res.status(404).end(); return; }
    const j = await r.json();
    const vals = (j.fields && j.fields.data && j.fields.data.arrayValue.values) || [];
    const dataUrl = (vals[0] && vals[0].stringValue) || '';
    const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!m) { res.status(404).end(); return; }
    const tipo = m[1];
    const buf = Buffer.from(m[2], 'base64');
    cache[id] = { at: agora, tipo, buf };
    res.setHeader('Content-Type', tipo);
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    res.status(200).send(buf);
  } catch (e) {
    res.status(404).end();
  }
};
