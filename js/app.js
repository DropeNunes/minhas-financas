// Minhas Finanças — lê o dados.json do repositório privado (via API do GitHub, com o token guardado neste
// aparelho) e mostra metas, gastos, cartão e fixos. Nenhum dado fica neste repositório público.
// A única coisa que o app grava é o ajustes.json (categorias escolhidas pelo Pedro).
import { criarAnalise } from './analise.js';
import { aplicar, escolher, destino, destinos, acharItem, mesesDe, ENTRADAS } from './ajustes.js';
const REPO = 'DropeNunes/minhas-financas-dados';
const API = `https://api.github.com/repos/${REPO}/contents/dados.json`;
const API_AJ = `https://api.github.com/repos/${REPO}/contents/ajustes.json`;
const K_AJ = 'mf.ajustes', K_TOKEN = 'mf.token', K_CACHE = 'mf.dados', K_TAB = 'mf.tab', K_OCULTO = 'mf.oculto';
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet');

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

// ---------- formatação (todo texto vindo dos dados passa por esc) ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let oculto = store.get(K_OCULTO) === '1'; // olho do cabeçalho: esconde os valores em reais
const brl = (v, dec = 2) => oculto ? 'R$ ••••' : (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: dec, maximumFractionDigits: dec });
const brl0 = (v) => brl(v, 0);
const txt = (s) => esc(oculto ? String(s ?? '').replace(/R\$\s?[\d.,]*\d( mil)?/g, 'R$ ••••') : s); // textos prontos dos dados, que trazem valores
const pct = (v) => `${Math.round((v ?? 0) * 100)}%`;
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const somaMes = (ym, n = 1) => { const t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
const mesNome = (ym) => ym ? `${MES[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}` : '—';
const mesLongo = (ym) => ym ? new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : '';
const dia = (d) => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
const quando = (iso) => {
  if (!iso) return 'sem dados';
  const t = new Date(iso), h = (Date.now() - t) / 36e5;
  if (h < 1) return 'há poucos minutos';
  if (h < 24) return `há ${Math.round(h)} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
};
const st = (s) => s === 'semmeta' ? 'nd' : s === 'estourou' ? 'ex' : s === 'atencao' ? 'at' : 'ok';
const bar = (p, o = {}) => `<div class="bar ${o.thin ? 'thin' : ''}"><i class="${o.fill || ''}" style="width:${Math.min(Math.max(p || 0, 0), 1) * 100}%;${o.color ? 'background:' + o.color : ''}"></i>${o.mark != null ? `<b style="left:calc(${Math.min(o.mark, 1) * 100}% - 1px)"></b>` : ''}</div>`;

const ICON = {
  olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  olhoOff: '<path d="M4 4l16 16M9.9 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.8 3.5M6.2 7.5A16.5 16.5 0 0 0 2.5 12S6 18.5 12 18.500a9 9 0 0 0 4-.9"/>',
  analise: '<path d="M3 17.5 9 11l4 4 8-9M15 6h6v6"/>',
  banco: '<path d="M3 9.5 12 4l9 5.500zM5.5 10v7M10 10v7M14 10v7M18.5 10v7M3 20h18"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.700L16 9.5"/>',
  alerta: '<path d="M12 4 2.8 19.500h18.400zM12 10v4.500M12 17v.1"/>',
  mercado: '<path d="M3 4h2.500l2.2 11h10l2-8H6.3"/><circle cx="9" cy="19" r="1.3"/><circle cx="16.5" cy="19" r="1.3"/>',
  carro: '<path d="M4 16v-4l2-5.500h12L20 12v4zM4 12h16M6.5 16v2.500M17.5 16v2.5"/>',
  saude: '<path d="M12 20S3.5 15 3.5 9.200A4.6 4.6 0 0 1 12 6.800a4.6 4.6 0 0 1 8.5 2.400C20.5 15 12 20 12 20z"/>',
  garfo: '<path d="M7 3v18M4 3v4.500a3 3 0 0 0 6 0V3M17 21v-7h-2.500V7c0-2.5 1.2-4 2.5-4z"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.500c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/>',
  sacola: '<path d="M5 8h14l1 12.500H4zM8.5 11V7a3.5 3.5 0 0 1 7 0v4"/>',
  repetir: '<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>',
  aviao: '<path d="M21 3 3 10.500l7 3.5 3.5 7z"/><path d="m10 14 4.5-4.5"/>',
  etiqueta: '<path d="M4 4h8l8.5 8.5-8 8L4 12z"/><circle cx="8.3" cy="8.3" r="1.2"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

// Ícone e cor de cada categoria; categoria nova cai na etiqueta cinza.
const CAT = { Mercado: ['mercado', '#10a37a'], Moradia: ['home', '#7c5ce8'], Transporte: ['carro', '#3b82f6'], 'Saúde e cuidados': ['saude', '#e5487f'], 'Restaurantes e lazer': ['garfo', '#e59a1c'],
  Yasmin: ['pessoa', '#b04fd6'], 'Compras e outros': ['sacola', '#ea7a2f'], Assinaturas: ['repetir', '#0e9bb8'], Viagem: ['aviao', '#5b67e8'] };
const catIco = (nome) => { const [i, c] = CAT[nome] || ['etiqueta', '#7b8698']; return `<span class="ico" style="background:${c}">${svg(i)}</span>`; };

const TABS = [['inicio', 'Início', 'home'], ['metas', 'Metas', 'goal'], ['gastos', 'Gastos', 'chart'], ['patrimonio', 'Patrimônio', 'analise'], ['cartao', 'Cartão', 'card']];
const SUB = ['fluxo', 'agenda']; // telas abertas a partir do Início, fora do menu
let D = null, AJ = { tx: {}, regras: {} }, tab = store.get(K_TAB), erro = '', aviso = '', carregando = false;

if (![...TABS.map((t) => t[0]), ...SUB].includes(tab)) tab = 'inicio';

// ---------- dados ----------
const cab = (extra) => ({ Authorization: `Bearer ${store.get(K_TOKEN)}`, 'X-GitHub-Api-Version': '2022-11-28', ...extra });
const deB64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const paraB64 = (t) => btoa(Array.from(new TextEncoder().encode(t), (c) => String.fromCharCode(c)).join(''));

async function lerAjustes() {
  const r = await fetch(API_AJ, { headers: cab({ Accept: 'application/vnd.github+json' }), cache: 'no-store' });
  if (r.status === 404) return { sha: undefined, aj: { tx: {}, regras: {} } };
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}. Tente de novo em instantes.`);
  const j = await r.json();
  return { sha: j.sha, aj: JSON.parse(deB64(j.content)) };
}
function usarAjustes(aj) { AJ = aj; store.set(K_AJ, JSON.stringify(aj)); if (D) aplicar(D, AJ); }

