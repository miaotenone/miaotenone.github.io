import album from '../content/album.json';
import type { Post, Project } from './catalog';
import { postPath, siteUrl } from './routes';

type Item = { title: string; summary: string; href: string; text: string };
let index: Promise<Item[]> | undefined;
async function load() {
  const response = await fetch(siteUrl('search.json'));
  if (!response.ok) throw Error('搜索索引加载失败');
  const { posts, projects }: { posts: Post[]; projects: Project[] } = await response.json();
  return [
    ...posts.map((p) => ({
      ...p,
      href: siteUrl(postPath(p)),
      text: [p.category, ...p.tags, p.body].join(' '),
    })),
    ...projects.map((p) => ({ ...p, href: siteUrl(`projects/${p.id}/`), text: p.tag })),
    ...album.map((p) => ({
      ...p,
      title: `${p.place} · ${p.title}`,
      href: siteUrl(`island/?walk&stop=${p.stop}`),
      text: '海岛相册',
    })),
  ];
}
export async function searchItems(value: string) {
  const words = value.trim().toLowerCase().split(/\s+/);
  index ??= load().catch((error) => {
    index = undefined;
    throw error;
  });
  return (await index).filter((p) => {
    const text = [p.title, p.summary, p.text].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
