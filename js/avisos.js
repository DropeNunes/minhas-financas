// Notificações: inscreve este aparelho no push do navegador e guarda a inscrição no push.json do repositório de dados.
// Quem envia é o GitHub Actions daquele repositório (scripts/notificar.py), toda terça às 8h.
const CHAVE = 'BEtV6w5H_PF3WzFmv-geEJq-IGWT1RYZ-fPU6PUa5dr0L8omXZ7bBBuMmtHFzGsdXLsWSq-tiVwBQ3O5AC5KdVs'; // chave pública: só identifica quem envia
const K_ID = 'mf.push';
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), (c) => c.charCodeAt(0));

export function criarAvisos({ store, lerArquivo, gravarArquivo }) {
  const temPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const id = () => store.get(K_ID);
  const estado = () => !temPush() ? 'sem' : Notification.permission === 'denied' ? 'negado' : id() && Notification.permission === 'granted' ? 'ativo' : 'inativo';
  const pronto = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, n) => setTimeout(() => n(new Error('O app ainda está terminando de instalar. Feche, abra de novo e tente.')), 10000))]);

  // Relê antes de gravar, para não apagar a inscrição de outro aparelho.
  async function salvar(muda) {
    for (let t = 0; ; t++) {
      const { sha, obj } = await lerArquivo('push.json');
      if (muda(obj) === false) return;
      if (await gravarArquivo('push.json', obj, sha, 'aparelho das notificações', t < 2)) return;
    }
  }
  async function inscrever() {
    const reg = await pronto(), s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(CHAVE) });
    const { endpoint, keys } = s.toJSON();
    return { endpoint, keys };
  }
  async function ativar() { // o pedido de permissão precisa ser a primeira coisa depois do toque
    const p = await Notification.requestPermission();
    if (p !== 'granted') throw new Error(p === 'denied' ? 'O iPhone bloqueou. Libere em Ajustes › Notificações › Finanças.' : 'A permissão não foi concedida.');
    const novo = id() || `ap-${Math.random().toString(36).slice(2, 8)}`, s = await inscrever();
    await salvar((o) => { o[novo] = s; });
    store.set(K_ID, novo);
    (await pronto()).showNotification('Notificações ativadas', { body: 'O resumo da semana chega toda terça, às 8h.', icon: 'icons/icon-192.png' });
  }
  async function desativar() {
    const meu = id();
    await salvar((o) => { if (!(meu in o)) return false; delete o[meu]; });
    store.del(K_ID);
    const s = await (await pronto()).pushManager.getSubscription();
    await s?.unsubscribe();
  }
  // O iPhone às vezes troca o endereço da inscrição: ao abrir o app, confere e atualiza.
  async function conferir() {
    if (estado() !== 'ativo') return;
    const s = await inscrever();
    await salvar((o) => { if (o[id()]?.endpoint === s.endpoint) return false; o[id()] = s; });
  }
  return { estado, ativar, desativar, conferir };
}
