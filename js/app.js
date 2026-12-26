// Minhas Finanças — lê o dados.json do repositório privado (via API do GitHub, com o token guardado neste
// aparelho) e mostra metas, gastos, cartão e fixos. Nenhum dado fica neste repositório público.
// A única coisa que o app grava é o ajustes.json (categorias escolhidas pelo Pedro).
import { aplicar, escolher, destino, destinos, acharItem, mesesDe, ENTRADAS } from './ajustes.js';
const REPO = 'DropeNunes/minhas-financas-dados';
const API = `https://api.github.com/repos/${REPO}/contents/dados.json`;
const API_AJ = `https://api.github.com/repos/${REPO}/contents/ajustes.json`;
const K_AJ = 'mf.ajustes', K_TOKEN = 'mf.token', K_CACHE = 'mf.dados', K_TAB = 'mf.tab';
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet');

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

// ---------- formatação (todo texto vindo dos dados passa por esc) ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v, dec = 2) => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: dec, maximumFractionDigits: dec });
const brl0 = (v) => brl(v, 0);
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
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

const TABS = [['inicio', 'Início', 'home'], ['metas', 'Metas', 'goal'], ['gastos', 'Gastos', 'chart'], ['cartao', 'Cartão', 'card']];
let D = null, AJ = { tx: {}, regras: {} }, tab = store.get(K_TAB) || 'inicio', erro = '', aviso = '', carregando = false;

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
function header(titulo, eyebrow) {
  return `<header class="lt"><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(titulo)}</h1></div>
    <div style="display:flex;gap:8px"><button class="tb${carregando ? ' spin' : ''}" data-act="reload" aria-label="Atualizar">${svg('refresh')}</button>
    <button class="tb" data-act="config" aria-label="Configurações">${svg('gear')}</button></div></header>
    ${erro ? `<p class="err">${esc(erro)}</p>` : aviso ? `<p class="note" style="margin:-6px 4px 14px" role="status">${esc(aviso)}</p>` : ''}`;
}
const syncTxt = () => D ? `Bancos atualizados ${quando(D.ultimaSync)}` : '';
const mesSo = (ym) => mesLongo(ym).split(' ')[0];

// Bloco que abre com um toque. O que está aberto fica em `abertos`, para não fechar quando a tela é refeita.
const abertos = new Set(['fut-0']);
const abre = (id, cls, topo, corpo) => `<details class="mais ${cls}" data-abre="${esc(id)}"${abertos.has(id) ? ' open' : ''}><summary class="${topo.link ? 'link' : 'row tap'}">${topo.link ? esc(topo.link)
  : `<div class="grow"><p class="t">${esc(topo.t)}</p></div>${topo.v ? `<div class="val num ${topo.cor || ''}">${topo.v}</div>` : ''}<span class="chev" aria-hidden="true">›</span>`}</summary>${corpo}</details>`;

function telaInicio() {
  const r = D.resumo, g = D.gastos, fracMes = g.dia / g.diasMes, est = g.baldes.filter((b) => b.status === 'estourou').length;
  const s = g.projecao > g.meta ? 'ex' : g.total > g.meta * fracMes * 1.1 ? 'at' : 'ok';
  let h = header('Início', syncTxt());
  h += `<button class="card toca" data-ver="atual"><p class="lbl">Gastos de ${esc(mesSo(g.mes))}</p>
    <p class="big round">${brl0(g.total)}<small>de ${brl0(g.meta)}</small></p>${bar(g.total / g.meta, { fill: `c-${s}`, mark: fracMes })}
    <p class="cap" style="margin-top:8px">${est ? `${est} ${est > 1 ? 'categorias passaram' : 'categoria passou'} da meta` : 'Nenhuma categoria passou da meta'}</p></button>`;
  const fechada = r.faturaAPagar;
  h += `<div class="grid2"><div class="tile"><p class="k">Na conta</p><p class="v round">${brl0(r.saldoContas)}</p></div>
    <button class="tile toca" data-go="cartao"><p class="k">Fatura de ${esc(mesSo(D.cartao.aberta.mes))}</p><p class="v round">${brl0(r.faturaAberta)}</p>${fechada ? `<p class="s">Fechada: ${brl0(fechada.total - fechada.pago)} vence ${dia(fechada.vence)}</p>` : ''}</button></div>`;
  h += cartaoPrevisao();
  h += `<div class="list">${D.metas.map((m) => `<button class="row tap" data-go="metas"><div class="grow"><p class="t">${esc(m.nome)}</p>${bar(m.progresso, { thin: true, color: corMeta(m) })}</div>
    <div class="val round" style="font-weight:600">${pct(m.progresso)}</div></button>`).join('')}</div>`;
  // Categoria estourada já está no cartão de gastos; aqui ficam só os outros avisos.
  const avisos = D.alertas.filter((a) => a.tipo !== 'balde');
  if (avisos.length) {
    h += '<h2>Atenção</h2><div class="list">' + avisos.map((a) => {
      const c = a.nivel === 'vermelho' ? 'var(--red)' : a.nivel === 'laranja' ? 'var(--orange)' : 'var(--gray)';
      return `<div class="alert"><span class="dot" style="background:${c};margin-top:5px"></span><span>${esc(a.texto)}</span></div>`;
    }).join('') + '</div>';
  }
  return h;
}

