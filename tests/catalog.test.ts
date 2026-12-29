import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { catalog, type Post, type Project } from '../src/lib/catalog.ts';
import { category, tag } from '../src/lib/taxonomy.ts';

test('article categories match available routes', () => {
  for (const name of ['技术笔记', '生活随笔', '折腾记录', '文档']) assert.equal(category.parse(name), name);
  assert.throws(() => category.parse('技术随笔'), /技术笔记/);
});

test('tag names are single, unambiguous path segments', () => {
  for (const name of ['旅行', 'FFmpeg', '前端_2026-01']) assert.equal(tag.parse(name), name);
  for (const name of ['', '.', '..', '../blog', 'a/b', 'a\\b', 'a?b', '#', '%2F', ' ', 'a\n']) {
    assert.throws(() => tag.parse(name), /标签/, JSON.stringify(name));
  }
});

const post: Post = {
  id: 'notes', title: '笔记', category: '技术笔记', date: '2026-01-01',
  tags: [], cover: 'orbit', summary: '绘制星空', body: '正文',
};
const project: Project = {
  id: 'canvas', title: '画布', tag: 'Canvas', cover: 'orbit', summary: '星空', postId: 'notes',
};

test('published posts and projects have valid covers, unique IDs and resolvable links', () => {
  const posts: Post[] = globSync('src/content/{blog,docs}/**/*.md').map(path => {
    const source = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
    const header = /^---\n([\s\S]*?)\n---$/m.exec(source);
    assert.ok(header, path);
    const body = source.slice(header[0].length).trim();
    assert.ok(body, `Empty article: ${path}`);
    return { ...parse(header[1]), body };
  });
  const projects: Project[] = JSON.parse(readFileSync('src/content/projects.json', 'utf8'));
  assert.ok(posts.length);
  const byId = catalog(posts, projects);
  for (const { id, postId } of projects) assert.equal(byId.get(postId)?.id, postId, id);
});

test('inserting an article preserves project targets', () => {
  const extra = { ...post, id: 'extra', title: '新文章' };
  for (const posts of [[post], [extra, post]]) {
    assert.equal(catalog(posts, [project]).get(project.postId)?.title, '笔记');
  }
});

test('rejects duplicate and blank IDs in both collections', () => {
  assert.throws(() => catalog([post, post], []), /duplicate/i);
  assert.throws(() => catalog([post], [project, project]), /duplicate/i);
  assert.throws(() => catalog([{ ...post, id: ' ' }], []), /id/i);
  assert.throws(() => catalog([post], [{ ...project, id: '' }]), /id/i);
});

test('rejects absent cover keys and missing assets', () => {
  for (const cover of ['', 'nonexistent']) {
    assert.throws(() => catalog([{ ...post, cover }], []), /cover/i);
    assert.throws(() => catalog([post], [{ ...project, cover }]), /cover/i);
  }
});

test('rejects dangling project links', () => {
  assert.throws(() => catalog([post], [{ ...project, postId: 'unknown' }]), /unknown/);
});
