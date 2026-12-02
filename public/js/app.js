// Shell do app: menu de padrões + roteamento por hash (#/medalha).
// Para anexar um padrão novo: crie js/padroes/<id>.js exportando mount(el) e registre aqui.
import * as medalha from './padroes/medalha.js';

const PADROES = [
  { id: 'medalha', nome: 'Medalha', modulo: medalha },
  { id: 'em-breve', nome: 'Em breve', modulo: null },
];

const nav = document.getElementById('padroes');
const app = document.getElementById('app');
let atual = null;

function renderNav(id) {
  nav.innerHTML = '';
  for (const p of PADROES) {
    const a = document.createElement(p.modulo ? 'a' : 'span');
    a.textContent = p.nome;
    a.className = 'padrao-tab' + (p.id === id ? ' ativo' : '') + (p.modulo ? '' : ' desativado');
    if (p.modulo) a.href = `#/${p.id}`;
    else a.title = 'Novos padrões serão anexados aqui';
    nav.appendChild(a);
  }
}

function rota() {
  const id = (location.hash.replace(/^#\/?/, '') || 'medalha').split('/')[0];
  const p = PADROES.find((x) => x.id === id && x.modulo) || PADROES[0];
  renderNav(p.id);
  if (atual === p.id) return;
  atual = p.id;
  app.innerHTML = '';
  p.modulo.mount(app);
}

window.addEventListener('hashchange', rota);
rota();
