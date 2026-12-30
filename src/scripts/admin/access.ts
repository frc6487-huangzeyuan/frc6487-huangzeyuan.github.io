import { repositoryClient } from './github';
import { deriveKey, randomSalt, seal, unseal, type Sealed } from './vault';

const repository = document.body.dataset.repository!;
const github = repositoryClient(repository);
const slot = 'site-editor:v1:' + repository + ':login';
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const methods = el('methods');
const localLogin = el<HTMLButtonElement>('local-login');
const path = new URLSearchParams(location.search).get('file');
// 只向 Pages CMS 传递构建时已收录的公开文章路径，决不转发任意查询参数或本机草稿。
if (path) {
  const library: { path: string; title: string }[] = JSON.parse(document.body.dataset.library!);
  const entry = library.find((item) => item.path === path);
  if (entry) {
    const group = path.startsWith('src/content/guide/') ? 'guide' : path.endsWith('.mdx') ? 'mdx' : 'blog';
    el<HTMLAnchorElement>('github-login').href += '/main/collection/' + group + '/entry/' +
      path.split('/').map(encodeURIComponent).join('/');
    el('entry-title').textContent = '编辑《' + entry.title + '》';
    el('entry-title').hidden = false;
  }
}
const form = el<HTMLFormElement>('auth-form');
const keyInput = el<HTMLInputElement>('access-key');
const password = el<HTMLInputElement>('password');
const confirmation = el<HTMLInputElement>('confirm-password');
const error = el('auth-error');
const submit = el<HTMLButtonElement>('sign-in');
const studio = document.querySelector<HTMLElement>('.studio')!;
type Mode = 'setup' | 'login' | 'update' | 'reset';
type Credentials = { salt: string; sealed: Sealed };
let mode: Mode;
let locked = true;
let saving = false;
let lockTimer = 0;
let waitForDrafts: (() => Promise<void>) | undefined;

function display(next: Mode) {
  methods.hidden = true;
  form.hidden = false;
  mode = next;
  form.reset();
  error.textContent = '';
  const setup = next === 'setup' || next === 'reset';
  keyInput.disabled = el('token-field').hidden = next === 'login';
  keyInput.required = !keyInput.disabled;
  confirmation.disabled = el('confirm-label').hidden = !setup;
  confirmation.required = setup;
  password.autocomplete = setup ? 'new-password' : 'current-password';
  password.placeholder = setup ? '至少 12 位，建议使用独立长密码' : '输入管理员密码';
  el('auth-title').textContent = {
    setup: '绑定管理员设备', login: '管理员登录', update: '更新 GitHub 令牌', reset: '重新绑定设备',
  }[next];
  el('auth-detail').textContent = {
    setup: '首次使用需验证仓库管理员身份。密码用于在此浏览器加密令牌和草稿，以后用密码解锁。',
    login: '输入本机管理员密码解锁。离开前请锁定编辑台。',
    update: '使用原密码和新令牌恢复访问，保留本机草稿。',
    reset: '重新绑定需要再次验证仓库管理员身份。旧密码保护的本机草稿将无法恢复，令牌过期请选择“更新令牌”。',
  }[next];
  submit.textContent = setup ? '验证并绑定' : next === 'login' ? '解锁编辑台' : '验证并更新';
  el('change-token').hidden = el('reset-binding').hidden = next !== 'login';
  el('cancel-setup').hidden = next === 'setup' || next === 'login';
  submit.disabled = false;
}

let bound = false;
try {
  if (localStorage.getItem('site-theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  if (!crypto.subtle) throw new Error();
  bound = Boolean(localStorage.getItem(slot));
  localLogin.disabled = false;
  if (bound) localLogin.querySelector('span')!.textContent = '用管理员密码解锁';
} catch {
  el('lock-error').textContent = '此浏览器无法启用本机加密。请通过 HTTPS 打开本站，并允许本站使用浏览器存储。';
}
if (bound) display('login');
localLogin.onclick = () => {
  display(bound ? 'login' : 'setup');
  (bound ? password : keyInput).focus();
};
el('methods-link').onclick = () => {
  form.reset();
  form.hidden = true;
  methods.hidden = false;
  localLogin.focus();
};
el('editor-theme').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('site-theme', root.dataset.theme); } catch { /* 本页生效 */ }
};
el('change-token').onclick = () => display('update');
el('reset-binding').onclick = () => display('reset');
el('cancel-setup').onclick = () => display('login');

function hideWorkspace() {
  locked = true;
  github.disconnect();
  clearTimeout(lockTimer);
  for (const dialog of document.querySelectorAll('dialog[open]')) (dialog as HTMLDialogElement).close();
  studio.hidden = true;
  el('lock-editor').hidden = true;
  document.body.classList.add('locked');
}

async function lock() {
  if (locked) return;
  hideWorkspace();
  await waitForDrafts?.();
  location.reload();
}
function touch() {
  if (locked) return;
  clearTimeout(lockTimer);
  lockTimer = window.setTimeout(lock, 15 * 60 * 1000);
}
el('lock-editor').onclick = lock;
for (const event of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'])
  document.addEventListener(event, touch, { passive: true });
window.addEventListener('pagehide', () => {
  form.reset();
  hideWorkspace();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
window.addEventListener('storage', (event) => {
  if (event.key === slot || !event.key) void lock();
});

form.onsubmit = async (event) => {
  event.preventDefault();
  if (saving || submit.disabled) return;
  saving = true;
  const controls = form.querySelectorAll('button');
  for (const button of controls) button.disabled = true;
  error.textContent = '';
  const label = submit.textContent;
  submit.textContent = '正在验证…';
  try {
    const setup = mode === 'setup' || mode === 'reset';
    if (setup && (password.value.trim().length < 12 || password.value !== confirmation.value))
      throw new Error('请使用至少 12 位的密码，并确保两次输入一致。');
    if (setup && keyInput.value.trim() === password.value) throw new Error('请设置与 GitHub 令牌不同的独立密码。');
    if (mode === 'reset' && !confirm('确认重新绑定？旧密码保护的本机草稿将无法恢复。')) return;
    const stored: Credentials | null = setup ? null : JSON.parse(localStorage.getItem(slot) || 'null');
    if (!setup && !stored) throw new Error('未找到本机绑定记录，请刷新页面。');
    const salt = stored?.salt || randomSalt();
    const key = await deriveKey(password.value, salt);
    let token = keyInput.value.trim();
    if (stored) {
      try {
        const original = await unseal(key, slot, stored.sealed);
        if (mode === 'login') token = original;
      } catch {
        throw new Error('管理员密码不正确，或本机绑定数据已损坏。');
      }
    }
    const user = await github.connect(token);
    if (mode !== 'login') {
      const sealed = await seal(key, slot, token);
      localStorage.setItem(slot, JSON.stringify({ salt, sealed }));
      bound = true;
      localLogin.querySelector('span')!.textContent = '用管理员密码解锁';
    }
    form.reset();
    const { startEditor } = await import('./editor');
    waitForDrafts = await startEditor(github, key, salt);
    el('gate').hidden = true;
    studio.hidden = false;
    el('lock-editor').hidden = false;
    el('lock-editor').title = '锁定编辑台 · ' + user;
    document.body.classList.remove('locked');
    locked = false;
    touch();
  } catch (e) {
    github.disconnect();
    keyInput.value = password.value = confirmation.value = '';
    error.textContent = e instanceof DOMException ? '无法安全保存本机绑定，请检查浏览器存储设置。' : (e as Error).message;
  } finally {
    submit.textContent = label;
    for (const button of controls) button.disabled = false;
    saving = false;
  }
};
