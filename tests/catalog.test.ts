import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { catalog, type Post, type Project } from '../src/lib/catalog.ts';

// Legacy headings, paragraphs and fenced code, joined with blank lines.
const hashes = {
  'island-guide': '831c02216a1cdc81f4e06af129b049b00ef2a72d06287b1eb507ff4dc0ef2c62',
  'six-minutes': '7935f2ef1dc429fa69550f64dcd20fbfcd039942eed368f162ae02fc8bc166fb',
  'star-canvas': '9c4e31237fad7ea32c77d98571035b450becde83ef22fb58bec29b0262c90037',
  'last-train': 'a34b31c8f3b12ce30ca8645b23d975c1410f1c5dd88772d4437e817f745d50f6',
  'photo-library': 'a244a1d470e774280cafd18f2779845a93fc754a72b197a094694267f5079a1f',
  'lakeside': 'def7ef4da9cbea9499c6dd2a73a89b85736b281ed911d8eee0775c732a1980ae',
  'family-movies': '8a460becba724690649a801fea6f1e013afcfc993b59c84ce4a99f8e787ebaa0',
  'first-widget': 'a1e6ee62843b2238628d1bda5a62c185d70a59665923880e6529cc85b343f603',
  'video-reference': '0eb7b2d3dd2bf7bf18796cf266d6219d612d15af2748756056284908aa757b75',
  'backup-check': '63526f36603fea3de2b4bf94bcb47fbb351fbe12b0a562c302ad630e6736ee2b',
};

const posts: Post[] = globSync('src/content/*/*/index.md').map(path => {
  const [, frontmatter, body] = readFileSync(path, 'utf8').replaceAll('\r\n', '\n').split(/^---$/m);
  return { ...parse(frontmatter), body: body.trim() };
});
const projects: Project[] = JSON.parse(readFileSync('src/content/projects.json', 'utf8'));

test('preserves the ten original Markdown bodies by stable ID', () => {
  const byId = catalog(posts, projects);
  for (const [id, hash] of Object.entries(hashes)) {
    assert.equal(createHash('sha256').update(byId.get(id)!.body).digest('hex'), hash, id);
  }
});

test('inserting an article preserves project targets', () => {
  const extra = { ...posts[0], id: 'extra', title: '新文章' };
  assert.equal(catalog([extra,...posts],projects).get('star-canvas')?.title,'给博客装上一片会呼吸的星空');
  assert.deepEqual(Object.fromEntries(projects.map(p => [p.title, p.postId])), {
    星轨画布: 'star-canvas', 家庭影像库: 'photo-library', 每日一句: 'first-widget',
  });
});

test('rejects duplicate and blank IDs in both collections', () => {
  assert.throws(() => catalog([...posts, posts[0]], projects), /duplicate/i);
  assert.throws(() => catalog(posts, [...projects, projects[0]]), /duplicate/i);
  assert.throws(() => catalog([{ ...posts[0], id: ' ' }], []), /id/i);
  assert.throws(() => catalog(posts, [{ ...projects[0], id: '' }]), /id/i);
});

test('rejects absent cover keys and missing assets', () => {
  for (const cover of ['', 'nonexistent']) {
    assert.throws(() => catalog([{ ...posts[0], cover }], []), /cover/i);
    assert.throws(() => catalog(posts, [{ ...projects[0], cover }]), /cover/i);
  }
});

test('rejects dangling project links', () => {
  assert.throws(() => catalog(posts, [{ ...projects[0], postId: 'unknown' }]), /unknown/);
});
