import { describe, it, expect } from 'vitest';
import { Indexer, createIndexer } from '../src/indexer.js';

describe('Indexer', () => {
  it('generates sequential indices', () => {
    const idx = new Indexer();
    expect(idx.next()).toBe('a0');
    expect(idx.next()).toBe('a1');
    expect(idx.next()).toBe('a2');
  });

  it('generates batch of indices', () => {
    const idx = new Indexer();
    const batch = idx.batch(3);
    expect(batch).toEqual(['a0', 'a1', 'a2']);
    expect(idx.next()).toBe('a3');
  });

  it('rolls over to next prefix after exhausting chars', () => {
    const idx = new Indexer();
    // Exhaust 62 chars (0-9, A-Z, a-z)
    for (let i = 0; i < 62; i++) {
      idx.next();
    }
    // Should now be on prefix 'b'
    expect(idx.next()).toBe('b0');
  });

  it('createIndexer returns functional indexer', () => {
    const idx = createIndexer();
    expect(idx.next()).toBe('a0');
  });
});