// Relê o arquivo antes de gravar, para não perder escolha feita em outro aparelho ou pela rotina.
async function gravarAjuste(item, balde, todos) {
  for (let tentativa = 0; ; tentativa++) {
    const { sha, aj } = await lerAjustes(), novo = escolher(aj, item, balde, todos);
    const r = await fetch(API_AJ, { method: 'PUT', headers: cab({ Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }),
      body: JSON.stringify({ message: 'ajuste de categoria pelo app', content: paraB64(JSON.stringify(novo, null, 1) + '\n'), sha }) });
    if (r.ok) return usarAjustes(novo);
    if ((r.status === 409 || r.status === 422) && tentativa < 2) continue;
    if (r.status === 401) throw new Error('Token recusado pelo GitHub (expirou ou foi apagado).');
    if (r.status === 403 || r.status === 404) throw new Error('SEM_ESCRITA');
    throw new Error(`GitHub respondeu ${r.status}. Tente de novo em instantes.`);
  }
}

async function carregar() {
  const token = store.get(K_TOKEN);
  if (!token) return render();
  carregando = true; erro = ''; render();
  try {
    const r = await fetch(API, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' }, cache: 'no-store' });
    if (r.status === 401) throw new Error('Token recusado pelo GitHub (expirou ou foi apagado). Toque na engrenagem e cole um novo.');
    if (r.status === 403 || r.status === 404) throw new Error('O token não enxerga o repositório minhas-financas-dados. Confira se ele dá acesso a esse repositório na permissão Contents.');
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status}. Tente de novo em instantes.`);
    const txt = await r.text(); D = JSON.parse(txt); store.set(K_CACHE, txt);
    aplicar(D, AJ);
    usarAjustes((await lerAjustes()).aj);
  } catch (e) {
    erro = e.message.includes('Failed to fetch') || e.name === 'TypeError' ? 'Sem conexão. Mostrando os últimos dados salvos.' : e.message;
  }
  carregando = false; render();
}

// ---------- telas ----------
function header(titulo, eyebrow, volta) {
  return `<header class="lt">${volta ? '<button class="tb volta" data-go="inicio" aria-label="Voltar ao Início">‹</button>' : ''}<div class="grow"><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(titulo)}</h1></div>
    <div class="acts"><button class="tb" data-act="olho" aria-label="${oculto ? 'Mostrar valores' : 'Ocultar valores'}">${svg(oculto ? 'olhoOff' : 'olho')}</button><button class="tb${carregando ? ' spin' : ''}" data-act="reload" aria-label="Atualizar">${svg('refresh')}</button>
    <button class="tb" data-act="config" aria-label="Configurações">${svg('gear')}</button></div></header>
    ${erro ? `<p class="err">${esc(erro)}</p>` : aviso ? `<p class="note" style="margin:-6px 4px 14px" role="status">${esc(aviso)}</p>` : ''}`;
}
const syncTxt = () => D ? `Bancos atualizados ${quando(D.ultimaSync)}` : '';
const mesSo = (ym) => mesLongo(ym).split(' ')[0];

// Bloco que abre com um toque. O que está aberto fica em `abertos`, para não fechar quando a tela é refeita.
const abertos = new Set(['fut-0']);
const abre = (id, cls, topo, corpo) => `<details class="mais ${cls}" data-abre="${esc(id)}"${abertos.has(id) ? ' open' : ''}><summary class="${topo.link ? 'link' : 'row tap'}">${topo.link ? esc(topo.link)
  : `<div class="grow"><p class="t">${esc(topo.t)}</p></div>${topo.v ? `<div class="val num ${topo.cor || ''}">${topo.v}</div>` : ''}<span class="chev" aria-hidden="true">›</span>`}</summary>${corpo}</details>`;

// Valor curto, para eixos de gráfico.
const k = (v) => oculto ? '••' : Math.abs(v) >= 1000 ? `${(Math.round(v / 100) / 10).toLocaleString('pt-BR').replace('-', '−')}k` : String(Math.round(v));
const AN = criarAnalise({ esc, brl, brl0, mesNome, mesSo, mesLongo, somaMes, dia, abre, k });
let calMes = null, calDia = null;
function telaAgenda() {
  if (!calMes || calMes < D.gastos.mes) calMes = D.gastos.mes;
  return header('Calendário', syncTxt(), true) + AN.calendario(D, calMes, calDia);
}

// Compara a categoria com o mês anterior, sempre até o mesmo dia do mês.
const ate = (itens, d) => -(itens || []).filter((i) => +i.data.slice(8, 10) <= d).reduce((s, i) => s + i.valor, 0);
function variacao(b) {
  const g = D.gastos, ant = D.gastosAnterior?.baldes.find((x) => x.balde === b.balde), a = ant ? ate(ant.itens, g.diaRef) : 0;
  if (a < 1) return '';
  const v = Math.round((b.real / a - 1) * 100);
  return v ? `<span class="var ${v > 0 ? 'up' : 'down'}" aria-label="${Math.abs(v)}% ${v > 0 ? 'a mais' : 'a menos'} que no mesmo período do mês anterior">${v > 0 ? '↑' : '↓'}${Math.min(Math.abs(v), 999)}%</span>` : '';
}
const linhaCat = (b, compara) => `<button class="row tap cat" data-balde="${esc(b.balde)}">${catIco(b.balde)}<div class="grow"><div class="cat-l"><p class="t">${esc(b.balde)}</p><p class="cat-v num">${brl0(b.real)}</p>${compara ? variacao(b) : ''}</div>
  <div class="cat-l">${b.meta == null ? '<span class="grow"></span>' : bar(b.meta ? b.real / b.meta : (b.real ? 1 : 0), { thin: true, fill: `c-${st(b.status)}` })}<p class="d ${b.status === 'estourou' ? 't-ex' : ''}">${b.meta == null ? 'sem meta' : `de ${brl0(b.meta)}`}</p></div>${abatido(b) ? `<p class="d">${brl0(b.real + abatido(b))} − ${brl0(abatido(b))} recebidos</p>` : ''}</div></button>`;

// ---------- início: só gráficos; cada cartão leva à tela com os detalhes ----------
const arco = (cx, cy, r, a0, a1) => { const p = (a) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`; return `M${p(a0)}A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`; };
function medidor(v, max) { // meia-volta; o risco marca a meta quando o gasto passa dela
  const p = max ? v / max : 0, tot = Math.max(p, 1), a = (x) => Math.PI * (1 + x / tot), cor = p > 1 ? 'ex' : p > .8 ? 'at' : 'ok';
  return `<svg class="med" viewBox="0 0 120 68" aria-hidden="true"><path d="${arco(60, 60, 50, a(0), a(tot))}" class="tr"/>${p > .005 ? `<path d="${arco(60, 60, 50, a(0), a(p))}" class="s-${cor}"/>` : ''}
    ${p > 1 ? `<path d="M${60 + 42 * Math.cos(a(1))},${60 + 42 * Math.sin(a(1))}L${60 + 58 * Math.cos(a(1))},${60 + 58 * Math.sin(a(1))}" class="mk"/>` : ''}<text x="60" y="58" text-anchor="middle">${pct(p)}</text></svg>`;
}
function rosca(L, centro) {
  const tot = L.reduce((s, x) => s + x.v, 0); if (!tot) return '';
  let a = -Math.PI / 2; const gap = L.length > 1 ? .035 : 0;
  return `<svg class="rosca" viewBox="0 0 140 140" aria-hidden="true">${L.map((x) => { const d = Math.min(x.v / tot, .9999) * 2 * Math.PI, p = arco(70, 70, 56, a + gap / 2, a + Math.max(d - gap / 2, gap / 2 + .01)); a += d; return `<path d="${p}" stroke="${x.c}"/>`; }).join('')}<text x="70" y="75" text-anchor="middle">${centro}</text></svg>`;
}
const corCat = (n) => (CAT[n] || [0, '#7b8698'])[1];
function telaInicio() {
  const r = D.resumo, g = D.gastos, c = D.cartao, t = mesLongo(g.mes).replace(' de ', ' '), h0 = new Date().getHours();
  let h = header(t[0].toUpperCase() + t.slice(1), h0 < 5 || h0 >= 18 ? 'Boa noite' : h0 < 12 ? 'Bom dia' : 'Boa tarde');
  const vai = (at, cls, titulo, corpo) => `<button class="card toca vai ${cls}" ${at}><span class="vt"><span>${titulo}</span><span class="chev" aria-hidden="true">›</span></span>${corpo}</button>`;
  h += vai('data-go="patrimonio"', 'hero', 'Saldo em conta', `<span class="big">${brl(r.saldoContas)}</span><span class="chips">${(D.contas || []).map((x) => `<span class="chip">${svg('banco')}${esc(x.banco)} <b class="num">${brl(x.saldo)}</b></span>`).join('')}</span>`);
  const avisos = D.alertas.filter((a) => a.tipo !== 'balde');
  if (avisos.length) h += `<button class="faixa av" data-ver="atual">${svg('alerta')}<span>${avisos.map((a) => txt(a.texto)).join('<br>')}</span></button>`;
  const p = AN.total(D), cats = g.baldes.filter((b) => b.real > 0).sort((x, y) => y.real - x.real), tot = cats.reduce((s, b) => s + b.real, 0);
  h += `<div class="duo2">${vai('data-ver="atual"', '', 'Gasto e meta', `${medidor(g.total, g.meta)}<span class="pe2 num"><b>${brl0(g.total)}</b> de ${brl0(g.meta)}</span>`)}
    ${vai('data-go="patrimonio"', '', 'Patrimônio', `${AN.mini(D)}<span class="pe2 num"><b class="${p < 0 ? 't-ex' : ''}">${p < 0 ? '−' : ''}${brl0(Math.abs(p))}</b></span>`)}</div>`;
  h += `<div class="cols2">${tot ? vai('data-ver="atual"', '', 'Gastos por categoria', `<span class="cat-g">${rosca(cats.map((b) => ({ v: b.real, c: corCat(b.balde) })), oculto ? '••' : k(tot))}
    <span class="cat-n">${cats.map((b) => `<span><i style="background:${corCat(b.balde)}"></i><span>${esc(b.balde)}</span><b class="num">${pct(b.real / tot)}</b></span>`).join('')}</span></span>`) : ''}
    ${D.fluxo?.length ? vai('data-go="fluxo"', '', 'Receitas e despesas', AN.barras(D)) : ''}</div>`;
  h += `<div class="cols2">${vai('data-go="cartao"', '', 'Próximas faturas', colunas(c))}${AN.proximas(D)}</div>`;
  return h;
}

