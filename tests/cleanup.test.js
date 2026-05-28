import { describe, it, expect, afterEach } from 'vitest';
import { writeFileSync, existsSync, unlinkSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import {
  trackFile,
  completeFile,
  removePendingFiles,
  createBuildTimeout,
  checkAbort,
  withBuildGuard,
} from '../src/cleanup.js';

describe('cleanup', () => {
  const tempFiles = [];
  const makeTmpPath = () => {
    const p = join(tmpdir(), `cleanup-test-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`);
    tempFiles.push(p);
    return p;
  };

  afterEach(() => {
    for (const f of tempFiles) {
      try { if (existsSync(f)) unlinkSync(f); } catch {}
    }
    tempFiles.length = 0;
    removePendingFiles();
  });

  describe('trackFile / completeFile / removePendingFiles', () => {
    it('removes tracked files that were not completed', () => {
      const f = makeTmpPath();
      writeFileSync(f, 'partial', 'utf-8');
      trackFile(f);
      expect(existsSync(f)).toBe(true);
      removePendingFiles();
      expect(existsSync(f)).toBe(false);
    });

    it('does not remove files that were completed', () => {
      const f = makeTmpPath();
      writeFileSync(f, 'done', 'utf-8');
      trackFile(f);
      completeFile(f);
      removePendingFiles();
      expect(existsSync(f)).toBe(true);
    });

    it('handles non-existent tracked files gracefully', () => {
      const f = makeTmpPath(); // never written
      trackFile(f);
      expect(() => removePendingFiles()).not.toThrow();
    });
  });

  describe('createBuildTimeout', () => {
    it('returns an unaborted signal by default', () => {
      const { signal, cleanup } = createBuildTimeout(5000);
      expect(signal.aborted).toBe(false);
      cleanup();
    });

    it('returns no signal when timeout is 0', () => {
      const { signal, cleanup } = createBuildTimeout(0);
      expect(signal).toBeUndefined();
      cleanup();
    });

    it('aborts after the timeout expires', async () => {
      const { signal, cleanup } = createBuildTimeout(50);
      await new Promise(r => setTimeout(r, 100));
      expect(signal.aborted).toBe(true);
      cleanup();
    });

    it('does not abort if cleaned up before timeout', async () => {
      const { signal, cleanup } = createBuildTimeout(200);
      cleanup();
      await new Promise(r => setTimeout(r, 50));
      expect(signal.aborted).toBe(false);
    });
  });

  describe('checkAbort', () => {
    it('does nothing when signal is undefined', () => {
      expect(() => checkAbort(undefined)).not.toThrow();
    });

    it('does nothing when signal is not aborted', () => {
      const controller = new AbortController();
      expect(() => checkAbort(controller.signal)).not.toThrow();
    });

    it('throws when signal is aborted', () => {
      const controller = new AbortController();
      controller.abort(new Error('cancelled'));
      expect(() => checkAbort(controller.signal)).toThrow('cancelled');
    });
  });

  describe('withBuildGuard', () => {
    it('returns the function result on success', () => {
      const result = withBuildGuard(() => 42, { timeout: 0 });
      expect(result).toBe(42);
    });

    it('passes an abort signal to the function', () => {
      let receivedSignal;
      withBuildGuard((signal) => { receivedSignal = signal; }, { timeout: 5000 });
      expect(receivedSignal).toBeDefined();
      expect(receivedSignal.aborted).toBe(false);
    });

    it('cleans up partial file on error', () => {
      const f = makeTmpPath();
      writeFileSync(f, 'partial', 'utf-8');
      expect(existsSync(f)).toBe(true);

      expect(() => {
        withBuildGuard(() => { throw new Error('build failed'); }, {
          timeout: 0,
          outputPath: f,
        });
      }).toThrow('build failed');

      expect(existsSync(f)).toBe(false);
    });

    it('does not clean up file on success', () => {
      const f = makeTmpPath();
      writeFileSync(f, 'complete', 'utf-8');

      withBuildGuard(() => 'ok', { timeout: 0, outputPath: f });

      expect(existsSync(f)).toBe(true);
    });
  });

  describe('routing segment guard', () => {
    it('routeAroundObstacles respects MAX_SEGMENTS limit', async () => {
      // Import the actual routing function
      const { routeAroundObstacles } = await import('../src/layout.js');

      // Create a pathological case with many overlapping obstacles
      const nodePositions = new Map();
      for (let i = 0; i < 50; i++) {
        nodePositions.set(`n${i}`, {
          x: 100 + i * 5, y: 100, width: 80, height: 40,
        });
      }

      const points = [[100, 0], [100, 300]];
      const result = routeAroundObstacles(points, nodePositions, 'src', 'tgt', []);

      // Should produce a finite result, not blow up
      expect(result.length).toBeLessThanOrEqual(202); // MAX_SEGMENTS + start + end
      expect(result.length).toBeGreaterThan(0);
    });
  });
});