// Só aparece quando o holerite do próximo salário já foi lançado no repo de dados. Mesma conta da visão Futuros.
function cartaoPrevisao() {
  const m = D.previsao && D.futuros?.caixa?.meses[0];
  if (!m) return '';
  const falta = m.resultado < 0;
  return `<button class="card toca" data-ver="fut"><p class="lbl">Previsão de ${esc(mesSo(m.mes))}</p>
    <div class="kv"><span>Entra</span><span>${brl0(m.salario)}</span><span>Sai</span><span>${brl0(m.fatura + m.conta)}</span>
    <span>${falta ? 'Falta' : 'Sobra'}</span><span class="${falta ? 't-ex' : 't-ok'}">${brl0(Math.abs(m.resultado))}</span></div>
    <p class="cap" style="margin-top:10px">${m.fim < 0 ? 'O saldo da conta não cobre.' : `${falta ? 'O saldo cobre, e a' : 'A'} conta fecha o mês com ${brl0(m.fim)}.`} A fatura seguinte é de ${brl0(m.proximaFatura)}.</p></button>`;
}

const corMeta = (m) => ['var(--blue)', 'var(--orange)', 'var(--green)'][m.ordem - 1] || 'var(--gray)';

// Quanto as metas pedem juntas, comparado com o que sobra do salário antes das parcelas do cartão.
function somaMetas() {
  const s = D.metasSoma;
  if (!s) return '';
  const f = D.futuros, sal = f?.meses.find((m) => !m.holerite)?.salario, sobra = sal && sal - f.custo.total, r = s.rdb;
  return `<section class="card"><p class="lbl">As ${s.itens.length} metas juntas pedem</p><p class="big round">${brl0(s.total)}<small>por mês</small></p>
    <p class="cap">Além das parcelas em folha.${sobra ? (sobra < 0 ? ` O salário não cobre nem o custo de vida: faltam ${brl0(-sobra)} por mês.` : ` Depois do custo de vida, sobram ${brl0(sobra)} do salário, antes das parcelas do cartão.`) : ''}</p>
    ${abre('metas-soma', '', { link: 'Detalhes' }, `<div class="kv">${s.itens.map((i) => `<span>${esc(i.nome)}</span><span>${brl0(i.valor)}</span>`).join('')}<hr><span>Soma</span><span>${brl0(s.total)}</span></div>
    ${r ? `<p class="cap" style="margin-top:12px;font-size:13px">O RDB que vence em ${dia(r.vence)}/${r.vence.slice(2, 4)} (cerca de ${brl0(r.valor)}) está contado só nos R$ 100 mil. Se ele for para a FHE, a FHE ${r.extraDivida ? `passa a pedir ${brl0(r.extraDivida)}` : 'fecha no prazo só com a parcela'}, os R$ 100 mil passam a pedir ${brl0(r.aporte)}, e a soma fica em ${brl0(r.totalSeUsar)} por mês.</p>` : ''}`)}</section>`;
}