function colunas(c) {
  const meses = [{ mes: c.aberta.mes, total: c.aberta.total, cur: true }, ...c.futuras], max = Math.max(...meses.map((m) => m.total), 1);
  return `<span class="cols">${meses.map((m) => `<span class="cl"><span class="num">${k(m.total)}</span><i class="${m.cur ? 'cur' : ''}" style="height:${Math.max(m.total / max * 80, 3)}px"></i><span>${esc(mesNome(m.mes).slice(0, 3))}</span></span>`).join('')}</span>`;
}

const corMeta = (m) => ['var(--blue)', 'var(--orange)', 'var(--green)'][m.ordem - 1] || 'var(--gray)';

function telaMetas() {
  let h = header('Metas', `Prazo: ${mesLongo(D.metas[0]?.prazo)} · ${D.metas[0]?.mesesRestantes} meses`);
  for (const m of D.metas) {
    const cor = corMeta(m), nota = m.nota ? `<p class="cap" style="margin-top:12px;font-size:13px">${txt(m.nota)}</p>` : '';
    h += `<section class="card goal"><div class="goal-head"><span class="ico" style="background:${cor}">${m.ordem}º</span><p class="lbl" style="color:var(--label)">${esc(m.nome)}</p></div>`;
    if (m.tipo === 'divida') {
      h += `<p class="big round">${brl0(m.saldo)}<small>${m.estimado ? 'estimado' : 'a quitar'}</small></p>${bar(m.progresso, { color: cor })}
        <p class="cap" style="margin-top:8px">${m.noPrazoSoParcela ? 'Só a parcela já quita no prazo.' : `Faltam <b style="color:${cor}">${brl0(m.extraMensal)}/mês</b> além da parcela para quitar até ${esc(mesNome(m.prazo))}.`}</p>`;
      h += abre(`meta-${m.id}`, '', { link: 'Detalhes' }, `<div class="kv"><span>Pago desde ${brl0(m.inicial)}</span><span>${pct(m.progresso)}</span>
        <span>Parcela em folha</span><span>${brl(m.parcela)}</span>
        <span>Para quitar até ${esc(mesNome(m.prazo))}</span><span>${brl(m.prestacaoNecessaria)}/mês</span>
        <span>Só com a parcela</span><span>${esc(mesNome(m.quitacaoSoParcela))}</span>
        <span>Juros</span><span>${String(m.taxa_am).replace('.', ',')}% a.m.</span>
        <span>Saldo de ${dia(m.data)}/${(m.data || '').slice(2, 4)}</span><span>${esc(m.fonte)}</span></div>${nota}`);
    } else {
      const ok = m.faltaNoPrazo <= 0;
      h += `<p class="big round">${brl0(m.saldo)}<small>de ${brl0(m.alvo)}</small></p>${bar(m.progresso, { color: cor })}
        <p class="cap" style="margin-top:8px">${ok ? 'Só rendendo já chega lá no prazo.' : `Aplicar <b style="color:${cor}">${brl0(m.aporteMensal)}/mês</b> para chegar lá até ${esc(mesNome(m.prazo))}.`}</p>`;
      h += abre(`meta-${m.id}`, '', { link: 'Detalhes e RDBs' }, `<div class="kv"><span>Líquido de IR hoje</span><span>${brl0(m.liquido)}</span>
        <span>Em ${esc(mesNome(m.prazo))}, só rendendo</span><span>${brl0(m.projecaoPrazo)}</span>
        <span>Falta no prazo</span><span>${ok ? '—' : brl0(m.faltaNoPrazo)}</span>
        <span>CDI usado</span><span>${String(m.cdi).replace('.', ',')}% a.a.</span></div>
        <h2 style="margin:20px 0 6px">RDBs (travados até o vencimento)</h2><div class="list" style="background:var(--fill2);margin:0">
        ${m.rdbs.map((r) => `<div class="row"><div class="grow"><p class="t">${esc(r.nome)} · ${String(r.pct).replace('.', ',')}% CDI</p><p class="d">vence ${esc(r.vence ? dia(r.vence) + '/' + r.vence.slice(2, 4) : '—')}</p></div><div class="val num">${brl(r.bruto)}</div></div>`).join('')}</div>${nota}`);
    }
    h += '</section>';
  }
  return h + abre('metas-calculo', 'list', { t: 'Como é calculado' }, '<p class="note">Dívida: prestação para zerar o saldo até o prazo com os juros do contrato. Juntar: os RDBs atuais rendendo até o prazo (IR conforme o prazo de cada um) e o que falta coberto por aportes mensais a 100% do CDI, líquido de IR.</p>');
}

