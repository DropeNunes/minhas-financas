// Gastos da casa — versão simples, só leitura. Lê o casa.json de um repositório privado próprio, que não tem
// mais nada além do que aparece aqui. O que entra nesse arquivo é decidido no scripts/casa.py do repo de dados.
const API = 'https://api.github.com/repos/DropeNunes/minhas-financas-casa-dados/contents/casa.json';
const K_TOKEN = 'casa.token', K_CACHE = 'casa.dados', K_TAB = 'casa.tab';
const $ = (s) => document.querySelector(s);
const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v, dec = 2) => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: dec, maximumFractionDigits: dec });
const brl0 = (v) => brl(v, 0);
const dataMes = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1);
const mesNome = (ym) => dataMes(ym).toLocaleDateString('pt-BR', { month: 'long' });
const mesLongo = (ym) => dataMes(ym).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const dia = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const bar = (p, cls = '', thin = false) => `<div class="bar${thin ? ' thin' : ''}"><i class="${cls}" style="width:${Math.min(Math.max(p, 0), 1) * 100}%"></i></div>`;
const ICON = {
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

const TABS = [['gastos', 'Gastos', 'chart'], ['cartao', 'Cartão', 'card'], ['meta', 'Meta', 'goal']];
let D = null, tab = store.get(K_TAB) || 'gastos', mes = null, erro = '', carregando = false;

async function carregar() {
  const token = store.get(K_TOKEN);
  if (!token) return render();
  carregando = true; erro = ''; render();
  try {
    const r = await fetch(API, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' }, cache: 'no-store' });
    if (r.status === 401 || r.status === 403 || r.status === 404) throw new Error('O código de acesso não funcionou ou expirou. Peça um novo.');
    if (!r.ok) throw new Error('Não deu para atualizar agora. Tente de novo em instantes.');
    const txt = await r.text(); D = JSON.parse(txt); store.set(K_CACHE, txt);
  } catch (e) {
    erro = e.name === 'TypeError' ? 'Sem conexão. Mostrando os últimos dados salvos.' : e.message;
  }
  carregando = false; render();
}

const header = (titulo) => `<header class="lt"><div><p class="eyebrow">${D ? `Atualizado em ${esc(new Date(D.atualizado).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }))}` : ''}</p><h1>${esc(titulo)}</h1></div>
  <button class="tb${carregando ? ' spin' : ''}" data-act="reload" aria-label="Atualizar">${svg('refresh')}</button></header>${erro ? `<p class="err" role="alert">${esc(erro)}</p>` : ''}`;
const mesAtual = () => D.meses.find((m) => m.mes === mes) || D.meses[D.meses.length - 1];
const cor = (v, meta) => (v > meta ? 'ex' : v >= meta * .8 ? 'at' : 'ok');

// Só vira botão quando a categoria tem lançamentos para mostrar; as outras vêm só com o total.
const linha = (c, onde, dentro, val) => c.itens?.length
  ? `<button class="row tap" data-cat="${esc(c.nome)}" data-onde="${onde}"><div class="grow"><p class="t">${esc(c.nome)}</p>${dentro}</div>${val}<span class="chev" aria-hidden="true">›</span></button>`
  : `<div class="row"><div class="grow"><p class="t">${esc(c.nome)}</p>${dentro}</div>${val}</div>`;

function telaGastos() {
  const g = mesAtual(), passou = g.total > g.meta;
  return header('Gastos')
    + `<div class="seg" role="group" aria-label="Mês">${D.meses.map((m) => `<button data-mes="${m.mes}" aria-pressed="${m === g}">${esc(mesNome(m.mes))}</button>`).join('')}</div>
    <section class="card"><p class="lbl">Gasto em ${esc(mesNome(g.mes))}</p><p class="big round">${brl0(g.total)}<small>de ${brl0(g.meta)}</small></p>${bar(g.total / g.meta, `c-${cor(g.total, g.meta)}`)}
    <p class="cap" style="margin-top:8px">${passou ? `Passou ${brl0(g.total - g.meta)} da meta` : `Ainda dá para gastar ${brl0(g.meta - g.total)}`}</p></section>
    <div class="grid2"><div class="tile"><p class="k">Na conta</p><p class="v round">${brl0(D.conta)}</p></div>
    <button class="tile toca" data-tab="cartao"><p class="k">Fatura de ${esc(mesNome(D.cartao.mes))}</p><p class="v round">${brl0(D.cartao.total)}</p></button></div>
    <h2>Metas por categoria</h2><div class="list">${g.categorias.map((c) => {
      const s = c.meta == null ? 'nd' : cor(c.real, c.meta);
      return linha(c, 'gastos', c.meta == null ? '' : bar(c.real / c.meta, `c-${s}`, true),
        `<div class="val"><p class="t-${s}" style="font-weight:600">${brl0(c.real)}</p><p class="d">${c.meta == null ? 'sem meta' : `de ${brl0(c.meta)}`}</p></div>`);
    }).join('')}</div>`;
}

