// Padrão MEDALHA (1080 × 1350), a partir do PADRÃO_MEDALHA.psd.
// Duas versões: sem tarja (PSD) e com tarja de patrocínio (barra preta embaixo, conteúdo sobe).
import { MODALIDADES } from '../modalidades.js';
import { createCombobox } from '../combobox.js';
import * as Tarjas from '../tarjas.js';
import { toast, loadImage } from '../ui.js';

const W = 1080, H = 1350;
const CREME = '#F7EAD2';
const BARRA = '#03070A';
const A = '/assets/';

// Posições tiradas do PSD (bbox das camadas)
const MEDALHAS = {
  ouro: { label: 'Ouro', titulo: [67, 1051], dot: '#F2C14E' },
  prata: { label: 'Prata', titulo: [33, 1056], dot: '#C9CCD1' },
  bronze: { label: 'Bronze', titulo: [35, 1066], dot: '#C98451' },
};
const MOEDA = { x: 781, y: 0 };                  // moeda-*.png já recortada no canvas
const LOGO_TOPO = { x: 458, y: 66, w: 131, h: 70 }; // CazéTV no topo (só sem tarja)
const PICTO = { cx: 88, cy: 98, w: 100, h: 96 };
const ROTULO = { x: 151, cy: 98, size: 30, weight: 500, track: 0.025, lh: 28, quebra: 190, max: 330 };
const NOME = { x: 1017, base: 1011, size: 60, min: 46, min2: 40, maxW: 950, weight: 900 };
const COMP = { x: 1017, base: 1068, size: 44, min: 28, maxW: 950, weight: 600 };

const LAYOUT = {
  sem: { dyTitulo: 0, dyTexto: 0, moeda: 1, logoTopo: true },
  com: { dyTitulo: -123, dyTexto: -143, moeda: 1.13, logoTopo: false, faixaY: 1200, faixaH: 50, barraY: 1250 },
};

const FONTES = [
  ['gilroy-medium.ttf', '500'],
  ['gilroy-semibold.ttf', '600'],
  ['gilroy-bold.ttf', '700'],
  ['gilroy-black.ttf', '900'],
];

const PREF_KEY = 'olympics.medalha.prefs';
const lerPrefs = () => { try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch { return {}; } };
const gravarPrefs = (p) => { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch {} };

const pictoSrc = (k) => `${A}pictogramas/${k}.png`;
const pictoCache = new Map();
function getPicto(k) {
  if (!pictoCache.has(k)) pictoCache.set(k, loadImage(pictoSrc(k)).catch(() => null));
  return pictoCache.get(k);
}
const logoCache = new Map();
function getLogo(t) {
  if (!t) return Promise.resolve(null);
  if (!logoCache.has(t.id)) logoCache.set(t.id, loadImage(t.logo).catch(() => null));
  return logoCache.get(t.id);
}

let assetsPromise;
function carregarAssets() {
  if (assetsPromise) return assetsPromise;
  const fontes = Promise.all(
    FONTES.map(([f, w]) => new FontFace('Gilroy', `url(${A}fonts/${f})`, { weight: w }).load().then((ff) => document.fonts.add(ff)))
  );
  const imgs = {};
  const jobs = [
    loadImage(A + 'degrade.png').then((i) => (imgs.degrade = i)),
    loadImage(A + 'logo-cazetv.png').then((i) => (imgs.caze = i)),
  ];
  for (const m of Object.keys(MEDALHAS)) {
    for (const n of ['titulo', 'moeda', 'faixa']) {
      jobs.push(loadImage(`${A}medalha/${n}-${m}.png`).then((i) => (imgs[`${n}-${m}`] = i)));
    }
  }
  assetsPromise = Promise.all([fontes, ...jobs]).then(() => imgs);
  return assetsPromise;
}

// ---------- desenho ----------
const font = (weight, size) => `${weight} ${size}px Gilroy`;

function setTrack(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}

function fitSize(ctx, text, { weight, size, min, maxW }) {
  let s = size;
  ctx.font = font(weight, s);
  while (s > min && ctx.measureText(text).width > maxW) {
    s -= 1;
    ctx.font = font(weight, s);
  }
  return s;
}

// melhor quebra em 2 linhas (menor linha mais larga)
function quebrar2(ctx, text) {
  const words = text.split(/\s+/);
  if (words.length < 2) return [text];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
    if (!best || w < best.w) best = { w, lines: [a, b] };
  }
  return best.lines;
}

