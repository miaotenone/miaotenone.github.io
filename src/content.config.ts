import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { category, tag } from './lib/taxonomy';

const text = z.string().min(1);
const posts = defineCollection({
  // Keep file keys separate so duplicate frontmatter IDs reach catalog().
  loader: glob({ base: './src/content', pattern: '{blog,docs}/**/*.md', generateId: ({ entry }) => entry }),
  schema: z.object({
    id: text,
    title: text,
    date: z.iso.date(),
    category,
    tags: z.array(tag),
    cover: text,
    summary: text,
  }),
});

export const collections = { posts };
