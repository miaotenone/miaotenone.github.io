import { getCollection } from 'astro:content';
import projects from '../content/projects.json';
import { catalog } from '../lib/catalog';

export async function GET() {
  const entries = await getCollection('posts');
  const posts = entries.map(({ data, body }) => ({ ...data, body: body?.trim() ?? '' }));
  catalog(posts, projects);
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return Response.json({ posts, projects });
}
