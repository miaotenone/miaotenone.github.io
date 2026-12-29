export function siteUrl(path: string): string {
  return import.meta.env.BASE_URL.replace(/\/?$/, '/') + path.replace(/^\/+/, '');
}

export const categories = { tech: '技术笔记', life: '生活随笔', build: '折腾记录' };

export function postPath(post: { category: string; id: string }) {
  return `${post.category === '文档' ? 'docs' : 'blog'}/${post.id}/`;
}

export function legacyRoute(url: URL): string | null {
  const hash = url.hash.slice(1);
  if (hash === 'island' || (!hash && url.searchParams.has('walk'))) return siteUrl('island/' + url.search);
  if (hash === 'home') return siteUrl('');
  if (['blog', 'archive', 'docs', 'projects', 'album'].includes(hash)) return siteUrl(hash + '/');
  if (Object.hasOwn(categories, hash)) return siteUrl(`category/${hash}/`);
  if (!/^(post|tag)\//.test(hash)) return null;
  // The landing page publishes the valid legacy destinations from the collection.
  const routes = JSON.parse(document.querySelector<HTMLElement>('[data-routes]')?.dataset.routes || '{}');
  try {
    return siteUrl(routes[decodeURIComponent(hash)] ?? 'missing/');
  } catch {
    return siteUrl('missing/');
  }
}