const abatido = (b) => (b.itens || []).filter((i) => i.abate).reduce((s, i) => s + i.valor, 0); // recebido que desconta da categoria

// Lançamento: vira botão quando dá para trocar a categoria.
function linhaItem(i, sub = '') {
  const edita = i.id && acharItem(D, i.id);
  const corpo = `<div class="grow"><p class="t">${esc(i.desc)}</p><p class="d">${dia(i.data)}${sub ? ' · ' + esc(sub) : ''}</p></div><div class="val num${i.valor > 0 ? ' pos' : ''}">${brl(-i.valor)}</div>`;
  return edita ? `<button class="row tap" data-item="${esc(i.id)}">${corpo}<span class="chev">›</span></button>` : `<div class="row">${corpo}</div>`;
}

let gastoMes = 'atual'; // 'atual', 'prox' (mês que vem), 'fut' ou um mês fechado (AAAA-MM)
const gastosDe = () => mesesDe(D).find((g) => g.mes === gastoMes) || D.gastos;
// Um mês por linha, pela data em que o dinheiro sai da conta; a conta do mês abre com um toque.
function gastosFuturos(f) {
  const sinal = (v) => `${v < 0 ? '−' : '+'}${brl0(Math.abs(v))}`, cor = (v) => (v < 0 ? 't-ex' : 't-ok');
  const c = f.caixa, M = c.meses.filter((m) => m.mes >= somaMes(D.gastos.mes, 2)), neg = M.find((m) => m.fim < 0), fim = M.find((m) => m.fim < -f.reserva);
  const linha = (k, v, cl) => `<span>${esc(k)}</span><span${cl ? ` class="${cl}"` : ''}>${v}</span>`;
  let h = `<section class="card"><p class="lbl">Se nada mudar, o dinheiro da conta${neg ? ` ${neg === M[0] && neg.comeco < 0 ? 'já falta em' : 'acaba em'}` : ''}</p><p class="big round">${neg ? esc(mesSo(neg.mes)) : 'não acaba'}</p>
    <p class="cap">${esc(mesSo(M[0].mes))[0].toUpperCase() + esc(mesSo(M[0].mes)).slice(1)} começa com ${sinal(M[0].comeco)} na conta. A reserva de ${brl0(f.reserva)} fica à parte${!neg ? '' : fim ? ` e não cobre a falta a partir de ${esc(mesSo(fim.mes))}` : ' e cobre a falta'}.</p></section>`;
  // Saldo anterior + salário − gastos = o que sobra, que é o saldo inicial do mês seguinte. `partes` detalha o que sai fora do cartão.
  const gastos = (m) => [['Cartão: parcelas e compras já feitas', m.fatura - m.faturaEstimada], ['Cartão: compras previstas', m.faturaEstimada], ...(m.partes ? [['Gastos fixos', m.partes.fixos], ['Conta de energia', m.partes.energia], [(f.eventuais || []).filter((e) => e.mes === m.mes).map((e) => e.nome).join(', ') || 'Contas avulsas', m.partes.eventual], ['Pix e débito', m.partes.pix]] : [['Pix, débito e contas', m.conta]])];
  h += `<h2>Quanto sobra na conta em cada mês</h2><div class="list">${M.map((m, i) => abre(`fut-${i}`, '', { t: mesSo(m.mes) + (m.mes.slice(0, 4) === M[0].mes.slice(0, 4) ? '' : ` de ${m.mes.slice(0, 4)}`), v: sinal(m.fim), cor: `b ${cor(m.fim)}` },
    `<div class="kv in">${linha(m.mes === c.mesAtual ? 'Saldo hoje' : `Saldo no fim de ${mesSo(somaMes(m.mes, -1))}`, sinal(m.comeco))}${linha(`Salário${f.meses.some((x) => x.mes === m.mes && x.holerite) ? '' : ' (estimado)'}`, sinal(m.salario))}
    ${gastos(m).filter(([, v]) => v).map(([k, v]) => linha(k, sinal(-v))).join('')}<hr>${linha(m.fim < 0 ? 'Falta na conta' : 'Sobra na conta', sinal(m.fim), cor(m.fim))}</div>`)).join('')}</div>
    <p class="note" style="margin-bottom:12px">Cada gasto entra uma vez só. As parcelas do cartão estão incluídas, e academia e assinaturas pagas no cartão já estão na fatura.</p>`;
  h += abre('custo', 'list', { t: 'Custo de vida previsto', v: `${brl0(f.custo.total)}/mês` }, f.custo.itens.map((i) => `<div class="row"><div class="grow"><p class="t">${esc(i.nome)}</p></div><div class="val num">${brl0(i.valor)}</div></div>`).join(''));
  h += abre('fut-calculo', 'list', { t: 'Como é calculado' }, `<p class="note">O dinheiro conta na data em que sai da conta. Compra no cartão até o dia ${c.fechamento} entra na fatura do mês seguinte; depois disso, na outra. O que sobra num mês é o saldo inicial do seguinte, e a fatura seguinte sai dali e do próximo salário.</p>
    <p class="note">Custo de vida: contas fixas pelo valor atual, energia pela média das 6 últimas contas e o resto pela média de ${esc(mesNome(f.base[0]))} a ${esc(mesNome(f.base[f.base.length - 1]))}, sem os gastos atípicos${f.foraDaMedia?.length ? ` e sem ${esc(f.foraDaMedia.map(mesNome).join(', '))}, mês de viagem` : ''}. Pelo histórico, ${brl0(c.cartaoMes)} vão no cartão e ${brl0(f.custo.total - c.cartaoMes)} em Pix, débito e boleto.</p>${f.nota ? `<p class="note">${txt(f.nota)}</p>` : ''}`);
  return h;
}

