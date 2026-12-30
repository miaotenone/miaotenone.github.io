import { icon, icons } from './icons';
import { recordDeck } from './deck';
import { mountCamera } from './camera';

declare function startIsland(options: {
  base: string;
  asset: string;
  signal: AbortSignal;
  icon: typeof icon;
  icons: typeof icons;
  recordDeck: typeof recordDeck;
  mountCamera: typeof mountCamera;
  islandData: object;
}): Promise<void>;

// Classic scripts share a global scope for the lifetime of the island document.
export async function mountIsland(base: string): Promise<() => void> {
  base = base.replace(/\/?$/, '/');
  const asset = base + 'assets/island/';
  const controller = new AbortController();
  const { signal } = controller;
  const dispose = () => controller.abort();
  window.addEventListener('pagehide', dispose, { once: true });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && signal.aborted) location.reload();
  });
  const islandData = JSON.parse(document.body.dataset.island!);
  for (const post of islandData.entries) {
    const template = document.getElementById('post-' + post.id) as HTMLTemplateElement;
    post.body = template.content.textContent;
  }
  islandData.coverUrl = (name: string) => {
    const scene = /^(home-[123]|cove-[234]|loft-[1234])$/.test(name);
    return (scene ? asset : base + 'covers/') + name + '.webp';
  };
  try {
    const scripts = ['fish-friend', 'island-days', 'seabreeze', 'record-deck', 'airmail'];
    await Promise.all(scripts.map(name =>
      new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.async = false; // Fetch together, execute in document order.
        script.src = asset + name + '.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(script.src));
        document.head.append(script);
      })
    ));
    if (!signal.aborted) await startIsland({ base, asset, signal, icon, icons, recordDeck, islandData, mountCamera });
  } catch (error) {
    if (signal.aborted) return dispose;
    console.warn(error);
    dispose();
    document.body.classList.remove('loading');
    document.body.classList.add('still');
    const plate = document.querySelector<HTMLImageElement>('#plate')!;
    plate.src = islandData.coverUrl('cove-1');
    plate.hidden = false;
    document.querySelector<HTMLButtonElement>('#open')!.onclick = () => location.assign(base);
  }
  return dispose;
}
