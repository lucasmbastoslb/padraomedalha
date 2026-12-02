// Tarjas (patrocínio) salvas no Vercel Blob: um JSON por tarja em tarjas/<id>.json.
// GET    /api/tarjas          -> { tarjas: [...] }
// POST   /api/tarjas          -> body { nome, texto, fundo, logo (dataURL) } -> { tarja }
// DELETE /api/tarjas?id=<id>  -> { ok: true }
import { put, list, del } from '@vercel/blob';

const PREFIX = 'tarjas/';
const MAX_LOGO = 3_000_000; // ~3 MB em dataURL

async function listar() {
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
    out.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  const tarjas = await Promise.all(
    out
      .filter((b) => b.pathname.endsWith('.json'))
      .map(async (b) => {
        try {
          const r = await fetch(b.url, { cache: 'no-store' });
          return r.ok ? await r.json() : null;
        } catch {
          return null;
        }
      })
  );
  return tarjas.filter(Boolean).sort((a, b) => (a.criadaEm || 0) - (b.criadaEm || 0));
}

export default async function handler(req, res) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ error: 'storage-off', message: 'Vercel Blob não está ligado a este projeto.' });
  }
  try {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ tarjas: await listar() });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const nome = String(body.nome || '').trim().slice(0, 80);
      const texto = String(body.texto || 'OFERECIMENTO').trim().slice(0, 40);
      const fundo = ['nenhum', 'cor'].includes(body.fundo) ? body.fundo : 'branco';
      const cor = String(body.cor || '').toUpperCase();
      const logo = String(body.logo || '');
      if (!nome) return res.status(400).json({ error: 'Informe o nome da tarja.' });
      if (fundo === 'cor' && !/^#[0-9A-F]{6}$/.test(cor)) return res.status(400).json({ error: 'Cor da caixa inválida.' });
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(logo)) return res.status(400).json({ error: 'Logo inválido.' });
      if (logo.length > MAX_LOGO) return res.status(413).json({ error: 'Logo muito grande.' });

      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const tarja = { id, nome, texto, fundo, logo, criadaEm: Date.now() };
      if (fundo === 'cor') tarja.cor = cor;
      await put(`${PREFIX}${id}.json`, JSON.stringify(tarja), {
        access: 'public',
        contentType: 'application/json',
        addRandomSuffix: false,
      });
      return res.status(201).json({ tarja });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query.id || '').replace(/[^a-z0-9]/gi, '');
      if (!id) return res.status(400).json({ error: 'id obrigatório' });
      const { blobs } = await list({ prefix: `${PREFIX}${id}.json` });
      if (blobs.length) await del(blobs.map((b) => b.url));
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Método não permitido' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Falha no armazenamento', detail: String(err?.message || err) });
  }
}