// Mês que vem: a fatura inteira, com as parcelas, mais as contas de casa e o que ainda deve ser gasto, por categoria.
function gastosProximo(p) {
  const cx = D.futuros?.caixa?.meses.find((m) => m.mes === p.mes), G = {};
  const por = (n, x) => (G[n] ||= []).push(x);
  for (const i of p.itens) { const a = acharItem(D, i.id), d = a && destino(D, AJ, a).balde; por(d === ENTRADAS ? 'A receber de volta' : d || i.cat, { nome: i.desc, sub: i.parcela ? `parcela ${i.parcela}` : `cartão · ${dia(i.data)}`, valor: -i.valor }); }
  for (const x of p.contas) por(x.balde, { nome: x.nome, sub: x.paga ? 'já paga' : x.vence ? `vence ${dia(x.vence)}` : 'conta fixa', valor: x.valor });
  const L = Object.entries(G).map(([n, I]) => ({ n, I: I.sort((a, b) => b.valor - a.valor), v: I.reduce((s, x) => s + x.valor, 0) })).sort((a, b) => b.v - a.v);
  const certo = L.reduce((s, x) => s + x.v, 0), fixas = p.contas.reduce((s, x) => s + x.valor, 0), prev = cx ? Math.max(cx.faturaEstimada + cx.partes.pix, 0) : 0, total = certo + prev, max = Math.max(...L.map((x) => x.v), prev, 1);
  const P = [['Parcelas do cartão', p.parcelado, 'var(--blue)'], ['Compras no cartão', p.fatura - p.parcelado, 'var(--teal)'], ['Contas de casa', fixas, 'var(--orange)'], ['Ainda previsto', prev, 'var(--label3)']].filter((x) => x[1] > 0);
  const cat = (n, v, sub, corpo, cor) => `<details class="mais" data-abre="prox-${esc(n)}"${abertos.has(`prox-${n}`) ? ' open' : ''}><summary class="row tap cat">${cor ? `<span class="ico" style="background:${cor}">${svg('repetir')}</span>` : catIco(n)}<div class="grow"><div class="cat-l"><p class="t">${esc(n)}</p><p class="cat-v num">${brl0(v)}</p></div>${bar(v / max, { thin: true, color: cor || corCat(n) })}<p class="d">${sub}</p></div><span class="chev" aria-hidden="true">›</span></summary>${corpo}</details>`;
  return `<section class="card"><p class="lbl">Deve sair em ${esc(mesSo(p.mes))}</p><p class="big">${brl0(total)}</p>
    <div class="pilha">${P.map(([, v, c]) => `<i style="flex:${v};background:${c}"></i>`).join('')}</div>
    <div class="kv">${P.map(([n, v, c]) => `<span><i class="qd" style="background:${c}"></i>${n}</span><span>${brl0(v)}</span>`).join('')}${cx ? `<hr><span>Salário${D.previsao?.mes === p.mes ? '' : ' (estimado)'}</span><span class="t-ok">${brl0(cx.salario)}</span><span>${cx.salario < total ? 'Falta' : 'Sobra'}</span><span class="${cx.salario < total ? 't-ex' : 't-ok'}">${brl0(Math.abs(cx.salario - total))}</span>` : ''}</div></section>
    <div class="list">${L.map((x) => cat(x.n, x.v, `${x.I.length} ${x.I.length === 1 ? 'item' : 'itens'}`, x.I.map((i) => `<div class="row"><div class="grow"><p class="t">${esc(i.nome)}</p><p class="d">${esc(i.sub)}</p></div><div class="val num">${brl(i.valor)}</div></div>`).join(''))).join('')}
    ${prev ? cat('Ainda previsto', prev, 'pela média dos últimos meses', `<div class="kv in"><span>Pix e débito</span><span>${brl0(cx.partes.pix)}</span><span>Compras até o cartão fechar</span><span>${brl0(cx.faturaEstimada)}</span></div>`, 'var(--gray)') : ''}</div>
    <p class="note">Conta o que sai da conta em ${esc(mesSo(p.mes))}: a fatura traz compras feitas em ${esc(mesSo(D.gastos.mes))}, que também aparecem naquele mês pela data da compra.</p>`;
}

