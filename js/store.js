// Les données restent dans le navigateur du téléphone (IndexedDB). Rien n'est envoyé.
import { blank, clean } from './core.js';
let base;
const open = () => base ??= new Promise((ok, no) => {
  const q = indexedDB.open('quart-heures', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('kv');
  q.onsuccess = () => { q.result.onclose = () => { base = null; }; ok(q.result); };
  q.onerror = () => { base = null; no(q.error); };
});
export async function load() {
  const d = await open();
  return new Promise((ok, no) => { const q = d.transaction('kv').objectStore('kv').get('state'); q.onsuccess = () => ok(clean(q.result) || blank()); q.onerror = () => no(q.error); });
}
export async function save(S) {
  const d = await open(), copy = structuredClone(S);
  return new Promise((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(copy, 'state'); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
}