function desenharFoto(ctx, st) {
  if (!st.foto) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.32, 60, W * 0.5, H * 0.4, H * 0.85);
    g.addColorStop(0, '#1d3f86');
    g.addColorStop(0.55, '#0b1d45');
    g.addColorStop(1, '#03070f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const { img, x, y, w, h } = geometriaFoto(st);
  ctx.drawImage(img, x, y, w, h);
}

function geometriaFoto(st) {
  const img = st.foto;
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * st.zoom;
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  const mx = (w - W) / 2, my = (h - H) / 2;
  st.ox = Math.max(-mx, Math.min(mx, st.ox));
  st.oy = Math.max(-my, Math.min(my, st.oy));
  return { img, w, h, x: (W - w) / 2 + st.ox, y: (H - h) / 2 + st.oy };
}

function desenharPicto(ctx, pic) {
  if (!pic) return;
  const s = Math.min(PICTO.w / pic.naturalWidth, PICTO.h / pic.naturalHeight);
  const w = Math.round(pic.naturalWidth * s), h = Math.round(pic.naturalHeight * s);
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const o = off.getContext('2d');
  o.drawImage(pic, 0, 0, w, h);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = CREME;
  o.fillRect(0, 0, w, h);
  ctx.drawImage(off, Math.round(PICTO.cx - w / 2), Math.round(PICTO.cy - h / 2));
}

function desenharRotulo(ctx, texto) {
  if (!texto) return;
  let size = ROTULO.size;
  ctx.font = font(ROTULO.weight, size);
  setTrack(ctx, size * ROTULO.track);
  let lines = ctx.measureText(texto).width > ROTULO.quebra ? quebrar2(ctx, texto) : [texto];
  const widest = () => Math.max(...lines.map((l) => ctx.measureText(l).width));
  while (widest() > ROTULO.max && size > 18) {
    size -= 1;
    ctx.font = font(ROTULO.weight, size);
    setTrack(ctx, size * ROTULO.track);
  }
  const cap = size * 0.7;
  const lh = ROTULO.lh * (size / ROTULO.size);
  const blocoH = cap + lh * (lines.length - 1);
  let base = ROTULO.cy - blocoH / 2 + cap;
  ctx.fillStyle = CREME;
  ctx.textAlign = 'left';
  for (const l of lines) {
    ctx.fillText(l, ROTULO.x, base);
    base += lh;
  }
  setTrack(ctx, 0);
}