function telaGastos() {
  const temFut = D.futuros && D.futuros.caixa, fut = gastoMes === 'fut' && temFut, prox = gastoMes === 'prox' && D.proximo;
  const g = gastosDe();
  let h = header('Gastos', syncTxt());
  const aba = (id, nome, on) => `<button data-mes="${id}" aria-pressed="${on}">${esc(nome)}</button>`;
  h += `<div class="seg" role="group">${mesesDe(D).map((x) => aba(x === D.gastos ? 'atual' : x.mes, mesNome(x.mes), !fut && !prox && x === g)).join('')}${D.proximo ? aba('prox', mesNome(D.proximo.mes), !!prox) : ''}${temFut ? aba('fut', 'Futuros', !!fut) : ''}</div>`;
  if (prox) return h + gastosProximo(D.proximo);
  if (fut) return h + gastosFuturos(D.futuros);
  const s = g.total > g.meta ? 'ex' : g.total > g.meta * .8 ? 'at' : 'ok';
  h += `<section class="card"><p class="lbl">Total variável</p><p class="big round">${brl0(g.total)}<small>de ${brl0(g.meta)}</small></p>${bar(g.total / g.meta, { fill: `c-${s}` })}
    <p class="cap" style="margin-top:8px">${g.total > g.meta ? `Passou ${brl0(g.total - g.meta)} da meta` : `Livre: ${brl0(g.meta - g.total)}`}${g.projecao ? ` · projeção ${brl0(g.projecao)}` : ''}</p></section>`;
  h += `<div class="list">${[...g.baldes].sort((x, y) => y.real - x.real).map((b) => linhaCat(b, g === D.gastos)).join('')}</div>`;
  const recebido = (g.entradas || []).filter((i) => i.valor > 0), aReceber = (g.entradas || []).filter((i) => i.valor <= 0); // compra que outros vão reembolsar
  if (recebido.length) h += `<h2>Dinheiro recebido</h2><div class="list">${recebido.map((i) => linhaItem(i)).join('')}</div><p class="note">Não entra na conta dos gastos. Toque para abater de uma categoria.</p>`;
  if (aReceber.length) h += `<h2>Compras a receber de volta</h2><div class="list">${aReceber.map((i) => linhaItem(i)).join('')}</div><p class="note">Não entram na conta dos gastos. Toque para mover para uma categoria.</p>`;
  if (g.parcelamentosNovos?.length) h += `<h2>Parcelamentos novos no mês</h2><div class="list">${g.parcelamentosNovos.map((p) => `<div class="row"><div class="grow"><p class="t">${esc(p.desc)}</p><p class="d">${dia(p.data)} · ${p.n}×</p></div><div class="val num">${brl(p.parcela)}</div></div>`).join('')}</div>`;
  if (g.naoIdentificados?.length) h += `<h2>Sem categoria</h2><div class="list">${g.naoIdentificados.map((p) => linhaItem(p)).join('')}</div><p class="note">Toque para escolher a categoria.</p>`;
  if (g !== D.gastos) return h; // os fixos mostram a situação do mês atual
  // Conta que vence no mês que vem não é gasto deste mês: aparece na aba do mês seguinte.
  const rec = D.recorrentes.itens, vemDepois = (x) => x.vence && x.vence.slice(0, 7) > g.mes, doMes = rec.filter((x) => x.esteMes || !vemDepois(x));
  const fixo = (x, status, cor, quando) => `<div class="row"><div class="grow"><p class="t">${esc(x.nome)}</p><p class="d">${esc(x.tipo)} · ${quando}</p></div>
    <div class="val"><p class="num">${brl(x.valor)}</p><p class="d" style="color:${cor}">${status}</p></div></div>`;
  const soma = (L) => brl0(L.reduce((s, x) => s + x.valor, 0));
  h += abre('fixos', 'list', { t: `Gastos fixos de ${mesSo(g.mes)}`, v: soma(doMes) }, doMes.map((x) => fixo(x, x.esteMes ? 'cobrado' : 'a cobrar', x.esteMes ? 'var(--green)' : 'var(--label2)',
    `${x.ultimo ? `último ${dia(x.ultimo.data)}` : 'sem cobrança recente'}${x.vence && !x.esteMes ? ` · vence ${dia(x.vence)}` : ''}`)).join(''));
  return h;
}

function telaCartao() {
  const c = D.cartao, a = c.aberta;
  let h = header('Cartão', `Nubank · ${syncTxt()}`);
  h += `<section class="card"><p class="lbl">Fatura de ${esc(mesLongo(a.mes))} (aberta)</p><p class="big round">${brl(a.total)}</p>
    <p class="cap">${brl0(a.parcelado)} em parcelas · ${brl0(a.total - a.parcelado)} à vista</p>
    ${c.limite ? `${bar(c.usado / c.limite)}<p class="cap" style="margin-top:8px">Limite usado ${brl0(c.usado)} de ${brl0(c.limite)} · livre ${brl0(c.disponivel)}</p>` : ''}</section>`;
  if (c.aPagar) h += `<div class="list"><div class="row"><div class="grow"><p class="t">Fatura fechada</p><p class="d">vence ${dia(c.aPagar.vence)}</p></div><div class="val num">${brl(c.aPagar.total - c.aPagar.pago)}</div></div></div>`;
  h += `<h2>Já comprometido · ${brl0(a.total + c.totalParceladoFuturo)}</h2><section class="card"><p class="lbl">Parcelas nas próximas faturas</p>
    <p class="big round" style="font-size:30px">${brl(c.totalParceladoFuturo)}</p><p class="cap">depois da fatura aberta</p>
    ${colunas(c)}</section>`;
  if (c.planos.length) h += abre('planos', 'list', { t: `Compras parceladas (${c.planos.length})`, v: brl0(c.planos.reduce((s, p) => s + p.restante, 0)) }, c.planos.map((p) => `<div class="row"><div class="grow"><p class="t">${esc(p.desc)}</p><p class="d">${brl(p.parcela)} × ${p.restantes} restantes · até ${esc(mesNome(p.ate))}</p></div><div class="val num">${brl(p.restante)}</div></div>`).join(''));
  h += abre('lancamentos', 'list', { t: `Lançamentos (${a.itens.length})`, v: brl0(a.total) }, a.itens.map((i) => linhaItem(i, i.balde ? i.balde.replace('Fora: ', '') : '')).join(''));
  return h;
}

