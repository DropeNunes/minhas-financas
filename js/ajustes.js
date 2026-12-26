// Categorias escolhidas no app. Refaz a mesma conta do scripts/build.py (repo de dados) para a mudança aparecer na hora.
// ajustes = { tx: { idDoLancamento: balde }, regras: { estabelecimento: balde } }; tx vale mais que regra, regra mais que o automático.
// "Entradas" = dinheiro recebido de terceiros: só conta quando abate uma categoria (ex.: divisão dos streamings).
export const ENTRADAS = 'Entradas';
const r2 = (v) => Math.round(v * 100) / 100 + 0; // + 0 evita "-0"
const soma = (L) => r2(-L.reduce((s, i) => s + i.valor, 0));

export const itensDoMes = (g) => [...g.baldes.flatMap((b) => b.itens || []), ...(g.entradas || [])].filter((i) => i.id && i.auto);
export const mesesDe = (D) => [...(D.gastosMeses || []), D.gastosAnterior, D.gastos]; // do mais antigo ao atual
export const acharItem = (D, id) => mesesDe(D).flatMap(itensDoMes).find((i) => i.id === id);
export const destinos = (D) => D.gastos.baldes.map((b) => b.balde);

export function destino(D, aj, i) {
  const ok = [...destinos(D), ENTRADAS], atual = (b) => D.antigos?.[b] || b; // nomes antigos viram os novos
  const t = atual(aj.tx?.[i.id]), r = atual(aj.regras?.[i.chave]);
  if (ok.includes(t)) return { balde: t, por: 'tx' };
  if (ok.includes(r)) return { balde: r, por: 'regra' };
  return { balde: i.auto, por: 'auto' };
}

export function aplicar(D, aj) {
  if (!itensDoMes(D.gastos).length && !itensDoMes(D.gastosAnterior).length) return D; // dados de antes desta versão
  const onde = {};
  for (const g of mesesDe(D)) {
    const grupos = {}, semCat = [];
    for (const i of itensDoMes(g)) {
      const d = destino(D, aj, i);
      onde[i.id] = d.balde; (grupos[d.balde] ||= []).push(i);
      if (i.semCat && d.por === 'auto') semCat.push(i);
    }
    const ord = (L) => L.sort((a, b) => b.data.localeCompare(a.data));
    for (const b of g.baldes) {
      b.itens = ord(grupos[b.balde] || []); b.real = soma(b.itens);
      const p = b.meta ? b.real / b.meta : (b.real > 0 ? 1 : 0);
      b.pct = Math.round(p * 1000) / 1000; b.status = b.meta == null ? 'semmeta' : p > 1 ? 'estourou' : p >= .8 ? 'atencao' : 'ok';
    }
    g.entradas = ord(grupos[ENTRADAS] || []);
    g.total = r2(g.baldes.reduce((s, b) => s + b.real, 0));
    g.naoIdentificados = semCat;
  }
  const g = D.gastos;
  const lin = g.baldes.filter((b) => g.lineares.includes(b.balde)).reduce((s, b) => s + soma(b.itens.filter((i) => !i.avulso)), 0); // seguro e IPVA não se repetem no resto do mês
  g.projecao = r2(g.total + (g.diaRef < g.diasMes ? lin / g.diaRef * (g.diasMes - g.diaRef) : 0));
  D.resumo.gastoMes = g.total; D.resumo.projecaoMes = g.projecao;
  for (const i of D.cartao.aberta.itens) if (onde[i.id]) i.balde = onde[i.id];
  const outros = D.alertas.filter((a) => !a.tipo), novos = [];
  for (const b of g.baldes) {
    if (b.status === 'estourou') novos.push({ tipo: 'balde', nivel: 'vermelho', texto: `${b.balde}: estourou (R$ ${Math.round(b.real)} de R$ ${Math.round(b.meta)})` });
    else if (b.status === 'atencao') novos.push({ tipo: 'balde', nivel: 'laranja', texto: `${b.balde}: ${Math.round(b.pct * 100)}% da meta` });
  }
  if (g.naoIdentificados.length) outros.push({ tipo: 'semcat', nivel: 'cinza', texto: `${g.naoIdentificados.length} lançamento(s) sem categoria este mês` });
  D.alertas = [...novos, ...outros];
  return D;
}

// Devolve um ajustes novo com a escolha feita (balde null = voltar ao automático).
export function escolher(aj, i, balde, todos) {
  const n = { ...aj, tx: { ...aj.tx }, regras: { ...aj.regras } };
  delete n.tx[i.id];
  if (balde == null) delete n.regras[i.chave];
  else if (todos) n.regras[i.chave] = balde;
  else n.tx[i.id] = balde;
  return n;
}
