import { readFileSync } from 'node:fs';
import type { Post } from '../src/lib/catalog';

export function publishedPosts(): Post[] {
  return JSON.parse(readFileSync('dist/search.json', 'utf8')).posts;
}

export function publishedPost(id: string): Post {
  const post = publishedPosts().find((entry) => entry.id === id);
  if (!post) throw new Error(`Missing published article: ${id}`);
  return post;
}