function desenharTextos(ctx, st, dy) {
  ctx.fillStyle = CREME;
  ctx.textAlign = 'right';
  setTrack(ctx, 0);
  const nome = st.nome.trim(), comp = st.comp.trim();
  if (comp) {
    const s = fitSize(ctx, comp, COMP);
    ctx.font = font(COMP.weight, s);
    ctx.fillText(comp, COMP.x, COMP.base + dy);
  }
  if (nome) {
    const base = (comp ? NOME.base : COMP.base) + dy;
    let s = fitSize(ctx, nome, NOME);
    ctx.font = font(NOME.weight, s);
    if (ctx.measureText(nome).width > NOME.maxW && /\s/.test(nome)) {
      // não coube nem no mínimo: duas linhas equilibradas, crescendo para cima
      ctx.font = font(NOME.weight, NOME.size);
      const lines = quebrar2(ctx, nome);
      s = Math.min(...lines.map((l) => fitSize(ctx, l, { ...NOME, min: NOME.min2 })));
      ctx.font = font(NOME.weight, s);
      ctx.fillText(lines[1], NOME.x, base);
      ctx.fillText(lines[0], NOME.x, base - s * 1.0);
    } else {
      ctx.fillText(nome, NOME.x, base);
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function desenharBarra(ctx, imgs, L, tarja, logo) {
  const y0 = L.barraY, cy = (y0 + H) / 2 + 3; // 1303, como no modelo
  ctx.fillStyle = BARRA;
  ctx.fillRect(0, y0, W, H - y0);

  // texto à esquerda
  if (tarja?.texto) {
    ctx.font = font(600, 20);
    setTrack(ctx, 20 * 0.08);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(tarja.texto.toUpperCase(), 40, cy + 7);
    setTrack(ctx, 0);
  }

  // à direita: [CazéTV] | [logo do patrocinador]
  let right = 1040;
  if (logo) {
    const lw = logo.naturalWidth, lh = logo.naturalHeight;
    if (tarja.fundo === 'nenhum') {
      let s = Math.sqrt(7000 / (lw * lh));
      s = Math.min(s, 60 / lh, 230 / lw);
      const w = lw * s, h = lh * s;
      ctx.drawImage(logo, right - w, cy - h / 2, w, h);
      right -= w;
    } else {
      let s = Math.sqrt(4600 / (lw * lh));
      s = Math.min(s, 50 / lh, 200 / lw);
      const w = lw * s, h = lh * s;
      const boxW = Math.max(120, w + 24), boxH = 83;
      const bx = right - boxW, by = cy - boxH / 2;
      ctx.fillStyle = tarja.fundo === 'cor' && tarja.cor ? tarja.cor : '#FFFFFF';
      roundRect(ctx, bx, by, boxW, boxH, 12);
      ctx.fill();
      ctx.drawImage(logo, bx + (boxW - w) / 2, cy - h / 2, w, h);
      right = bx;
    }
    // divisor
    right -= 16;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(right - 2, cy - 34, 2, 68);
    right -= 18;
  }
  const ch = 62, cw = imgs.caze.naturalWidth * (ch / imgs.caze.naturalHeight);
  ctx.drawImage(imgs.caze, right - cw, cy - ch / 2, cw, ch);
}

export function render(ctx, imgs, st) {
  const L = st.versao === 'com' ? LAYOUT.com : LAYOUT.sem;
  const m = st.medalha;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  desenharFoto(ctx, st);

  // degradê (sobe junto com o texto na versão com tarja)
  ctx.drawImage(imgs.degrade, 0, L.dyTexto);
  if (L.dyTexto) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, H + L.dyTexto - 1, W, -L.dyTexto + 1);
  }

  if (L.logoTopo) ctx.drawImage(imgs.caze, LOGO_TOPO.x, LOGO_TOPO.y, LOGO_TOPO.w, LOGO_TOPO.h);

  desenharPicto(ctx, st.pictoImg);
  desenharRotulo(ctx, st.rotulo);

  const moeda = imgs[`moeda-${m}`];
  const mw = moeda.naturalWidth * L.moeda, mh = moeda.naturalHeight * L.moeda;
  ctx.drawImage(moeda, L.moeda === 1 ? MOEDA.x : W - mw, MOEDA.y, mw, mh);

  desenharTextos(ctx, st, L.dyTexto);

  const t = imgs[`titulo-${m}`];
  const [tx, ty] = MEDALHAS[m].titulo;
  ctx.drawImage(t, tx, ty + L.dyTitulo);

  const faixa = imgs[`faixa-${m}`];
  if (st.versao === 'com') {
    ctx.drawImage(faixa, 0, 0, W, L.faixaH, 0, L.faixaY, W, L.faixaH);
    if (st.tarjaModo === 'pronta') {
      ctx.fillStyle = BARRA;
      ctx.fillRect(0, L.barraY, W, H - L.barraY);
    } else if (st.rascunho?.logoImg) {
      desenharBarra(ctx, imgs, L, st.rascunho, st.rascunho.logoImg); // prévia do cadastro em andamento
    } else {
      desenharBarra(ctx, imgs, L, st.tarja, st.tarjaLogo);
    }
  } else {
    ctx.drawImage(faixa, 0, 1322);
  }

  // tarja pronta enviada pela pessoa: por cima de todas as camadas
  if (st.versao === 'com' && st.tarjaModo === 'pronta' && st.tarjaPronta) desenharTarjaPronta(ctx, st.tarjaPronta);
  ctx.restore();
}

// Ocupa a largura toda e encosta no rodapé: uma arte 1080 × 1350 cobre o quadro inteiro,
// uma faixa (ex.: 1080 × 100) fica só embaixo.
function desenharTarjaPronta(ctx, img) {
  const iw = img.naturalWidth || W, ih = img.naturalHeight || H;
  const h = ih * (W / iw);
  ctx.drawImage(img, 0, H - h, W, h);
}

// ---------- interface ----------
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mount(root) {
  const prefs = lerPrefs();
  const modInicial = MODALIDADES.find((x) => x.nome === prefs.modalidade) || MODALIDADES.find((x) => x.nome === 'Judô') || MODALIDADES[0];
  const st = {
    versao: prefs.versao === 'com' ? 'com' : 'sem',
    medalha: MEDALHAS[prefs.medalha] ? prefs.medalha : 'ouro',
    modalidade: modInicial.nome,
    rotulo: modInicial.nome,
    pictoImg: null,
    nome: 'Beatriz Souza',
    comp: 'Grand Prix de Zagreb',
    foto: null, zoom: 1, ox: 0, oy: 0,
    tarjas: [], tarjaId: prefs.tarjaId || null, tarja: null, tarjaLogo: null,
    tarjaModo: prefs.tarjaModo === 'pronta' ? 'pronta' : 'cadastrada',
    tarjaPronta: null, tarjaProntaNome: '',
    rascunho: null,
  };

  root.innerHTML = `
  <div class="editor">
    <aside class="painel">
      <div class="painel-head">
        <h1>Medalha</h1>
        <p>Pódio de atleta brasileiro, 1080 × 1350</p>
      </div>

      <section class="grupo">
        <span class="rotulo">Versão</span>
        <div class="seg" role="radiogroup" aria-label="Versão">
          <button type="button" data-versao="sem">Sem tarja</button>
          <button type="button" data-versao="com">Com tarja</button>
        </div>
      </section>

      <section class="grupo">
        <span class="rotulo">Medalha</span>
        <div class="seg medalhas" role="radiogroup" aria-label="Medalha">
          ${Object.entries(MEDALHAS).map(([k, v]) => `<button type="button" data-medalha="${k}"><i style="background:${v.dot}"></i>${v.label}</button>`).join('')}
        </div>
      </section>

      <section class="grupo">
        <label class="rotulo" for="m-mod">Modalidade</label>
        <div id="m-mod"></div>
        <label class="rotulo sub" for="m-rotulo">Texto ao lado do pictograma</label>
        <input id="m-rotulo" type="text" maxlength="40" />
      </section>

      <section class="grupo">
        <label class="rotulo" for="m-nome">Nome do atleta</label>
        <input id="m-nome" type="text" maxlength="60" placeholder="Ex.: Rebeca Andrade" />
        <label class="rotulo sub" for="m-comp">Competição</label>
        <input id="m-comp" type="text" maxlength="70" placeholder="Ex.: Grand Prix de Zagreb" />
        <p class="dica">Nomes longos diminuem e, se precisar, quebram em duas linhas.</p>
      </section>

      <section class="grupo">
        <span class="rotulo">Foto</span>
        <label class="upload" id="m-upload">
          <input type="file" accept="image/*" id="m-foto" />
          <span class="upload-txt"><b>Enviar foto</b> ou arraste aqui</span>
        </label>
        <div class="foto-ctrl" id="m-fotoctrl" hidden>
          <label class="rotulo sub" for="m-zoom">Zoom</label>
          <input type="range" id="m-zoom" min="1" max="3" step="0.01" value="1" />
          <div class="linha">
            <button type="button" class="btn-sec" id="m-reset">Centralizar</button>
            <button type="button" class="btn-sec" id="m-rmfoto">Remover foto</button>
          </div>
          <p class="dica">Arraste a foto na prévia para enquadrar. Roda do mouse dá zoom.</p>
        </div>
      </section>

      <section class="grupo" id="m-tarjas" hidden>
        <div class="rotulo-linha">
          <span class="rotulo">Tarja</span>
          <span class="modo" id="m-modo"></span>
        </div>
        <div class="seg" role="radiogroup" aria-label="Tipo de tarja">
          <button type="button" data-tmodo="cadastrada">Patrocinador</button>
          <button type="button" data-tmodo="pronta">Tarja pronta</button>
        </div>

        <div class="tarja-pronta" id="m-tpronta" hidden>
          <label class="upload" id="m-tpup">
            <input type="file" accept="image/png,image/webp,image/svg+xml,image/jpeg" id="m-tpfile" />
            <span class="upload-txt" id="m-tptxt"><b>Enviar tarja pronta</b> PNG com transparência</span>
          </label>
          <p class="dica">Fica por cima de todas as camadas. Uma arte 1080 × 1350 cobre o quadro todo; uma faixa (ex.: 1080 × 100) encaixa no rodapé.</p>
          <button type="button" class="btn-sec largo" id="m-tprm" hidden>Remover tarja pronta</button>
        </div>

        <div class="tarja-cad" id="m-tcad">
        <div class="tarjas-lista" id="m-tlista"></div>
        <button type="button" class="btn-sec largo" id="m-nova">+ Cadastrar tarja</button>
        <form class="tarja-form" id="m-tform" hidden>
          <label class="rotulo sub" for="t-nome">Patrocinador</label>
          <input id="t-nome" type="text" maxlength="80" placeholder="Ex.: Honda" required />
          <label class="rotulo sub" for="t-texto">Texto da tarja</label>
          <input id="t-texto" type="text" maxlength="40" value="OFERECIMENTO" />
          <span class="rotulo sub">Logo</span>
          <label class="upload pequeno">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" id="t-logo" />
            <span class="upload-txt" id="t-logotxt"><b>Escolher logo</b> PNG ou SVG</span>
          </label>
          <span class="rotulo sub">Fundo do logo</span>
          <div class="seg" id="t-fundo">
            <button type="button" data-fundo="branco" class="on">Branca</button>
            <button type="button" data-fundo="cor">Colorida</button>
            <button type="button" data-fundo="nenhum">Sem caixa</button>
          </div>
          <div class="cores" id="t-cores" hidden>
            <span class="rotulo sub">Cor da caixa</span>
            <div class="swatches" id="t-swatches" role="radiogroup" aria-label="Cores do logo"></div>
            <label class="cor-custom">
              <input type="color" id="t-cor" value="#FFFFFF" />
              <span>Outra cor <b id="t-corhex">#FFFFFF</b></span>
            </label>
          </div>
          <div class="linha">
            <button type="button" class="btn-sec" id="t-cancelar">Cancelar</button>
            <button type="submit" class="btn-pri" id="t-salvar">Salvar tarja</button>
          </div>
        </form>
        </div>
      </section>

      <div class="acoes">
        <button type="button" class="btn-pri grande" id="m-baixar">Baixar PNG</button>
      </div>
    </aside>

    <section class="palco">
      <div class="quadro" id="m-quadro">
        <canvas id="m-canvas" width="${W}" height="${H}" aria-label="Prévia da arte"></canvas>
        <div class="carregando" id="m-load">Carregando padrão…</div>
        <div class="soltar" id="m-soltar">Solte a foto aqui</div>
      </div>
    </section>
  </div>`;

  const $ = (s) => root.querySelector(s);
  const canvas = $('#m-canvas');
  const ctx = canvas.getContext('2d');
  let imgs = null;
  let raf = 0;
  const pintar = () => {
    if (!imgs) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => render(ctx, imgs, st));
  };
  const salvarPrefs = () => gravarPrefs({ versao: st.versao, medalha: st.medalha, modalidade: st.modalidade, tarjaId: st.tarjaId, tarjaModo: st.tarjaModo });

  // versão / medalha
  const marcar = () => {
    root.querySelectorAll('[data-versao]').forEach((b) => b.classList.toggle('on', b.dataset.versao === st.versao));
    root.querySelectorAll('[data-medalha]').forEach((b) => b.classList.toggle('on', b.dataset.medalha === st.medalha));
    root.querySelectorAll('[data-tmodo]').forEach((b) => b.classList.toggle('on', b.dataset.tmodo === st.tarjaModo));
    $('#m-tarjas').hidden = st.versao !== 'com';
    $('#m-tcad').hidden = st.tarjaModo !== 'cadastrada';
    $('#m-tpronta').hidden = st.tarjaModo !== 'pronta';
    $('#m-modo').hidden = st.tarjaModo !== 'cadastrada';
  };
  root.querySelectorAll('[data-versao]').forEach((b) => b.addEventListener('click', () => {
    st.versao = b.dataset.versao; marcar(); salvarPrefs(); pintar();
    if (st.versao === 'com' && st.tarjaModo === 'cadastrada' && !st.tarjas.length) toast('Cadastre a primeira tarja para usar nesta versão.');
  }));
  root.querySelectorAll('[data-tmodo]').forEach((b) => b.addEventListener('click', () => {
    st.tarjaModo = b.dataset.tmodo; marcar(); salvarPrefs(); pintar();
  }));
  root.querySelectorAll('[data-medalha]').forEach((b) => b.addEventListener('click', () => {
    st.medalha = b.dataset.medalha; marcar(); salvarPrefs(); pintar();
  }));

  // modalidade
  const setModalidade = async (nome) => {
    const mod = MODALIDADES.find((x) => x.nome === nome);
    if (!mod) return;
    st.modalidade = mod.nome;
    st.rotulo = mod.nome;
    $('#m-rotulo').value = mod.nome;
    salvarPrefs();
    st.pictoImg = await getPicto(mod.picto);
    pintar();
  };
  const combo = createCombobox({
    items: MODALIDADES.map((m) => ({ value: m.nome, label: m.nome, icon: pictoSrc(m.picto) })),
    value: st.modalidade,
    placeholder: 'Buscar esporte…',
    onChange: setModalidade,
  });
  $('#m-mod').replaceWith(combo.el);
  combo.el.id = 'm-mod';
  $('#m-rotulo').value = st.rotulo;
  $('#m-rotulo').addEventListener('input', (e) => { st.rotulo = e.target.value; pintar(); });

  // textos
  $('#m-nome').value = st.nome;
  $('#m-comp').value = st.comp;
  $('#m-nome').addEventListener('input', (e) => { st.nome = e.target.value; pintar(); });
  $('#m-comp').addEventListener('input', (e) => { st.comp = e.target.value; pintar(); });

  // foto
  const usarFoto = (file) => {
    if (!file || !file.type.startsWith('image/')) return toast('Envie um arquivo de imagem.', 'erro');
    const url = URL.createObjectURL(file);
    loadImage(url).then((img) => {
      st.foto = img; st.zoom = 1; st.ox = 0; st.oy = 0;
      $('#m-zoom').value = 1;
      $('#m-fotoctrl').hidden = false;
      $('#m-upload').classList.add('tem');
      $('#m-upload .upload-txt').innerHTML = `<b>Trocar foto</b> ${esc(file.name)}`;
      pintar();
    }).catch(() => toast('Não consegui abrir essa imagem.', 'erro'));
  };
  $('#m-foto').addEventListener('change', (e) => usarFoto(e.target.files[0]));
  $('#m-zoom').addEventListener('input', (e) => { st.zoom = +e.target.value; pintar(); });
  $('#m-reset').addEventListener('click', () => { st.zoom = 1; st.ox = 0; st.oy = 0; $('#m-zoom').value = 1; pintar(); });
  $('#m-rmfoto').addEventListener('click', () => {
    st.foto = null; $('#m-fotoctrl').hidden = true; $('#m-foto').value = '';
    $('#m-upload').classList.remove('tem');
    $('#m-upload .upload-txt').innerHTML = '<b>Enviar foto</b> ou arraste aqui';
    pintar();
  });

  // arrastar para enquadrar + zoom com a roda
  const escala = () => W / canvas.getBoundingClientRect().width;
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!st.foto) return;
    drag = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('arrastando');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = escala();
    st.ox = drag.ox + (e.clientX - drag.x) * k;
    st.oy = drag.oy + (e.clientY - drag.y) * k;
    pintar();
  });
  const fim = () => { drag = null; canvas.classList.remove('arrastando'); };
  canvas.addEventListener('pointerup', fim);
  canvas.addEventListener('pointercancel', fim);
  canvas.addEventListener('wheel', (e) => {
    if (!st.foto) return;
    e.preventDefault();
    st.zoom = Math.max(1, Math.min(3, st.zoom * (e.deltaY < 0 ? 1.05 : 1 / 1.05)));
    $('#m-zoom').value = st.zoom;
    pintar();
  }, { passive: false });

  // soltar arquivo na prévia
  const quadro = $('#m-quadro');
  ['dragenter', 'dragover'].forEach((ev) => quadro.addEventListener(ev, (e) => { e.preventDefault(); quadro.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach((ev) => quadro.addEventListener(ev, (e) => { e.preventDefault(); quadro.classList.remove('drop'); }));
  quadro.addEventListener('drop', (e) => usarFoto(e.dataTransfer.files[0]));
  const up = $('#m-upload');
  ['dragenter', 'dragover'].forEach((ev) => up.addEventListener(ev, (e) => { e.preventDefault(); up.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach((ev) => up.addEventListener(ev, (e) => { e.preventDefault(); up.classList.remove('drop'); }));
  up.addEventListener('drop', (e) => usarFoto(e.dataTransfer.files[0]));

  // ---- tarjas ----
  const escolherTarja = async (id) => {
    st.tarjaId = id;
    st.tarja = st.tarjas.find((t) => t.id === id) || null;
    st.tarjaLogo = await getLogo(st.tarja);
    salvarPrefs();
    pintarLista();
    pintar();
  };
  function pintarLista() {
    const lista = $('#m-tlista');
    if (!st.tarjas.length) {
      lista.innerHTML = '<p class="vazio">Nenhuma tarja cadastrada ainda.</p>';
      return;
    }
    lista.innerHTML = st.tarjas.map((t) => `
      <div class="tarja-item ${t.id === st.tarjaId ? 'on' : ''}" data-id="${esc(t.id)}" role="radio" aria-checked="${t.id === st.tarjaId}" tabindex="0">
        <span class="tarja-logo ${t.fundo === 'nenhum' ? 'escuro' : ''}"${t.fundo === 'cor' && /^#[0-9a-f]{6}$/i.test(t.cor || '') ? ` style="background:${t.cor}"` : ''}><img src="${esc(t.logo)}" alt="" /></span>
        <span class="tarja-info"><b>${esc(t.nome)}</b><small>${esc(t.texto || '')}</small></span>
        <button type="button" class="tarja-x" data-del="${esc(t.id)}" aria-label="Excluir tarja ${esc(t.nome)}">×</button>
      </div>`).join('');
  }
  $('#m-tlista').addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      const t = st.tarjas.find((x) => x.id === del.dataset.del);
      if (!t || !confirm(`Excluir a tarja "${t.nome}"? Ela some para todo mundo que usa o app.`)) return;
      try {
        await Tarjas.remover(t.id);
        st.tarjas = st.tarjas.filter((x) => x.id !== t.id);
        if (st.tarjaId === t.id) await escolherTarja(st.tarjas[0]?.id || null);
        else pintarLista();
        toast('Tarja excluída.');
      } catch (err) { toast(err.message, 'erro'); }
      return;
    }
    const item = e.target.closest('.tarja-item');
    if (item) escolherTarja(item.dataset.id);
  });
  $('#m-tlista').addEventListener('keydown', (e) => {
    const item = e.target.closest('.tarja-item');
    if (item && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); escolherTarja(item.dataset.id); }
  });

  const form = $('#m-tform');
  let novoLogo = null, novoLogoImg = null, novoFundo = 'branco', novaCor = '#FFFFFF', coresLogo = [];

  // prévia ao vivo do cadastro: a arte mostra a tarja nova enquanto ela é montada
  const atualizarRascunho = () => {
    st.rascunho = form.hidden || !novoLogoImg ? null : {
      texto: $('#t-texto').value.trim(), fundo: novoFundo, cor: novaCor, logoImg: novoLogoImg,
    };
    pintar();
  };
  const marcarFundo = () => {
    form.querySelectorAll('[data-fundo]').forEach((x) => x.classList.toggle('on', x.dataset.fundo === novoFundo));
    $('#t-cores').hidden = novoFundo !== 'cor';
  };
  const setCor = (c) => {
    novaCor = c.toUpperCase();
    $('#t-cor').value = novaCor;
    $('#t-corhex').textContent = novaCor;
    $('#t-swatches').querySelectorAll('[data-cor]').forEach((b) => {
      const on = b.dataset.cor === novaCor;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
    });
    atualizarRascunho();
  };
  const pintarSwatches = () => {
    const el = $('#t-swatches');
    if (!coresLogo.length) {
      el.innerHTML = '<p class="dica">Envie o logo para ver as cores dele aqui.</p>';
      return;
    }
    el.innerHTML = coresLogo.map((c) => `<button type="button" class="swatch" data-cor="${c}" style="background:${c}" role="radio" aria-checked="false" title="${c}" aria-label="Cor ${c}"></button>`).join('');
    setCor(novaCor);
  };
  // cor sugerida: a mais presente no logo que não seja quase branca nem quase preta
  const corSugerida = () => coresLogo.find((c) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    return l > 30 && l < 235;
  }) || coresLogo[0] || '#FFFFFF';

  $('#m-nova').addEventListener('click', () => { form.hidden = false; $('#m-nova').hidden = true; $('#t-nome').focus(); });
  const fecharForm = () => {
    form.hidden = true; $('#m-nova').hidden = false; form.reset();
    novoLogo = null; novoLogoImg = null; novoFundo = 'branco'; coresLogo = [];
    $('#t-logotxt').innerHTML = '<b>Escolher logo</b> PNG ou SVG';
    marcarFundo(); pintarSwatches(); setCor('#FFFFFF');
  };
  $('#t-cancelar').addEventListener('click', fecharForm);
  form.querySelectorAll('[data-fundo]').forEach((b) => b.addEventListener('click', () => {
    novoFundo = b.dataset.fundo;
    if (novoFundo === 'cor' && novaCor === '#FFFFFF' && coresLogo.length) setCor(corSugerida());
    marcarFundo(); atualizarRascunho();
  }));
  $('#t-swatches').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cor]');
    if (b) setCor(b.dataset.cor);
  });
  $('#t-cor').addEventListener('input', (e) => setCor(e.target.value));
  $('#t-texto').addEventListener('input', atualizarRascunho);
  $('#t-logo').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      novoLogo = await Tarjas.prepararLogo(f);
      novoLogoImg = await loadImage(novoLogo);
      coresLogo = Tarjas.coresDoLogo(novoLogoImg);
      $('#t-logotxt').innerHTML = `<img src="${novoLogo}" alt="" class="logo-mini" /> ${esc(f.name)}`;
      if (novoFundo === 'cor') novaCor = corSugerida();
      pintarSwatches();
      atualizarRascunho();
    } catch (err) { novoLogo = null; novoLogoImg = null; toast(err.message, 'erro'); }
  });
  pintarSwatches();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = $('#t-nome').value.trim();
    if (!nome) return toast('Informe o nome do patrocinador.', 'erro');
    if (!novoLogo) return toast('Escolha o arquivo do logo.', 'erro');
    const btn = $('#t-salvar');
    btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const t = await Tarjas.salvar({ nome, texto: $('#t-texto').value.trim(), fundo: novoFundo, cor: novaCor, logo: novoLogo });
      st.tarjas.push(t);
      fecharForm();
      await escolherTarja(t.id);
      toast(`Tarja "${t.nome}" salva.`);
    } catch (err) {
      toast(err.message, 'erro');
    } finally {
      btn.disabled = false; btn.textContent = 'Salvar tarja';
    }
  });

  Tarjas.listar().then(async (lista) => {
    st.tarjas = lista;
    $('#m-modo').textContent = Tarjas.getModo() === 'nuvem' ? 'Salvas para o time' : 'Salvas neste navegador';
    $('#m-modo').title = Tarjas.getModo() === 'nuvem'
      ? 'As tarjas ficam no Vercel Blob e aparecem para todos que usam o app.'
      : 'Sem armazenamento na nuvem: as tarjas ficam só neste navegador.';
    const id = lista.some((t) => t.id === st.tarjaId) ? st.tarjaId : lista[0]?.id || null;
    await escolherTarja(id);
  });

  // ---- tarja pronta (arquivo) ----
  const usarTarjaPronta = (file) => {
    if (!file || !file.type.startsWith('image/')) return toast('Envie a tarja como imagem (PNG de preferência).', 'erro');
    const url = URL.createObjectURL(file);
    loadImage(url).then((img) => {
      st.tarjaPronta = img;
      st.tarjaProntaNome = file.name.replace(/\.[^.]+$/, '');
      $('#m-tpup').classList.add('tem');
      $('#m-tptxt').innerHTML = `<b>Trocar tarja pronta</b> ${esc(file.name)}`;
      $('#m-tprm').hidden = false;
      pintar();
    }).catch(() => toast('Não consegui abrir esse arquivo.', 'erro'));
  };
  $('#m-tpfile').addEventListener('change', (e) => usarTarjaPronta(e.target.files[0]));
  const tpup = $('#m-tpup');
  ['dragenter', 'dragover'].forEach((ev) => tpup.addEventListener(ev, (e) => { e.preventDefault(); tpup.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach((ev) => tpup.addEventListener(ev, (e) => { e.preventDefault(); tpup.classList.remove('drop'); }));
  tpup.addEventListener('drop', (e) => usarTarjaPronta(e.dataTransfer.files[0]));
  $('#m-tprm').addEventListener('click', () => {
    st.tarjaPronta = null; st.tarjaProntaNome = '';
    $('#m-tpfile').value = '';
    $('#m-tpup').classList.remove('tem');
    $('#m-tptxt').innerHTML = '<b>Enviar tarja pronta</b> PNG com transparência';
    $('#m-tprm').hidden = true;
    pintar();
  });

  // baixar
  $('#m-baixar').addEventListener('click', () => {
    if (!imgs) return;
    const pronta = st.versao === 'com' && st.tarjaModo === 'pronta';
    if (pronta && !st.tarjaPronta) return toast('Envie a tarja pronta antes de baixar.', 'erro');
    if (st.versao === 'com' && !pronta && !st.tarja) return toast('Escolha ou cadastre uma tarja antes de baixar.', 'erro');
    if (st.versao === 'com' && !pronta && st.rascunho) return toast('Salve ou cancele a tarja em cadastro antes de baixar.', 'erro');
    render(ctx, imgs, st);
    canvas.toBlob((blob) => {
      const a = document.createElement('a');
      const sufixo = st.versao !== 'com' ? '' : pronta ? 'tarja-' + (slug(st.tarjaProntaNome) || 'pronta') : 'tarja-' + slug(st.tarja.nome);
      const partes = ['medalha', st.medalha, slug(st.nome) || 'atleta', sufixo].filter(Boolean);
      a.download = partes.join('-') + '.png';
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  });

  marcar();
  Promise.all([carregarAssets(), getPicto(modInicial.picto)]).then(([i, pic]) => {
    imgs = i;
    st.pictoImg = pic;
    $('#m-load').hidden = true;
    pintar();
  }).catch((err) => {
    console.error(err);
    $('#m-load').textContent = 'Não consegui carregar o padrão. Recarregue a página.';
  });
}