function telaCartao() {
  const c = D.cartao;
  return header('Cartão')
    + `<section class="card"><p class="lbl">Fatura de ${esc(mesNome(c.mes))}, até agora</p><p class="big round">${brl(c.total)}</p></section>
    ${c.fechada ? `<div class="list"><div class="row"><div class="grow"><p class="t">Fatura fechada</p><p class="d">vence ${dia(c.fechada.vence)}</p></div><div class="val">${brl(c.fechada.valor)}</div></div></div>` : ''}
    <h2>O que tem na fatura</h2><div class="list">${c.grupos.map((g) => linha(g, 'cartao', '', `<div class="val">${brl(g.real)}</div>`)).join('')}</div>`;
}

function telaMeta() {
  const m = D.meta, falta = m.alvo - m.saldo;
  return header('Meta')
    + `<section class="card goal"><p class="lbl">${esc(m.nome)}</p><p class="big round">${brl0(m.saldo)}<small>de ${brl0(m.alvo)}</small></p>${bar(m.progresso, 'c-ok')}
    <div class="kv"><span>Já juntado</span><span>${Math.floor(m.progresso * 100)}%</span>${falta > 0 ? `<span>Falta</span><span>${brl0(falta)}</span>` : ''}<span>Prazo</span><span>${esc(mesLongo(m.prazo))}</span></div></section>`;
}

const telaSetup = () => `<div class="setup"><header class="lt"><div><p class="eyebrow">Primeiro acesso</p><h1>Gastos da casa</h1></div></header>
  <section class="card"><p>Cole o código de acesso. Ele fica guardado só neste aparelho e só permite ver, nunca alterar.</p>
  <p class="cap" style="margin-top:8px">No iPhone, adicione antes à Tela de Início (Compartilhar → Adicionar à Tela de Início) e cole o código no app aberto por lá.</p>
  <form id="f-token"><input id="token" type="password" aria-label="Código de acesso" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Código de acesso" style="background:var(--fill2)" required>
  <button class="btn" type="submit">Entrar</button></form></section></div>`;

function render() {
  if (!store.get(K_TOKEN)) { tabs.hidden = true; view.innerHTML = telaSetup(); return; }
  if (!D) {
    tabs.hidden = true;
    view.innerHTML = header('Gastos da casa') + (carregando ? '<p class="empty">Carregando…</p>' : '<button class="btn sec" data-act="sair">Usar outro código</button>');
    return;
  }
  tabs.hidden = false;
  view.innerHTML = ({ cartao: telaCartao, meta: telaMeta }[tab] || telaGastos)();
  tabs.innerHTML = TABS.map(([id, nome, ic]) => `<button data-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}>${svg(ic)}<span>${nome}</span></button>`).join('');
}

function detalhe(nome, onde) {
  const c = (onde === 'cartao' ? D.cartao.grupos : mesAtual().categorias).find((x) => x.nome === nome);
  sheet.innerHTML = `<div class="hd"><h3>${esc(nome)}</h3><button data-act="close">OK</button></div><div class="bd">
    <section class="card"><p class="lbl">${onde === 'cartao' ? 'Nesta fatura' : esc(mesLongo(mesAtual().mes))}</p><p class="big round" style="font-size:32px">${brl(c.real)}${c.meta == null ? '' : `<small>de ${brl0(c.meta)}</small>`}</p></section>
    <div class="list">${c.itens.map((i) => `<div class="row"><div class="grow"><p class="t">${esc(i.desc)}</p><p class="d">${dia(i.data)}</p></div><div class="val${i.valor > 0 ? ' pos' : ''}">${brl(-i.valor)}</div></div>`).join('')}</div></div>`;
  sheet.showModal(); sheet.scrollTop = 0;
}

document.addEventListener('click', (e) => {
  if (e.target === sheet) return sheet.close();
  const t = e.target.closest('[data-tab],[data-mes],[data-cat],[data-act]');
  if (!t) return;
  const d = t.dataset;
  if (d.tab) { tab = d.tab; store.set(K_TAB, tab); render(); window.scrollTo(0, 0); }
  else if (d.mes) { mes = d.mes; render(); }
  else if (d.cat) detalhe(d.cat, d.onde);
  else if (d.act === 'close') sheet.close();
  else if (d.act === 'reload') carregar();
  else if (d.act === 'sair') { store.del(K_TOKEN); store.del(K_CACHE); erro = ''; render(); }
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  store.set(K_TOKEN, $('#token').value.trim()); carregar();
});

try { D = JSON.parse(store.get(K_CACHE)); } catch {}
render(); carregar();
document.addEventListener('visibilitychange', () => { if (!document.hidden && !carregando) carregar(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