function telaSetup() {
  return `<div class="setup"><header class="lt"><div><p class="eyebrow">Primeiro acesso</p><h1>Minhas Finanças</h1></div></header>
  <section class="card"><p>Os seus dados ficam num repositório <b>privado</b> do GitHub. Para este iPhone poder lê-los, cole um token que só acesse esse repositório. Ele fica guardado só neste aparelho.</p>
  <ol class="steps"><li>No GitHub: <b>Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token</b>.</li>
  <li>Repository access: <b>Only select repositories → minhas-financas-dados</b>.</li>
  <li>Permissions → Repository → <b>Contents: Read and write</b> (a escrita serve para salvar as categorias que você trocar). Nada mais.</li>
  <li>Gere, copie e cole aqui.</li></ol>
  <form id="f-token"><input id="token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" required>
  <button class="btn" type="submit">Salvar e carregar</button></form>${erro ? `<p class="err">${esc(erro)}</p>` : ''}</section></div>`;
}

function render() {
  const token = store.get(K_TOKEN);
  if (!token) { tabs.hidden = true; view.innerHTML = telaSetup(); return; }
  if (!D) { tabs.hidden = true; view.innerHTML = header('Minhas Finanças', carregando ? 'Carregando…' : '') + (carregando ? '<p class="empty">Buscando seus dados…</p>' : '<p class="empty">Sem dados ainda.</p>'); return; }
  tabs.hidden = false;
  view.innerHTML = { inicio: telaInicio, metas: telaMetas, gastos: telaGastos, patrimonio: () => header('Patrimônio', syncTxt()) + AN.patrimonio(D), fluxo: () => header('Entra e sai', 'Receitas e despesas', true) + AN.fluxo(D), agenda: telaAgenda, cartao: telaCartao }[tab]();
  tabs.innerHTML = `<p class="marca"><img src="icons/icon-192.png" alt="">Minhas Finanças</p>` + TABS.map(([id, nome, ic]) => `<button data-tab="${id}" ${id === tab || (id === 'inicio' && SUB.includes(tab)) ? 'aria-current="page"' : ''}>${svg(ic)}<span>${nome}</span></button>`).join('');
}

