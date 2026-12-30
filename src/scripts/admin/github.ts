import { github } from '@/data/site';
import { collection, decodeSource, encodeSource, type DocumentFile } from './document';

type TreeItem = { path: string; type: string; mode: string };
type Content = { type: string; path: string; sha: string; encoding: string; content: string };
type SaveResult = { content: { sha: string }; commit: { sha: string } };

export class VersionConflict extends Error {
  constructor() {
    super('远端文档有变化。请先比较两个版本，本地草稿已保留。');
  }
}

export function repositoryClient(repository: string) {
  const api = 'https://api.github.com/repos/' + repository;
  const branch = 'main';
  let token = '';

  async function request<T>(endpoint: string, body?: object, key = token): Promise<T> {
    const headers = new Headers({ Accept: 'application/vnd.github+json' });
    if (key) headers.set('Authorization', 'Bearer ' + key);
    if (body) headers.set('Content-Type', 'application/json');
    let response: Response;
    try {
      response = await fetch(endpoint === '/user' ? 'https://api.github.com/user' : api + endpoint, {
        method: body ? 'PUT' : 'GET', headers, redirect: 'error', credentials: 'omit',
        cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000),
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new Error(body ? '未收到 GitHub 的确认，请先刷新远端核对提交。' : '无法连接 GitHub，请检查网络后重试。');
    }
    if (response.status === 401) throw new Error('GitHub 令牌无效或已过期，请在登录页更新令牌。');
    if (response.status === 403 || response.status === 429) {
      if (response.headers.get('x-ratelimit-remaining') === '0' || response.status === 429)
        throw new Error('GitHub 请求达到限额，请连接账号或稍后重试。');
      throw new Error('GitHub 拒绝访问，请检查仓库授权、Contents 读写权限和分支规则。');
    }
    if (response.status === 404) throw new Error('在 main 上找不到该文件或无访问权限，请刷新目录。');
    if (response.status === 409) throw new VersionConflict();
    if (response.status === 422)
      throw new Error('提交被拒绝，请刷新目录，检查文件重名、版本和分支规则。');
    if (!response.ok) throw new Error(`GitHub 请求失败（${response.status}），请稍后重试。`);
    return response.json();
  }

  function contents(path: string) {
    collection(path);
    return '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  }

  return {
    async connect(key: string) {
      if (!key.trim() || /\s/.test(key.trim())) throw new Error('请输入有效的 GitHub 令牌。');
      const user = await request<{ id: number; login: string }>('/user', undefined, key.trim());
      if (user.id !== github.ownerId || user.login.toLowerCase() !== github.username.toLowerCase())
        throw new Error('仅允许站点所有者 ' + github.username + ' 登录，请检查当前 GitHub 账号。');
      const info = await request<{ permissions?: { admin?: boolean; push?: boolean } }>('', undefined, key.trim());
      if (!info.permissions?.admin || !info.permissions.push)
        throw new Error('仅站点仓库管理员可以绑定本机，请核对 GitHub 账号和仓库权限。');
      token = key.trim();
      return user.login;
    },
    disconnect() { token = ''; },
    get connected() { return Boolean(token); },
    async list() {
      const result = await request<{ tree: TreeItem[]; truncated: boolean }>(`/git/trees/${branch}?recursive=1`);
      if (result.truncated) throw new Error('GitHub 返回了不完整的目录，请稍后重试。');
      return result.tree.filter((item) => {
        if (item.type !== 'blob' || !item.mode.startsWith('100')) return false;
        try { collection(item.path); return true; } catch { return false; }
      }).map((item) => item.path);
    },
    async read(path: string): Promise<DocumentFile> {
      const file = await request<Content>(contents(path) + '?ref=' + branch);
      if (file.type !== 'file' || file.path !== path || !file.sha || file.encoding !== 'base64')
        throw new Error('无法读取此文件，请检查文件格式和大小。');
      const source = decodeSource(file.content);
      return { path, source, original: source, sha: file.sha };
    },
    async push(file: DocumentFile, message: string) {
      if (!token) throw new Error('请先连接 GitHub。');
      if (!file.sha && !file.path.endsWith('.md')) throw new Error('新文档仅支持 .md 格式。');
      const result = await request<SaveResult>(contents(file.path), {
        message, branch, content: encodeSource(file.source), ...(file.sha ? { sha: file.sha } : {}),
      });
      return { sha: result.content.sha, commit: result.commit.sha };
    },
  };
}
