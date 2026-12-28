// Aba Análise: patrimônio no tempo, receitas x despesas e calendário de contas. Só lê os dados; não grava nada.
export function criarAnalise({ esc, txt, brl, brl0, mesNome, mesSo, mesLongo, somaMes, dia, svg, abre, k }) {
  const linha = (a, b, cl = '') => `<span>${a}</span><span class="${cl}">${b}</span>`;
  const sinal = (v) => `${v < 0 ? '−' : '+'}${brl0(Math.abs(v))}`;
  const cor = (v) => (v < 0 ? 't-ex' : 't-ok');
  const dataC = (d) => `${dia(d)}/${d.slice(2, 4)}`;

  // ---------- patrimônio ----------
  const T = (d) => Date.parse(d + 'T12:00:00Z');
  // Valor num dia qualquer: linha reta entre as duas medições vizinhas; fora do intervalo, a mais próxima.
  function em(h, d) {
    const i = h.findIndex((x) => x[0] >= d);
    if (i < 0) return h[h.length - 1][1];
    if (i === 0 || h[i][0] === d) return h[i][1];
    const [a, b] = [h[i - 1], h[i]];
    return a[1] + (b[1] - a[1]) * (T(d) - T(a[0])) / (T(b[0]) - T(a[0]));
  }
  function patrimonio(D) {
    const inv = D.metas.filter((m) => m.tipo !== 'divida'), div = D.metas.filter((m) => m.tipo === 'divida'), r = D.resumo;
    const soma = (L) => L.reduce((s, m) => s + m.saldo, 0), cartao = D.cartao.usado || 0;
    const tem = r.saldoContas + r.reservaEmergencia + soma(inv), deve = soma(div) + cartao, total = tem - deve;
    let h = `<section class="card"><p class="lbl">Patrimônio líquido hoje</p><p class="big">${total < 0 ? '−' : ''}${brl0(Math.abs(total))}</p>
      <div class="bar duo"><i style="width:${tem / (tem + deve || 1) * 100}%"></i></div>
      <div class="ct pe"><p class="k">Tem <b class="num t-ok">${brl0(tem)}</b></p><p class="k">Deve <b class="num t-ex">${brl0(deve)}</b></p></div></section>`;
    const hi = D.metas.map((m) => m.historico || []);
    if (hi.every((x) => x.length)) {
      const ini = hi.map((x) => x[0][0]).sort().pop(), datas = [...new Set(hi.flat().map((x) => x[0]))].filter((d) => d >= ini).sort();
      const S = (L) => datas.map((d) => L.reduce((s, m) => s + em(m.historico, d), 0)), A = S(inv), B = S(div), N = A.map((v, i) => v - B[i]);
      if (datas.length > 1) {
        const W = 340, H = 190, L = 40, t0 = T(datas[0]), t1 = T(datas[datas.length - 1]), todos = [...A, ...B, ...N], passo = 50000;
        const max = Math.ceil(Math.max(...todos, 0) / passo) * passo, min = Math.floor(Math.min(...todos, 0) / passo) * passo;
        const X = (d) => L + (T(d) - t0) / (t1 - t0) * (W - L - 8), Y = (v) => 8 + (max - v) / (max - min || 1) * (H - 32);
        const P = (V) => V.map((v, i) => `${i ? 'L' : 'M'}${X(datas[i]).toFixed(1)},${Y(v).toFixed(1)}`).join('');
        const eixo = []; for (let v = min; v <= max; v += passo) eixo.push(v);
        const difs = datas.map((d, i) => i ? [T(d) - T(datas[i - 1]), datas[i - 1], d] : [0]).sort((a, b) => b[0] - a[0])[0], var0 = N[N.length - 1] - N[0];
        h += `<section class="card"><div class="ct"><h3>Evolução</h3><div class="ct-r"><p class="k">desde ${esc(mesNome(datas[0]))}</p><p class="num b ${cor(var0)}">${sinal(var0)}</p></div></div>
          <p class="leg"><span><i class="ok"></i>investido</span><span><i class="ex"></i>consignados</span><span><i></i>diferença</span></p>
          <svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Investimentos, consignados e a diferença entre eles, de ${esc(mesNome(datas[0]))} a ${esc(mesNome(datas[datas.length - 1]))}">
          ${eixo.map((v) => `<line x1="${L}" x2="${W - 8}" y1="${Y(v)}" y2="${Y(v)}" class="g${v === 0 ? ' z' : ''}"/><text x="${L - 5}" y="${Y(v) + 3}" text-anchor="end">${k(v)}</text>`).join('')}
          <text x="${L}" y="${H - 4}">${esc(mesNome(datas[0]))}</text><text x="${W - 8}" y="${H - 4}" text-anchor="end">${esc(mesNome(datas[datas.length - 1]))}</text>
          <path d="${P(A)}" class="ok"/><path d="${P(B)}" class="ex"/><path d="${P(N)}" class="at"/>${datas.map((d, i) => `<circle cx="${X(d)}" cy="${Y(N[i])}" r="2.4" class="pt"/>`).join('')}</svg>
          <p class="cap" style="font-size:13px;margin-top:8px">Só investimentos e consignados, que têm histórico.${difs[0] > 60 * 864e5 ? ` Entre ${esc(mesNome(difs[1]))} e ${esc(mesNome(difs[2]))} não há medições: a linha é só uma ligação.` : ''}</p></section>`;
      }
    }
    const F = D.patrimonio || [];
    if (F.length > 1) h += `<h2>Total no fim de cada mês</h2><div class="list">${[...F].reverse().map((f) => { const v = f.contas + f.reserva + f.investido - f.dividas - f.cartao; return `<div class="row"><div class="grow"><p class="t">${esc(mesLongo(f.mes))}</p></div><div class="val num b ${cor(v)}">${sinal(v)}</div></div>`; }).join('')}</div>`;
    h += `<h2>Composição</h2><div class="list"><div class="kv in" style="padding-top:14px">${linha('Contas', brl0(r.saldoContas))}${linha('Reserva de emergência', brl0(r.reservaEmergencia))}${inv.map((m) => linha('Investimentos', brl0(m.saldo))).join('')}
      ${div.map((m) => linha(`${esc(m.nome.replace(/^Quitar [ao] /, 'Consignado '))}${m.estimado ? ' (estimado)' : ''}`, `−${brl0(m.saldo)}`)).join('')}${linha('Cartão, com parcelas a vencer', `−${brl0(cartao)}`)}<hr>${linha('Patrimônio líquido', sinal(total), cor(total))}</div></div>
      <p class="note">Investimentos pelo valor bruto, sem descontar o IR. O carro e valores a receber não entram.</p>`;
    return h;
  }

  // ---------- receitas x despesas ----------
  function fluxo(D) {
    const reais = (D.fluxo || []).map((m) => ({ ...m, entra: m.salario + m.extra + m.outras, sai: m.fatura + m.conta }));
    if (!reais.length) return '<p class="empty">Ainda sem dados. Eles chegam na próxima atualização da rotina.</p>';
    const ult = reais[reais.length - 1], aberto = ult.mes === D.gastos.mes;
    const prev = (D.futuros?.caixa?.meses || []).filter((m) => m.mes > ult.mes).slice(0, 4).map((m) => ({ mes: m.mes, entra: m.salario, sai: m.fatura + m.conta, salario: m.salario, fatura: m.fatura, conta: m.conta, prev: true }));
    const M = [...reais.slice(-8), ...prev], max = Math.max(...M.flatMap((m) => [m.entra, m.sai]), 1), res = ult.entra - ult.sai;
    let h = `<section class="card"><p class="lbl">${esc(mesLongo(ult.mes))}${aberto ? ', até agora' : ''}</p><p class="big ${cor(res)}">${brl0(Math.abs(res))}<small>${res < 0 ? 'faltaram' : 'sobraram'}</small></p>
      <div class="stats dois"><div class="stat"><p class="k">Receitas</p><p class="v num t-ok">${brl0(ult.entra)}</p></div><div class="stat"><p class="k">Despesas</p><p class="v num t-ex">${brl0(ult.sai)}</p></div></div>
      ${ult.divida ? `<p class="cap" style="margin-top:12px">Além disso, ${brl0(ult.divida)} foram para amortizar o consignado.</p>` : ''}</section>`;
    h += `<section class="card"><h3 class="h3">Mês a mês</h3><p class="leg"><span><i class="ok"></i>receitas</span><span><i class="ex"></i>despesas</span>${prev.length ? '<span><i class="claro"></i>previsto</span>' : ''}</p>
      <div class="pares">${M.map((m) => `<div class="${m.prev ? 'prev' : ''}"><div><i class="c-ok" style="height:${Math.max(m.entra / max * 110, 2)}px"></i><i class="c-ex" style="height:${Math.max(m.sai / max * 110, 2)}px"></i></div><span>${esc(mesNome(m.mes).slice(0, 3))}</span><span class="num ${cor(m.entra - m.sai)}">${m.entra < m.sai ? '−' : '+'}${k(Math.abs(m.entra - m.sai))}</span></div>`).join('')}</div></section>`;
    const det = (m) => abre(`fluxo-${m.mes}`, '', { t: mesLongo(m.mes) + (aberto && m === ult ? ' (aberto)' : ''), v: sinal(m.entra - m.sai), cor: `b ${cor(m.entra - m.sai)}` },
      `<div class="kv in">${linha(m.prev ? 'Salário previsto' : 'Salário e adicionais', `+${brl0(m.salario)}`)}${m.extra ? linha('Renda extra', `+${brl0(m.extra)}`) : ''}${m.outras ? linha('Outros recebimentos', `+${brl0(m.outras)}`) : ''}
      ${linha(m.prev ? 'Fatura prevista' : 'Fatura paga', `−${brl0(m.fatura)}`)}${linha('Pix, débito e boleto', `−${brl0(m.conta)}`)}<hr>${linha(m.entra < m.sai ? 'Faltou' : 'Sobrou', sinal(m.entra - m.sai), cor(m.entra - m.sai))}
      ${m.divida ? linha('Amortização do consignado', `−${brl0(m.divida)}`) : ''}</div>`);
    h += `<h2>Realizado</h2><div class="list">${[...reais].reverse().map(det).join('')}</div>`;
    if (prev.length) h += `<h2>Previsto</h2><div class="list">${prev.map(det).join('')}</div>`;
    return h + `<p class="note">Conta o dia em que o dinheiro entra ou sai da conta: a compra no cartão aparece quando a fatura é paga. As parcelas dos consignados já saem da folha. Resgates, aplicações, transferências entre suas contas e pagamentos do seu pai não entram. O extrato começa em ${esc(mesLongo(reais[0].mes))}.</p>`;
  }

  // ---------- calendário ----------
  const nDias = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
  const no = (ym, d) => `${ym}-${String(Math.min(d, nDias(ym))).padStart(2, '0')}`;
  const util = (ym) => { for (let d = 1; ; d++) { const s = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, d).getDay(); if (s % 6 && !(d === 1 && ym.endsWith('-01'))) return no(ym, d); } };
  // tipo: entra, sai (da conta), cartao (cobrado na fatura), rdb. `feito` = já apareceu no extrato.
  function eventos(D, ym) {
    const E = [], atual = D.gastos.mes, c = D.cartao, cx = D.futuros?.caixa?.meses.find((m) => m.mes === ym);
    for (const x of D.recorrentes.itens) {
      const tipo = x.cartao ? 'cartao' : 'sai', vem = x.vence?.slice(0, 7) === ym;
      if (ym === atual && x.esteMes) E.push({ data: x.ultimo.data, nome: x.nome, valor: x.ultimo.valor, tipo, feito: true });
      else if (vem) E.push({ data: x.vence, nome: x.nome, valor: x.valor, tipo });
      else if (ym === atual && x.vence && x.vence > no(atual, 31)) continue; // a conta deste ciclo já tem vencimento no mês que vem
      else E.push({ data: no(ym, x.dia), nome: x.nome, valor: x.valor, tipo, aprox: true });
    }
    if (c.aPagar?.vence.slice(0, 7) === ym) E.push({ data: c.aPagar.vence, nome: 'Fatura do cartão', valor: c.aPagar.total - c.aPagar.pago, tipo: 'sai', feito: c.aPagar.total - c.aPagar.pago < 1 });
    else if (c.vence && ym === c.aberta.mes) E.push({ data: c.vence, nome: 'Fatura do cartão', valor: cx?.fatura ?? c.aberta.total, tipo: 'sai', aprox: true });
    else if (c.vence && ym > c.aberta.mes && cx) E.push({ data: no(ym, +c.vence.slice(8)), nome: 'Fatura do cartão', valor: cx.fatura, tipo: 'sai', aprox: true });
    if (cx) { const p = D.previsao?.mes === ym && D.previsao.credito; E.push({ data: p || util(ym), nome: 'Salário', valor: cx.salario, tipo: 'entra', aprox: !p }); }
    for (const m of D.metas) for (const r of m.rdbs || []) if (r.vence?.slice(0, 7) === ym) E.push({ data: r.vence, nome: `${r.nome} vence`, valor: r.bruto, tipo: 'rdb' });
    for (const p of (D.fluxo || []).find((m) => m.mes === ym)?.datas || []) if (!E.some((e) => e.feito && e.nome === p.nome && e.tipo === 'sai')) E.push({ ...p, feito: true });
    return E.sort((a, b) => a.data.localeCompare(b.data));
  }
  const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const linhaEv = (e) => { const atrasado = !e.feito && e.tipo !== 'rdb' && e.data < hojeISO();
    const s = e.tipo === 'rdb' ? 'valor de hoje' : e.feito ? ({ cartao: 'cobrado no cartão', entra: 'recebido' }[e.tipo] || 'pago') : atrasado ? 'ainda não apareceu no extrato' : [e.tipo === 'cartao' ? 'no cartão' : '', e.aprox ? 'previsto' : e.tipo === 'entra' ? 'confirmado' : 'vencimento'].filter(Boolean).join(' · ');
    return `<div class="row"><span class="dt num"><b>${+e.data.slice(8)}</b>${esc(mesNome(e.data).slice(0, 3))}</span><div class="grow"><p class="t">${esc(e.nome)}</p><p class="d${atrasado ? ' t-at' : ''}">${s}</p></div><span class="pto p-${e.tipo}${e.feito ? ' feito' : ''}"></span><div class="val num${e.tipo === 'entra' ? ' pos' : ''}">${e.tipo === 'entra' ? '+' : ''}${brl(e.valor)}</div></div>`; };
  function limites(D) { const M = D.futuros?.caixa?.meses; return [D.gastos.mes, M?.length ? M[M.length - 1].mes : somaMes(D.gastos.mes, 3)]; }
  function calendario(D, ym, sel) {
    const E = eventos(D, ym), [a, z] = limites(D), hoje = hojeISO(), pad = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).getDay();
    const falta = E.filter((e) => e.tipo === 'sai' && !e.feito).reduce((s, e) => s + e.valor, 0), dias = Array.from({ length: nDias(ym) }, (_, i) => no(ym, i + 1));
    const ev = (D.futuros?.eventuais || []).filter((e) => e.mes === ym), L = sel ? E.filter((e) => e.data === sel) : E;
    return `<section class="card"><div class="ct mes"><button class="tb" data-cal="${somaMes(ym, -1)}" ${ym <= a ? 'disabled' : ''} aria-label="Mês anterior">‹</button><h3>${esc(mesLongo(ym))}</h3><button class="tb" data-cal="${somaMes(ym, 1)}" ${ym >= z ? 'disabled' : ''} aria-label="Próximo mês">›</button></div>
      <div class="cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x) => `<span class="k" aria-hidden="true">${x}</span>`).join('')}${'<span></span>'.repeat(pad)}
      ${dias.map((d) => { const X = E.filter((e) => e.data === d); return `<button data-dia="${d}" ${X.length ? '' : 'disabled'} aria-pressed="${d === sel}" class="${d === hoje ? 'hoje' : ''}" aria-label="${+d.slice(8)} de ${esc(mesSo(ym))}${X.length ? `: ${esc(X.map((e) => e.nome).join(', '))}` : ''}">${+d.slice(8)}<span>${[...new Set(X.map((e) => e.tipo))].map((t) => `<i class="pto p-${t}${X.filter((e) => e.tipo === t).every((e) => e.feito) ? ' feito' : ''}"></i>`).join('')}</span></button>`; }).join('')}</div>
      <p class="leg"><span><i class="pto p-sai"></i>sai da conta</span><span><i class="pto p-cartao"></i>no cartão</span><span><i class="pto p-entra"></i>entra</span><span><i class="pto p-rdb"></i>RDB</span></p></section>
      <h2 class="h2l">${sel ? `Dia ${+sel.slice(8)}` : falta ? `Ainda sai da conta: ${brl0(falta)}` : 'Contas do mês'}${sel ? `<button class="lk" data-dia="">Ver o mês</button>` : ''}</h2>
      <div class="list">${L.map(linhaEv).join('') || '<p class="empty">Nada neste mês.</p>'}</div>
      ${ev.map((e) => `<p class="note">${esc(e.nome)}: ${brl0(e.valor)} neste mês, ainda sem data.</p>`).join('')}
      <p class="note">Os dias previstos seguem a última cobrança. A soma não inclui o que vai no cartão, porque já está na fatura. A fatura prevista inclui compras que ainda devem acontecer.</p>`;
  }
  function proximas(D) {
    const hoje = hojeISO(), m = D.gastos.mes, L = [m, somaMes(m)].flatMap((x) => eventos(D, x)).filter((e) => !e.feito && e.data >= hoje && (e.tipo === 'sai' || e.tipo === 'entra')).slice(0, 4);
    return L.length ? `<section class="card flush"><div class="ct"><h3>Próximas datas</h3><button class="lk" data-an="cal">Calendário</button></div>${L.map(linhaEv).join('')}</section>` : '';
  }
  return { patrimonio, fluxo, calendario, proximas };
}
