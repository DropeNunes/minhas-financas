// Minhas Finanças — lê o dados.json do repositório privado (via API do GitHub, com o token guardado neste
// aparelho) e mostra metas, gastos, cartão e fixos. Nenhum dado fica neste repositório público.
// A única coisa que o app grava é o ajustes.json (categorias escolhidas pelo Pedro).
import { aplicar, escolher, destino, destinos, acharItem, ENTRADAS } from './ajustes.js';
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
const somaMes = (ym) => (ym.endsWith('-12') ? `${+ym.slice(0, 4) + 1}-01` : `${ym.slice(0, 5)}${String(+ym.slice(5, 7) + 1).padStart(2, '0')}`);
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
let D = null, AJ = { tx: {}, regras: {} }, tab = store.get(K_TAB) || 'inicio', erro = '', carregando = false;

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
    ${erro ? `<p class="err">${esc(erro)}</p>` : ''}`;
}
const syncTxt = () => D ? `Bancos ${quando(D.ultimaSync)} · app ${quando(D.geradoEm)}` : '';

function telaInicio() {
  const r = D.resumo, g = D.gastos, fracMes = g.dia / g.diasMes;
  const statusMes = g.projecao > g.meta ? 'ex' : g.total > g.meta * fracMes * 1.1 ? 'at' : 'ok';
  let h = header('Minhas Finanças', syncTxt());
  h += `<section class="card"><p class="lbl">Gasto variável em ${esc(mesLongo(g.mes))}</p>
    <p class="big round">${brl0(g.total)}<small>de ${brl0(g.meta)}</small></p>
    ${bar(g.total / g.meta, { fill: `c-${statusMes}`, mark: fracMes })}
    <p class="cap" style="margin-top:8px">No ritmo atual fecha em <b class="t-${statusMes}">${brl0(g.projecao)}</b> · dia ${g.dia} de ${g.diasMes}</p></section>`;
  h += `<div class="grid2">
    <div class="tile"><p class="k">Na conta</p><p class="v round">${brl0(r.saldoContas)}</p><p class="s">${D.contas.map((c) => `${esc(c.banco)} ${brl0(c.saldo)}`).join(' · ')}</p></div>
    <div class="tile"><p class="k">Fatura aberta</p><p class="v round">${brl0(r.faturaAberta)}</p><p class="s">${r.faturaAPagar ? `Fechada: ${brl0(r.faturaAPagar.total - r.faturaAPagar.pago)} vence ${dia(r.faturaAPagar.vence)}` : `fatura de ${esc(mesNome(D.cartao.aberta.mes))}`}</p></div>
    <div class="tile"><p class="k">Reserva de emergência</p><p class="v round">${brl0(r.reservaEmergencia)}</p><p class="s">com liquidez</p></div>
    <div class="tile"><p class="k">Fixos por mês</p><p class="v round">${brl0(r.recorrentesMes)}</p><p class="s">academia, streaming, contas</p></div></div>`;
  h += cartaoPrevisao(D.previsao, D.futuros && D.futuros.caixa);
  h += `<h2>Metas até ${esc(mesNome(D.metas[0]?.prazo))}</h2><div class="list">`;
  for (const m of D.metas) {
    const cor = ['var(--blue)', 'var(--orange)', 'var(--green)'][m.ordem - 1] || 'var(--gray)';
    const sub = m.tipo === 'divida' ? `Falta ${brl0(m.saldo)}${m.estimado ? ' (estimado)' : ''}` : `${brl0(m.saldo)} de ${brl0(m.alvo)}`;
    h += `<button class="row tap" data-go="metas"><span class="dot" style="background:${cor}"></span><div class="grow"><p class="t">${esc(m.nome)}</p><p class="d">${sub}</p>
      <div class="bar thin"><i style="width:${m.progresso * 100}%;background:${cor}"></i></div></div><div class="val"><p class="round" style="font-weight:600">${pct(m.progresso)}</p></div></button>`;
  }
  h += '</div>';
  if (D.alertas.length) {
    h += '<h2>Atenção</h2><div class="list">' + D.alertas.map((a) => {
      const c = a.nivel === 'vermelho' ? 'var(--red)' : a.nivel === 'laranja' ? 'var(--orange)' : 'var(--gray)';
      return `<div class="alert"><span class="dot" style="background:${c};margin-top:5px"></span><span>${esc(a.texto)}</span></div>`;
    }).join('') + '</div>';
  }
  h += `<p class="note">Saldos e gastos vêm do Open Finance (Belvo). A FHE é informada à mão porque a Poupex não está no Open Finance. ${esc(D.fixosFora || '')}</p>`;
  return h;
}

// Só aparece quando o holerite do próximo salário já foi lançado no repo de dados.
function cartaoPrevisao(p, cx) {
  if (!p) return '';
  if (cx) {  // dinheiro na data em que sai da conta, igual à visão Futuros
    const m = cx.meses[0], prox = somaMes(m.mes), l = (k, v) => `<span>${esc(k)}</span><span>${v}</span>`;
    return `<section class="card"><p class="lbl">Previsão do saldo no fim de ${esc(mesLongo(m.mes))}</p>
      <p class="big round${m.fim < 0 ? ' t-ex' : ''}">${m.fim < 0 ? '−' : ''}${brl0(Math.abs(m.fim))}</p>
      <p class="cap">Não é sobra: a fatura de ${esc(mesNome(prox))}, prevista em <b>${brl0(m.proximaFatura)}</b>, ainda vai sair dele e do salário seguinte.</p>
      <div class="kv">${l('Na conta hoje', brl0(cx.saldo))}${cx.faturasAnteriores ? l('Faturas ainda não pagas', `−${brl0(cx.faturasAnteriores)}`) : ''}${cx.restoConta ? l(`Pix e contas até o fim de ${mesNome(cx.mesAtual)}`, `−${brl0(cx.restoConta)}`) : ''}
      ${l(`Salário em ${dia(p.credito)}`, `+${brl0(m.salario)}`)}${l(`Fatura de ${mesNome(m.mes)}`, `−${brl0(m.fatura)}`)}${l(`Pix e contas de ${mesNome(m.mes)}`, `−${brl0(m.conta)}`)}</div></section>`;
  }
  const falta = p.resultado < 0, menos = (v) => (v > 0 ? `−${brl0(v)}` : brl0(Math.abs(v)));
  const linha = (k, v) => `<span>${k}</span><span>${v}</span>`;
  return `<section class="card"><p class="lbl">Previsão de ${esc(mesLongo(p.mes))}</p>
    <p class="big round">${brl0(p.disponivel)}<small>para gastar</small></p>
    <p class="cap">${falta ? `Faltam <b class="t-ex">${brl0(-p.resultado)}</b>` : `Sobram <b class="t-ok">${brl0(p.resultado)}</b>`} para o custo de vida previsto de ${brl0(p.orcamento)}</p>
    <div class="kv">${linha('Na conta', brl0(p.saldoContas))}${linha(`Fatura de ${esc(mesNome(p.mes))}`, menos(p.fatura))}
    ${p.comprasDepois ? linha('Compras na fatura seguinte', menos(p.comprasDepois)) : ''}
    ${p.restoMes ? linha(`Até o fim de ${esc(mesNome(p.mesAtual))}, no ritmo atual`, menos(p.restoMes)) : ''}
    ${linha(`Salário em ${dia(p.credito)}`, `+${brl0(p.salario)}`)}</div></section>`;
}

function spark(hist, cor) {
  if (!hist || hist.length < 2) return '';
  const xs = hist.map((h) => new Date(h[0]).getTime()), ys = hist.map((h) => h[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = 300, H = 56, px = (x) => ((x - x0) / (x1 - x0 || 1)) * (W - 8) + 4, py = (y) => H - 6 - ((y - y0) / (y1 - y0 || 1)) * (H - 12);
  const pts = hist.map((h, i) => `${px(xs[i]).toFixed(1)},${py(ys[i]).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${cor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}

function telaMetas() {
  let h = header('Metas', `Prazo: ${mesLongo(D.metas[0]?.prazo)} · ${D.metas[0]?.mesesRestantes} meses`);
  for (const m of D.metas) {
    const cor = ['var(--blue)', 'var(--orange)', 'var(--green)'][m.ordem - 1] || 'var(--gray)';
    h += `<section class="card goal"><div class="goal-head"><span class="badge" style="background:${cor}">${m.ordem}º</span><p class="lbl" style="color:var(--label)">${esc(m.nome)}</p></div>`;
    if (m.tipo === 'divida') {
      const ok = m.noPrazoSoParcela;
      h += `<p class="big round">${brl(m.saldo)}<small>${m.estimado ? 'estimado' : 'a quitar'}</small></p>
        <p class="cap">${esc(m.fonte)} · ${dia(m.data)}/${(m.data || '').slice(2, 4)}</p>${bar(m.progresso, { color: cor })}
        <p class="cap" style="margin-top:6px">${pct(m.progresso)} pago desde ${brl0(m.inicial)}</p>
        <div class="kv"><span>Parcela em folha</span><span>${brl(m.parcela)}</span>
        <span>Para quitar até ${esc(mesNome(m.prazo))}</span><span>${brl(m.prestacaoNecessaria)}/mês</span>
        <span>Extra além da parcela</span><span style="color:${ok ? 'var(--green)' : cor}">${ok ? 'nenhum' : brl(m.extraMensal) + '/mês'}</span>
        <span>Só com a parcela, quita em</span><span>${esc(mesNome(m.quitacaoSoParcela))}</span>
        <span>Juros</span><span>${String(m.taxa_am).replace('.', ',')}% a.m.</span></div>`;
    } else {
      const ok = m.faltaNoPrazo <= 0;
      h += `<p class="big round">${brl(m.saldo)}<small>de ${brl0(m.alvo)}</small></p>
        <p class="cap">${esc(m.fonte)} · líquido de IR hoje ${brl0(m.liquido)}</p>${bar(m.progresso, { color: cor })}
        <p class="cap" style="margin-top:6px">${pct(m.progresso)} do alvo</p>
        <div class="kv"><span>Projeção em ${esc(mesNome(m.prazo))} (só rendendo)</span><span>${brl0(m.projecaoPrazo)}</span>
        <span>Falta no prazo</span><span>${ok ? '—' : brl0(m.faltaNoPrazo)}</span>
        <span>Aplicar por mês (100% CDI)</span><span style="color:${ok ? 'var(--green)' : cor}">${ok ? 'nada' : brl(m.aporteMensal)}</span>
        <span>CDI usado</span><span>${String(m.cdi).replace('.', ',')}% a.a.</span></div>
        <h2 style="margin:20px 0 6px">RDBs (travados até o vencimento)</h2><div class="list" style="background:var(--fill2);margin:0">
        ${m.rdbs.map((r) => `<div class="row"><div class="grow"><p class="t">${esc(r.nome)} · ${String(r.pct).replace('.', ',')}% CDI</p><p class="d">vence ${esc(r.vence ? dia(r.vence) + '/' + r.vence.slice(2, 4) : '—')}</p></div><div class="val num">${brl(r.bruto)}</div></div>`).join('')}</div>`;
    }
    h += spark(m.historico, cor);
    if (m.nota) h += `<p class="cap" style="margin-top:8px;font-size:13px">${esc(m.nota)}</p>`;
    h += '</section>';
  }
  h += '<p class="note">Cálculo: prestação para zerar o saldo até o prazo com os juros do contrato; para a meta de juntar, os RDBs atuais rendendo até o prazo (IR de 15% no vencimento) e o que falta coberto por aportes mensais a 100% do CDI, líquido de IR.</p>';
  return h;
}

const abatido = (b) => (b.itens || []).filter((i) => i.abate).reduce((s, i) => s + i.valor, 0); // recebido que desconta da categoria

// Lançamento: vira botão quando dá para trocar a categoria.
function linhaItem(i, sub = '') {
  const edita = i.id && acharItem(D, i.id);
  const corpo = `<div class="grow"><p class="t">${esc(i.desc)}</p><p class="d">${dia(i.data)}${sub ? ' · ' + esc(sub) : ''}</p></div><div class="val num${i.valor > 0 ? ' pos' : ''}">${brl(-i.valor)}</div>`;
  return edita ? `<button class="row tap" data-item="${esc(i.id)}">${corpo}<span class="chev">›</span></button>` : `<div class="row">${corpo}</div>`;
}

let gastoMes = 'atual';
// Um mês por linha: salário − parcelas já contratadas no cartão − custo de vida (contas fixas + média dos gastos que variam).
function gastosFuturos(f) {
  const sinal = (v) => `${v < 0 ? '−' : '+'}${brl0(Math.abs(v))}`, cor = (v) => (v < 0 ? 't-ex' : 't-ok'), nome = (v) => (v < 0 ? 'Déficit' : 'Superávit');
  const c = f.caixa, M = c.meses, ult = M[M.length - 1], dp = f.custo.desvio || 0, fora = f.custo.atipicos || [], deficits = M.filter((m) => m.resultado < 0).length;
  const neg = M.find((m) => m.fim < 0), fim = M.find((m) => m.fim < -f.reserva);
  const linha = (k, v, cl) => `<span>${esc(k)}</span><span${cl ? ` class="${cl}"` : ''}>${v}</span>`;
  let h = `<section class="card"><p class="lbl">Na conta hoje</p><p class="big round">${brl0(c.saldo)}</p>
    <p class="cap">${neg ? `Se nada mudar, o saldo fica negativo em ${esc(mesNome(neg.mes))}` : 'O saldo não fica negativo'}${neg === ult ? '' : ` e chega a <b class="${cor(ult.fim)}">${sinal(ult.fim)}</b> em ${esc(mesNome(ult.mes))}`}. ${deficits ? `Em ${deficits} de ${M.length} meses sai mais do que entra.` : 'Em nenhum mês sai mais do que entra.'}</p>
    ${c.faturasAnteriores || c.restoConta ? `<div class="kv">${c.faturasAnteriores ? linha('Faturas ainda não pagas', `−${brl0(c.faturasAnteriores)}`) : ''}${c.restoConta ? linha(`Pix e contas até o fim de ${mesNome(c.mesAtual)}`, `−${brl0(c.restoConta)}`) : ''}${linha(`Saldo no começo de ${mesNome(M[0].mes)}`, sinal(c.inicio), cor(c.inicio))}</div>` : ''}
    <p class="cap" style="margin-top:12px">A reserva de ${brl0(f.reserva)} fica à parte${!neg ? '' : fim ? ` e não cobre a falta a partir de ${esc(mesNome(fim.mes))}` : ' e cobre a falta'}.</p></section>`;
  h += `<h2>Mês a mês</h2>` + M.map((m) => `<section class="card"><div class="fut"><p class="lbl">${esc(mesLongo(m.mes))}</p><p class="${cor(m.resultado)}"><b>${nome(m.resultado)} ${brl0(Math.abs(m.resultado))}</b></p></div>
    <div class="kv">${linha('Saldo no começo', sinal(m.comeco))}${linha(`Salário${f.meses.some((x) => x.mes === m.mes && x.holerite) ? '' : ' (estimado)'}`, `+${brl0(m.salario)}`)}${linha(`Fatura de ${mesNome(m.mes)}`, `−${brl0(m.fatura)}`)}${linha('Pix, débito e contas', `−${brl0(m.conta)}`)}
    ${linha('Saldo no fim', sinal(m.fim), cor(m.fim))}${linha(`Próxima fatura (${mesNome(somaMes(m.mes))})`, brl0(m.proximaFatura))}${m.desvio ? linha('Faixa do resultado', `${sinal(m.resultado - m.desvio)} a ${sinal(m.resultado + m.desvio)}`) : ''}</div></section>`).join('')
    + `<p class="note">O dinheiro conta na data em que sai da conta. Compra no cartão até o dia ${c.fechamento} entra na fatura do mês seguinte; depois disso, na outra. A próxima fatura já está comprometida: o saldo no fim do mês não é sobra.</p>
    <p class="note">Estimativa: pelo histórico, ${brl0(c.cartaoMes)} do custo de vida vão no cartão e ${brl0(f.custo.total - c.cartaoMes)} em Pix, débito e boleto.</p>`;
  h += `<h2>Custo de vida · ${brl0(f.custo.total)}/mês${dp ? ` (± ${brl0(dp)})` : ''}</h2><div class="list">${f.custo.itens.map((i) => `<div class="row"><div class="grow"><p class="t">${esc(i.nome)}</p></div><div class="val num">${brl0(i.valor)}</div></div>`).join('')}</div>
    <p class="note">Contas fixas pelo valor atual; o resto é a média de ${esc(mesNome(f.base[0]))} a ${esc(mesNome(f.base[f.base.length - 1]))}. Energia: média das 6 últimas contas.${dp ? ' A faixa é de um desvio padrão para mais ou para menos.' : ''}</p>
    ${fora.length ? `<h2>Fora da média, por serem atípicos</h2><div class="list">${fora.map((x) => `<div class="row"><div class="grow"><p class="t">${esc(x.nome)}</p><p class="d">${esc(mesLongo(x.mes))}</p></div><div class="val num">${brl0(x.valor)}</div></div>`).join('')}</div>` : ''}
    ${f.nota ? `<p class="note">${esc(f.nota)}</p>` : ''}`;
  return h;
}

function telaGastos() {
  const temFut = D.futuros && D.futuros.caixa, fut = gastoMes === 'fut' && temFut;
  const g = gastoMes === 'ant' ? D.gastosAnterior : D.gastos;
  let h = header('Gastos', syncTxt());
  h += `<div class="seg" role="group"><button data-mes="atual" aria-pressed="${!fut && gastoMes !== 'ant'}">${esc(mesNome(D.gastos.mes))}</button><button data-mes="ant" aria-pressed="${gastoMes === 'ant'}">${esc(mesNome(D.gastosAnterior.mes))}</button>${temFut ? `<button data-mes="fut" aria-pressed="${!!fut}">Futuros</button>` : ''}</div>`;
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
  if (g.entradas?.length) h += `<h2>Dinheiro recebido</h2><div class="list">${g.entradas.map((i) => linhaItem(i)).join('')}</div><p class="note">Não entra na conta dos gastos. Toque para abater de uma categoria.</p>`;
  if (g.parcelamentosNovos?.length) h += `<h2>Parcelamentos novos no mês</h2><div class="list">${g.parcelamentosNovos.map((p) => `<div class="row"><div class="grow"><p class="t">${esc(p.desc)}</p><p class="d">${dia(p.data)} · ${p.n}×</p></div><div class="val num">${brl(p.parcela)}</div></div>`).join('')}</div>`;
  if (g.naoIdentificados?.length) h += `<h2>Sem categoria</h2><div class="list">${g.naoIdentificados.map((p) => linhaItem(p)).join('')}</div><p class="note">Toque para escolher a categoria.</p>`;
  const rec = D.recorrentes;
  h += `<h2>Gastos fixos · ${brl(rec.total)}/mês</h2><div class="list">${rec.itens.map((x) => `<div class="row"><div class="grow"><p class="t">${esc(x.nome)}</p>
    <p class="d">${esc(x.tipo)} · ${x.ultimo ? `último ${dia(x.ultimo.data)}` : 'sem cobrança recente'}${x.variavel ? ' · varia' : ''}${x.vence ? ` · vence ${dia(x.vence)}` : ''}</p></div>
    <div class="val"><p class="num">${brl(x.valor)}</p><p class="d" style="color:${x.esteMes ? 'var(--green)' : 'var(--label2)'}">${x.esteMes ? 'cobrado' : 'a cobrar'}</p></div></div>`).join('')}</div>`;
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
  if (c.planos.length) h += `<h2>Compras parceladas</h2><div class="list">${c.planos.map((p) => `<div class="row"><div class="grow"><p class="t">${esc(p.desc)}</p><p class="d">${brl(p.parcela)} × ${p.restantes} restantes · até ${esc(mesNome(p.ate))}</p></div><div class="val num">${brl(p.restante)}</div></div>`).join('')}</div>`;
  h += `<h2>Lançamentos da fatura aberta (${a.itens.length})</h2><div class="list">${a.itens.map((i) => linhaItem(i, i.balde ? i.balde.replace('Fora: ', '') : '')).join('')}</div>`;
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
  const g = gastoMes === 'ant' ? D.gastosAnterior : D.gastos, b = g.baldes.find((x) => x.balde === nome);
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
  const i = acharItem(D, editando.id), d = destino(D, AJ, i), off = editando.salvando ? 'disabled' : '';
  const op = (b) => `<button class="row tap" data-para="${esc(b)}" ${off} aria-pressed="${b === d.balde}"><div class="grow"><p class="t">${b === ENTRADAS ? 'Não abater de nada' : esc(b)}</p></div>${b === d.balde ? '<span class="chk" aria-hidden="true">✓</span>' : ''}</button>`;
  const todas = destinos(D);
  abrirSheet('Categoria', `<section class="card"><p class="lbl">${esc(i.desc)}</p><p class="big round" style="font-size:32px">${brl(-i.valor)}</p><p class="cap">${dia(i.data)} · ${esc(d.balde)}</p></section>
    ${editando.erro ? `<p class="err" role="alert">${editando.erro === 'SEM_ESCRITA' ? 'Não salvou: o token deste iPhone só permite leitura. No GitHub, edite o token e mude <b>Contents</b> para <b>Read and write</b>. Depois, tente de novo.' : esc(editando.erro)}</p>` : ''}
    <div class="list"><label class="row"><div class="grow"><p class="t">Usar sempre neste lugar</p><p class="d">Vale para todos os lançamentos com esta descrição</p></div><input type="checkbox" class="sw" id="todos" ${editando.todos ? 'checked' : ''} ${off}></label></div>
    <h2>${editando.salvando ? 'Salvando…' : i.abate ? 'Abater de' : 'Mover para'}</h2><div class="list">${(i.abate ? [...todas, ENTRADAS] : todas).map(op).join('')}</div>
    ${d.por !== 'auto' ? `<button class="btn sec" data-act="auto" ${off}>Voltar ao automático (${esc(i.auto)})</button>` : ''}`);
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
  editando = null;
  if (baldeAberto) detalheBalde(baldeAberto); else sheet.close();
}

function config() {
  abrirSheet('Configurações', `<div class="list"><div class="row"><div class="grow"><p class="t">Dados bancários</p><p class="d">${D ? esc(new Date(D.ultimaSync).toLocaleString('pt-BR')) : '—'}</p></div></div>
    <div class="row"><div class="grow"><p class="t">Gerado pela rotina</p><p class="d">${D ? esc(new Date(D.geradoEm).toLocaleString('pt-BR')) : '—'}</p></div></div></div>
    <p class="note" style="margin:0 4px 14px">A rotina na nuvem atualiza os bancos a cada 4 dias (limite do Open Finance) e reconstrói os dados. Para trocar a categoria de um gasto, toque nele. Metas e prazos: peça ao Claude no projeto Financeiro.</p>
    <button class="btn dan" data-act="logout">Remover o token deste iPhone</button>`);
}

// ---------- eventos ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab],[data-act],[data-go],[data-mes],[data-balde],[data-item],[data-para]');
  if (!t) return;
  if (t.dataset.tab || t.dataset.go) { tab = t.dataset.tab || t.dataset.go; store.set(K_TAB, tab); render(); window.scrollTo(0, 0); return; }
  if (t.dataset.mes) { gastoMes = t.dataset.mes; render(); return; }
  if (t.dataset.item) { if (!sheet.open) baldeAberto = null; return editarItem(t.dataset.item); }
  if (t.dataset.para) return mover(t.dataset.para);
  if (t.dataset.balde) return detalheBalde(t.dataset.balde);
  const a = t.dataset.act;
  if (a === 'reload') carregar();
  else if (a === 'config') config();
  else if (a === 'auto') mover(null);
  else if (a === 'close') sheet.close();
  else if (a === 'logout') { store.del(K_TOKEN); store.del(K_CACHE); store.del(K_AJ); D = null; AJ = { tx: {}, regras: {} }; sheet.close(); render(); }
});
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener('change', (e) => { if (e.target.id === 'todos' && editando) editando.todos = e.target.checked; });
sheet.addEventListener('close', () => { baldeAberto = null; editando = null; });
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
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
