import { github } from './src/data/site.ts';

/** 站点域名和路径前缀都来自这里。站内链接、订阅和索引统一使用它们。 */
export function getDeployment(env = process.env) {
  const [owner, name] = (env.GITHUB_REPOSITORY || '').split('/');
  const username = owner || github.username;
  const ownerSite = `${username.toLowerCase()}.github.io`;
  const repository = name || github.repository || ownerSite;
  const path = repository.toLowerCase() === ownerSite ? '/' : `/${repository}/`;
  const url = new URL(env.SITE_URL || `https://${ownerSite}${path}`);
  if (!['https:', 'http:'].includes(url.protocol) || url.search || url.hash) {
    throw new Error('SITE_URL 需要是完整的 HTTP(S) 站点地址，且不含查询参数或片段。');
  }
  const base = url.pathname.replace(/\/?$/, '/');
  return { site: url.origin, base, home: url.origin + base };
}
