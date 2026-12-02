// Armazenamento das tarjas: Vercel Blob via /api/tarjas (compartilhado com o time).
// Se a API não estiver disponível (rodando local sem `vercel dev`), cai no localStorage do navegador.
const LS_KEY = 'olympics.tarjas.v1';
let modo = null; // 'nuvem' | 'local'

const lsGet = () => {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; }
};
const lsSet = (arr) => {
  try { localStorage.setItem(LS_KEY, JSON.stringify(arr)); } catch { throw new Error('Sem espaço no navegador para salvar a tarja.'); }
};

export const getModo = () => modo;

export async function listar() {
  try {
    const r = await fetch('/api/tarjas', { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    modo = 'nuvem';
    return j.tarjas || [];
  } catch {
    modo = 'local';
    return lsGet();
  }
}

export async function salvar({ nome, texto, fundo, cor, logo }) {
  if (modo === 'nuvem') {
    const r = await fetch('/api/tarjas', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nome, texto, fundo, cor, logo }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Não foi possível salvar a tarja.');
    return j.tarja;
  }
  const tarja = { id: Date.now().toString(36), nome, texto, fundo, logo, criadaEm: Date.now() };
  if (fundo === 'cor') tarja.cor = cor;
  lsSet([...lsGet(), tarja]);
  return tarja;
}

export async function remover(id) {
  if (modo === 'nuvem') {
    const r = await fetch('/api/tarjas?id=' + encodeURIComponent(id), { method: 'DELETE' });
    if (!r.ok) throw new Error('Não foi possível excluir a tarja.');
    return;
  }
  lsSet(lsGet().filter((t) => t.id !== id));
}

// Lê o arquivo do logo e devolve um PNG em dataURL (no máx. 1000 px no lado maior), recortando a sobra transparente.
export function prepararLogo(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth || 1000, h = img.naturalHeight || 400;
      const s = Math.min(1, 1000 / Math.max(w, h));
      w = Math.round(w * s); h = Math.round(h * s);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(trim(c).toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não consegui ler esse arquivo de imagem.')); };
    img.src = url;
  });
}

// Cores predominantes do logo (pixels opacos), da mais presente para a menos, sem repetir tons parecidos.
export function coresDoLogo(img, max = 6) {
  const lado = 80;
  const s = Math.min(1, lado / Math.max(img.naturalWidth || lado, img.naturalHeight || lado));
  const w = Math.max(1, Math.round((img.naturalWidth || lado) * s)), h = Math.max(1, Math.round((img.naturalHeight || lado) * s));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const baldes = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
    const o = baldes.get(k) || { n: 0, r: 0, g: 0, b: 0 };
    o.n++; o.r += r; o.g += g; o.b += b;
    baldes.set(k, o);
  }
  // ignora tons raros (bordas suavizadas entre duas cores)
  const total = [...baldes.values()].reduce((s, o) => s + o.n, 0);
  const ordem = [...baldes.values()]
    .filter((o) => o.n >= total * 0.015)
    .sort((a, b) => b.n - a.n)
    .map((o) => [o.r / o.n, o.g / o.n, o.b / o.n]);
  const escolhidas = [];
  for (const cor of ordem) {
    if (escolhidas.every((e) => dist(e, cor) > 60)) escolhidas.push(cor);
    if (escolhidas.length >= max) break;
  }
  return escolhidas.map(hex);
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

function trim(c) {
  const ctx = c.getContext('2d');
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] > 8) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return c;
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