function telaMetas() {
  let h = header('Metas', `Prazo: ${mesLongo(D.metas[0]?.prazo)} · ${D.metas[0]?.mesesRestantes} meses`);
  h += somaMetas();
  for (const m of D.metas) {
    const cor = corMeta(m), nota = m.nota ? `<p class="cap" style="margin-top:12px;font-size:13px">${esc(m.nota)}</p>` : '';
    h += `<section class="card goal"><div class="goal-head"><span class="badge" style="background:${cor}">${m.ordem}º</span><p class="lbl" style="color:var(--label)">${esc(m.nome)}</p></div>`;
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

let gastoMes = 'atual'; // 'atual', 'fut' ou um mês fechado (AAAA-MM)
const gastosDe = () => mesesDe(D).find((g) => g.mes === gastoMes) || D.gastos;
// Um mês por linha, pela data em que o dinheiro sai da conta; a conta do mês abre com um toque.
function gastosFuturos(f) {
  const sinal = (v) => `${v < 0 ? '−' : '+'}${brl0(Math.abs(v))}`, cor = (v) => (v < 0 ? 't-ex' : 't-ok');
  const c = f.caixa, M = c.meses, neg = M.find((m) => m.fim < 0), fim = M.find((m) => m.fim < -f.reserva), antes = c.faturasAnteriores + c.restoConta;
  const linha = (k, v, cl) => `<span>${esc(k)}</span><span${cl ? ` class="${cl}"` : ''}>${v}</span>`;
  let h = `<section class="card"><p class="lbl">Se nada mudar, o dinheiro da conta${neg ? ' acaba em' : ''}</p><p class="big round">${neg ? esc(mesSo(neg.mes)) : 'não acaba'}</p>
    <p class="cap">Hoje há ${brl0(c.saldo)}${antes ? `, e ainda saem ${brl0(antes)} até o fim de ${esc(mesSo(c.mesAtual))}` : ''}. A reserva de ${brl0(f.reserva)} fica à parte${!neg ? '' : fim ? ` e não cobre a falta a partir de ${esc(mesSo(fim.mes))}` : ' e cobre a falta'}.</p></section>`;
  // Saldo anterior + salário − gastos = o que sobra, que é o saldo inicial do mês seguinte. `partes` detalha o que sai fora do cartão.
  const gastos = (m) => [['Fatura do cartão', m.fatura], ...(m.partes ? [['Gastos fixos', m.partes.fixos], ['Conta de energia', m.partes.energia], [(f.eventuais || []).filter((e) => e.mes === m.mes).map((e) => e.nome).join(', ') || 'Contas avulsas', m.partes.eventual], ['Pix e débito', m.partes.pix]] : [['Pix, débito e contas', m.conta]])];
  h += `<h2>Quanto sobra na conta em cada mês</h2><div class="list">${M.map((m, i) => abre(`fut-${i}`, '', { t: mesSo(m.mes) + (m.mes.slice(0, 4) === M[0].mes.slice(0, 4) ? '' : ` de ${m.mes.slice(0, 4)}`), v: sinal(m.fim), cor: `b ${cor(m.fim)}` },
    `<div class="kv in">${linha(m.mes === c.mesAtual ? 'Saldo hoje' : `Saldo no fim de ${mesSo(somaMes(m.mes, -1))}`, sinal(m.comeco))}${linha(`Salário${f.meses.some((x) => x.mes === m.mes && x.holerite) ? '' : ' (estimado)'}`, sinal(m.salario))}
    ${gastos(m).filter(([, v]) => v).map(([k, v]) => linha(k, sinal(-v))).join('')}<hr>${linha(m.fim < 0 ? 'Falta na conta' : 'Sobra na conta', sinal(m.fim), cor(m.fim))}</div>`)).join('')}</div>
    <p class="note" style="margin-bottom:12px">Cada gasto entra uma vez só. Academia e assinaturas pagas no cartão já estão na fatura.</p>`;
  h += abre('custo', 'list', { t: 'Custo de vida previsto', v: `${brl0(f.custo.total)}/mês` }, f.custo.itens.map((i) => `<div class="row"><div class="grow"><p class="t">${esc(i.nome)}</p></div><div class="val num">${brl0(i.valor)}</div></div>`).join(''));
  h += abre('fut-calculo', 'list', { t: 'Como é calculado' }, `<p class="note">O dinheiro conta na data em que sai da conta. Compra no cartão até o dia ${c.fechamento} entra na fatura do mês seguinte; depois disso, na outra. O que sobra num mês é o saldo inicial do seguinte, e a fatura seguinte sai dali e do próximo salário.</p>
    <p class="note">Custo de vida: contas fixas pelo valor atual, energia pela média das 6 últimas contas e o resto pela média de ${esc(mesNome(f.base[0]))} a ${esc(mesNome(f.base[f.base.length - 1]))}, sem os gastos atípicos${f.foraDaMedia?.length ? ` e sem ${esc(f.foraDaMedia.map(mesNome).join(', '))}, mês de viagem` : ''}. Pelo histórico, ${brl0(c.cartaoMes)} vão no cartão e ${brl0(f.custo.total - c.cartaoMes)} em Pix, débito e boleto.</p>${f.nota ? `<p class="note">${esc(f.nota)}</p>` : ''}`);
  return h;
}

function telaGastos() {
  const temFut = D.futuros && D.futuros.caixa, fut = gastoMes === 'fut' && temFut;
  const g = gastosDe();
  let h = header('Gastos', syncTxt());
  const aba = (id, nome, on) => `<button data-mes="${id}" aria-pressed="${on}">${esc(nome)}</button>`;
  h += `<div class="seg" role="group">${mesesDe(D).map((x) => aba(x === D.gastos ? 'atual' : x.mes, mesNome(x.mes), !fut && x === g)).join('')}${temFut ? aba('fut', 'Futuros', !!fut) : ''}</div>`;
  if (fut) return h + gastosFuturos(D.futuros);
  const s = g.total > g.meta ? 'ex' : g.total > g.meta * .8 ? 'at' : 'ok';
  h += `<section class="card"><p class="lbl">Total variável</p><p class="big round">${brl0(g.total)}<small>de ${brl0(g.meta)}</small></p>${bar(g.total / g.meta, { fill: `c-${s}` })}
    <p class="cap" style="margin-top:8px">${g.total > g.meta ? `Passou ${brl0(g.total - g.meta)} da meta` : `Livre: ${brl0(g.meta - g.total)}`}${g.projecao ? ` · projeção ${brl0(g.projecao)}` : ''}</p></section>`;
  const est = g.baldes.filter((b) => b.status === 'estourou'), sem = g.baldes.filter((b) => b.meta == null), resto = g.baldes.filter((b) => b.status !== 'estourou' && b.meta != null);
  const linha = (b) => { const a = abatido(b); return `<button class="row tap" data-balde="${esc(b.balde)}"><div class="grow"><p class="t">${esc(b.balde)}</p>
      ${a ? `<p class="d">${brl0(b.real + a)} − ${brl0(a)} recebidos</p>` : ''}${b.meta == null ? '' : bar(b.meta ? b.real / b.meta : (b.real ? 1 : 0), { thin: true, fill: `c-${st(b.status)}` })}</div>
      <div class="val"><p class="num t-${st(b.status)}" style="font-weight:600">${brl0(b.real)}</p><p class="d">${b.meta == null ? 'sem meta' : `de ${brl0(b.meta)}`}</p></div><span class="chev">›</span></button>`; };
  if (est.length) h += `<h2>Estourou (${est.length})</h2><div class="list">${est.map(linha).join('')}</div>`;
  h += `<h2>Dentro da meta (${resto.length})</h2><div class="list">${resto.map(linha).join('')}</div>`;
  if (sem.length) h += `<h2>Ainda sem meta</h2><div class="list">${sem.map(linha).join('')}</div>`;
  const recebido = (g.entradas || []).filter((i) => i.valor > 0), aReceber = (g.entradas || []).filter((i) => i.valor <= 0); // compra que outros vão reembolsar
  if (recebido.length) h += `<h2>Dinheiro recebido</h2><div class="list">${recebido.map((i) => linhaItem(i)).join('')}</div><p class="note">Não entra na conta dos gastos. Toque para abater de uma categoria.</p>`;
  if (aReceber.length) h += `<h2>Compras a receber de volta</h2><div class="list">${aReceber.map((i) => linhaItem(i)).join('')}</div><p class="note">Não entram na conta dos gastos. Toque para mover para uma categoria.</p>`;
  if (g.parcelamentosNovos?.length) h += `<h2>Parcelamentos novos no mês</h2><div class="list">${g.parcelamentosNovos.map((p) => `<div class="row"><div class="grow"><p class="t">${esc(p.desc)}</p><p class="d">${dia(p.data)} · ${p.n}×</p></div><div class="val num">${brl(p.parcela)}</div></div>`).join('')}</div>`;
  if (g.naoIdentificados?.length) h += `<h2>Sem categoria</h2><div class="list">${g.naoIdentificados.map((p) => linhaItem(p)).join('')}</div><p class="note">Toque para escolher a categoria.</p>`;
  if (g !== D.gastos) return h; // os fixos mostram a situação do mês atual
  // Conta que já chegou mas vence no mês que vem não é gasto deste mês: fica separada e fora do total.
  const rec = D.recorrentes.itens, vemDepois = (x) => x.vence && x.vence.slice(0, 7) > g.mes, doMes = rec.filter((x) => x.esteMes || !vemDepois(x)), doProximo = rec.filter(vemDepois);
  const fixo = (x, status, cor, quando) => `<div class="row"><div class="grow"><p class="t">${esc(x.nome)}</p><p class="d">${esc(x.tipo)} · ${quando}</p></div>
    <div class="val"><p class="num">${brl(x.valor)}</p><p class="d" style="color:${cor}">${status}</p></div></div>`;
  const soma = (L) => brl0(L.reduce((s, x) => s + x.valor, 0));
  h += abre('fixos', 'list', { t: `Gastos fixos de ${mesSo(g.mes)}`, v: soma(doMes) }, doMes.map((x) => fixo(x, x.esteMes ? 'cobrado' : 'a cobrar', x.esteMes ? 'var(--green)' : 'var(--label2)',
    `${x.ultimo ? `último ${dia(x.ultimo.data)}` : 'sem cobrança recente'}${x.vence && !x.esteMes ? ` · vence ${dia(x.vence)}` : ''}`)).join(''));
  if (doProximo.length) h += abre('fixos-depois', 'list', { t: `Contas já recebidas de ${mesSo(doProximo[0].vence)}`, v: soma(doProximo) }, doProximo.map((x) => fixo(x, 'a pagar', 'var(--label2)', `vence ${dia(x.vence)}`)).join(''));
  return h;
}

function telaCartao() {
  const c = D.cartao, a = c.aberta;
  let h = header('Cartão', `Nubank · ${syncTxt()}`);
  h += `<section class="card"><p class="lbl">Fatura de ${esc(mesLongo(a.mes))} (aberta)</p><p class="big round">${brl(a.total)}</p>
    <p class="cap">${brl0(a.parcelado)} em parcelas · ${brl0(a.total - a.parcelado)} à vista</p>
    ${c.limite ? `${bar(c.usado / c.limite)}<p class="cap" style="margin-top:8px">Limite usado ${brl0(c.usado)} de ${brl0(c.limite)} · livre ${brl0(c.disponivel)}</p>` : ''}</section>`;
  if (c.aPagar) h += `<div class="list"><div class="row"><div class="grow"><p class="t">Fatura fechada</p><p class="d">vence ${dia(c.aPagar.vence)}</p></div><div class="val num">${brl(c.aPagar.total - c.aPagar.pago)}</div></div></div>`;
  const meses = [{ mes: a.mes, total: a.total, cur: true }, ...c.futuras];
  const max = Math.max(...meses.map((m) => m.total), 1);
  h += `<h2>Já comprometido · ${brl0(a.total + c.totalParceladoFuturo)}</h2><section class="card"><p class="lbl">Parcelas nas próximas faturas</p>
    <p class="big round" style="font-size:30px">${brl(c.totalParceladoFuturo)}</p><p class="cap">depois da fatura aberta</p>
    <div class="cols">${meses.map((m) => `<div><span class="num">${m.total >= 1000 ? (m.total / 1000).toFixed(1).replace('.', ',') + 'k' : Math.round(m.total)}</span><i class="${m.cur ? 'cur' : ''}" style="height:${Math.max(m.total / max * 80, 3)}px"></i><span>${esc(mesNome(m.mes).slice(0, 3))}</span></div>`).join('')}</div></section>`;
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
  view.innerHTML = { inicio: telaInicio, metas: telaMetas, gastos: telaGastos, cartao: telaCartao }[tab]();
  tabs.innerHTML = TABS.map(([id, nome, ic]) => `<button data-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}>${svg(ic)}<span>${nome}</span></button>`).join('');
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
    <p class="note" style="margin:0 4px 14px">A FHE é informada à mão porque a Poupex não está no Open Finance. ${esc(D?.fixosFora || '')}</p>
    <button class="btn dan" data-act="logout">Remover o token deste iPhone</button>`);
}

// ---------- eventos ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab],[data-act],[data-go],[data-mes],[data-ver],[data-balde],[data-item],[data-para]');
  if (!t) return;
  if (t.dataset.tab || t.dataset.go) { aviso = ''; tab = t.dataset.tab || t.dataset.go; store.set(K_TAB, tab); render(); window.scrollTo(0, 0); return; }
  if (t.dataset.ver) { aviso = ''; gastoMes = t.dataset.ver; tab = 'gastos'; store.set(K_TAB, tab); render(); window.scrollTo(0, 0); return; }
  if (t.dataset.mes) { gastoMes = t.dataset.mes; render(); return; }
  if (t.dataset.item) { if (!sheet.open) baldeAberto = null; return editarItem(t.dataset.item); }
  if (t.dataset.para) return mover(t.dataset.para);
  if (t.dataset.balde) return detalheBalde(t.dataset.balde);
  const a = t.dataset.act;
  if (a === 'reload') { aviso = 'Dados relidos. Este botão não consulta os bancos: quem faz isso é a rotina, a cada 4 dias.'; carregar(); }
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
