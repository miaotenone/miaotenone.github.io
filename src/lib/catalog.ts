import { statSync } from 'node:fs';
import type { CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>['data'] & { body: string };
export type Project = {
  id: string;
  title: string;
  summary: string;
  tag: string;
  cover: string;
  postId: string;
};

function indexById<T extends { id: string; cover: string }>(items: T[]): Map<string, T> {
  const index = new Map<string, T>();
  for (const item of items) {
    const { id, cover } = item;
    if (!id || !/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid ID: ${id}`);
    if (index.has(id)) throw new Error(`Duplicate ID: ${id}`);
    if (!cover || !/^[a-z0-9-]+$/.test(cover) ||
        !statSync(`public/covers/${cover}.webp`, { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing cover for ${id}: ${cover}`);
    }
    index.set(id, item);
  }
  return index;
}

export function catalog(posts: Post[], projects: Project[]): Map<string, Post> {
  const byId = indexById(posts);
  for (const { id, postId } of indexById(projects).values()) {
    if (!byId.has(postId)) throw new Error(`Project ${id} references missing post: ${postId}`);
  }
  return byId;
}