function abrirSheet(titulo, corpo) {
  sheet.innerHTML = `<div class="hd"><h3>${esc(titulo)}</h3><button data-act="close">OK</button></div><div class="bd">${corpo}</div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

let baldeAberto = null, editando = null;
function detalheBalde(nome) {
  const g = gastosDe(), b = g.baldes.find((x) => x.balde === nome);
  if (!b) return sheet.close();
  baldeAberto = nome;
  const itens = b.itens || [], a = abatido(b);
  const topo = `<p class="big round" style="font-size:32px">${brl(b.real)}${b.meta == null ? '' : `<small>de ${brl0(b.meta)}</small>`}</p>${b.meta == null ? '<p class="cap">sem meta definida</p>' : bar(b.meta ? b.real / b.meta : 1, { fill: `c-${st(b.status)}` })}
    ${a ? `<div class="kv"><span>Total pago</span><span>${brl(b.real + a)}</span><span>Recebido de volta</span><span style="color:var(--green)">−${brl(a)}</span></div>` : ''}`;
  abrirSheet(nome, `<section class="card"><p class="lbl">${esc(mesLongo(g.mes))}</p>${topo}</section>
    ${itens.length ? `<div class="list">${itens.map((i) => linhaItem(i)).join('')}</div><p class="note">Toque num lançamento para trocar a categoria.</p>` : '<p class="empty">Nenhum lançamento.</p>'}`);
}

function editarItem(id) {
  const i = acharItem(D, id);
  if (!i) return;
  const d = destino(D, AJ, i);
  editando = { id, todos: d.por === 'regra', salvando: false, erro: '' };
  telaEditar();
}
function telaEditar() {
  if (editando.sugerir) return telaSugerir();
  const i = acharItem(D, editando.id), d = destino(D, AJ, i), off = editando.salvando ? 'disabled' : '';
  const op = (b) => `<button class="row tap" data-para="${esc(b)}" ${off} aria-pressed="${b === d.balde}"><div class="grow"><p class="t">${b === ENTRADAS ? 'Não abater de nada' : esc(b)}</p></div>${b === d.balde ? '<span class="chk" aria-hidden="true">✓</span>' : ''}</button>`;
  const todas = destinos(D);
  abrirSheet('Categoria', `<section class="card"><p class="lbl">${esc(i.desc)}</p><p class="big round" style="font-size:32px">${brl(-i.valor)}</p><p class="cap">${dia(i.data)} · ${esc(d.balde)}</p></section>
    ${editando.erro ? `<p class="err" role="alert">${editando.erro === 'SEM_ESCRITA' ? 'Não salvou: o token deste iPhone só permite leitura. No GitHub, edite o token e mude <b>Contents</b> para <b>Read and write</b>. Depois, tente de novo.' : esc(editando.erro)}</p>` : ''}
    <div class="list"><label class="row"><div class="grow"><p class="t">Usar sempre neste lugar</p><p class="d">Vale para todos os lançamentos com esta descrição</p></div><input type="checkbox" class="sw" id="todos" ${editando.todos ? 'checked' : ''} ${off}></label></div>
    <h2>${editando.salvando ? 'Salvando…' : i.abate ? 'Abater de' : 'Mover para'}</h2><div class="list">${(i.abate ? [...todas, ENTRADAS] : todas).map(op).join('')}</div>
    ${d.por !== 'auto' ? `<button class="btn sec" data-act="auto" ${off}>Voltar ao automático (${esc(i.auto)})</button>` : ''}`);
}
// Depois de mover só um lançamento, oferece a regra para os próximos do mesmo lugar.
function telaSugerir() {
  const i = acharItem(D, editando.id), off = editando.salvando ? 'disabled' : '';
  abrirSheet('Categoria salva', `<section class="card"><p class="lbl">${esc(i.desc)}</p><p class="big round" style="font-size:28px">${esc(editando.sugerir)}</p>
    <p class="cap">Usar esta categoria em todos os lançamentos deste lugar, inclusive os próximos?</p></section>
    ${editando.erro ? `<p class="err" role="alert">${esc(editando.erro)}</p>` : ''}
    <button class="btn" data-act="sempre" ${off}>${editando.salvando ? 'Salvando…' : 'Usar sempre'}</button><button class="btn sec" data-act="so-este" ${off}>Só neste</button>`);
}
function fecharEdicao() {
  editando = null;
  if (baldeAberto) detalheBalde(baldeAberto); else sheet.close();
}
async function mover(balde) {
  if (!editando || editando.salvando) return;
  const e = editando, i = acharItem(D, e.id);
  e.salvando = true; e.erro = ''; telaEditar();
  try { await gravarAjuste(i, balde, e.todos); }
  catch (x) { e.erro = x.name === 'TypeError' ? 'Não salvou: sem conexão.' : x.message; }
  e.salvando = false;
  render();
  if (editando !== e || !sheet.open) return;
  if (e.erro) return telaEditar();
  if (balde && !e.todos && !i.abate) { e.sugerir = balde; e.todos = true; return telaEditar(); }
  fecharEdicao();
}

function config() {
  abrirSheet('Configurações', `<div class="list"><div class="row"><div class="grow"><p class="t">Dados bancários</p><p class="d">${D ? esc(new Date(D.ultimaSync).toLocaleString('pt-BR')) : '—'}</p></div></div>
    <div class="row"><div class="grow"><p class="t">Gerado pela rotina</p><p class="d">${D ? esc(new Date(D.geradoEm).toLocaleString('pt-BR')) : '—'}</p></div></div></div>
    <p class="note" style="margin:0 4px 14px">A rotina na nuvem atualiza os bancos a cada 4 dias (limite do Open Finance) e reconstrói os dados. Para trocar a categoria de um gasto, toque nele. Metas e prazos: peça ao Claude no projeto Financeiro.</p>
    <p class="note" style="margin:0 4px 14px">A FHE é informada à mão porque a Poupex não está no Open Finance. ${txt(D?.fixosFora || '')}</p>
    <button class="btn dan" data-act="logout">Remover o token deste iPhone</button>`);
}

// ---------- eventos ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab],[data-act],[data-go],[data-mes],[data-ver],[data-balde],[data-item],[data-para],[data-cal],[data-dia]');
  if (!t) return;
  if (t.dataset.tab || t.dataset.go) { aviso = ''; tab = t.dataset.tab || t.dataset.go; store.set(K_TAB, tab); render(); window.scrollTo(0, 0); return; }
  if (t.dataset.ver) { aviso = ''; gastoMes = t.dataset.ver; tab = 'gastos'; store.set(K_TAB, tab); render(); window.scrollTo(0, 0); return; }
  if (t.dataset.cal) { calMes = t.dataset.cal; calDia = null; render(); return; }
  if (t.dataset.dia != null) { calDia = t.dataset.dia === calDia ? null : t.dataset.dia || null; render(); return; }
  if (t.dataset.mes) { gastoMes = t.dataset.mes; render(); return; }
  if (t.dataset.item) { if (!sheet.open) baldeAberto = null; return editarItem(t.dataset.item); }
  if (t.dataset.para) return mover(t.dataset.para);
  if (t.dataset.balde) { if (tab === 'inicio') gastoMes = 'atual'; return detalheBalde(t.dataset.balde); }
  const a = t.dataset.act;
  if (a === 'reload') { aviso = 'Dados relidos. Este botão não consulta os bancos: quem faz isso é a rotina, a cada 4 dias.'; carregar(); }
  else if (a === 'olho') { oculto = !oculto; store.set(K_OCULTO, oculto ? '1' : '0'); render(); }
  else if (a === 'config') config();
  else if (a === 'auto') mover(null);
  else if (a === 'sempre') mover(editando?.sugerir);
  else if (a === 'so-este') fecharEdicao();
  else if (a === 'close') sheet.close();
  else if (a === 'logout') { store.del(K_TOKEN); store.del(K_CACHE); store.del(K_AJ); D = null; AJ = { tx: {}, regras: {} }; sheet.close(); render(); }
});
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener('change', (e) => { if (e.target.id === 'todos' && editando) editando.todos = e.target.checked; });
sheet.addEventListener('close', () => { baldeAberto = null; editando = null; });
document.addEventListener('toggle', (e) => { const id = e.target.dataset?.abre; if (id) abertos[e.target.open ? 'add' : 'delete'](id); }, true);
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'f-token') return;
  e.preventDefault();
  const v = $('#token').value.trim();
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(v)) { erro = 'Isso não parece um token do GitHub (começa com github_pat_).'; render(); return; }
  store.set(K_TOKEN, v); erro = ''; carregar();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && D && Date.now() - new Date(D.geradoEm) > 3 * 36e5) carregar(); });

// ---------- início ----------
try { const c = store.get(K_CACHE); if (c) D = JSON.parse(c); const j = store.get(K_AJ); if (j) AJ = JSON.parse(j); if (D) aplicar(D, AJ); } catch {}
render(); carregar();
// Versão nova do app: assim que o service worker troca, recarrega sozinho (se houver uma folha aberta, espera fechar).
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, tinha = !!sw.controller;
  let trocou = false;
  const recarregar = () => { if (trocou && !sheet.open && store.get(K_TOKEN)) { trocou = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { trocou = tinha; recarregar(); });
  sheet.addEventListener('close', recarregar);
  sw.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); })).catch(() => {});
}
