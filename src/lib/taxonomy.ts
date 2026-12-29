import { z } from 'astro/zod';
import { categories } from './routes.ts';

export const category = z.enum([...Object.values(categories), '文档']);
export const tag = z.string().regex(/^[\p{L}\p{N}_-]+$/u, '标签只能包含文字、数字、下划线和短横线');
