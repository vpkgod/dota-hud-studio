import assert from 'node:assert/strict';
import test from 'node:test';
import { createStore } from '../../docs/js/store.js';

test('обработка картинки отменяется отдельно от её загрузки, даже при быстрых нажатиях', () => {
  const store = createStore({ medal: null }, { medal: null });
  const uploaded = { id: 'a'.repeat(16), fit: 'stretch', opacity: 1 };
  const shaped = { ...uploaded, id: 'b'.repeat(16) };
  store.set('medal', uploaded);
  store.set('medal', shaped);
  store.undo();
  assert.deepEqual(store.get().medal, uploaded);
  store.undo();
  assert.equal(store.get().medal, null);
  store.redo();
  assert.deepEqual(store.get().medal, uploaded);
  store.redo();
  assert.deepEqual(store.get().medal, shaped);
});
