/**
 * Fractional index generator for Excalidraw element ordering.
 * Produces indices like: a0, a1, a2, ..., a9, aA, aB, ..., aZ, b0, b1, ...
 */

const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export class Indexer {
  constructor() {
    this.prefix = 'a';
    this.counter = 0;
  }

  next() {
    const index = this.prefix + CHARS[this.counter];
    this.counter++;
    if (this.counter >= CHARS.length) {
      this.counter = 0;
      this.prefix = nextPrefix(this.prefix);
    }
    return index;
  }

  /** Generate n indices at once */
  batch(n) {
    const result = [];
    for (let i = 0; i < n; i++) {
      result.push(this.next());
    }
    return result;
  }
}

function nextPrefix(prefix) {
  const last = prefix.charCodeAt(prefix.length - 1);
  if (last < 122) { // 'z'
    return prefix.slice(0, -1) + String.fromCharCode(last + 1);
  }
  return prefix + '0';
}

export function createIndexer() {
  return new Indexer();
}
