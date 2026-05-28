/**
 * Process lifecycle management for excalidraw-gen.
 * Handles timeouts, signal cleanup, partial file removal, and graceful shutdown.
 */

import { existsSync, unlinkSync } from 'fs';

/** Tracked partial files that should be removed if the process exits uncleanly. */
const pendingFiles = new Set();

/** Whether cleanup handlers have been installed. */
let installed = false;

/** Active abort controllers for in-flight builds. */
const activeBuildControllers = new Set();

/** Default build timeout in milliseconds (30 seconds). */
export const DEFAULT_BUILD_TIMEOUT_MS = 30_000;

/**
 * Install global process-level cleanup handlers.
 * Safe to call multiple times — only installs once.
 */
export function installProcessHandlers() {
  if (installed) return;
  installed = true;

  const cleanup = (code) => {
    abortAllBuilds();
    removePendingFiles();
    process.exit(code);
  };

  process.on('SIGINT', () => cleanup(130));
  process.on('SIGTERM', () => cleanup(143));

  process.on('uncaughtException', (err) => {
    console.error(`Fatal: ${err.message}`);
    cleanup(1);
  });

  process.on('unhandledRejection', (reason) => {
    console.error(`Unhandled rejection: ${reason}`);
    cleanup(1);
  });
}

/**
 * Track a file path as "in progress" — it will be deleted if the process
 * exits before the file is marked complete.
 */
export function trackFile(filePath) {
  pendingFiles.add(filePath);
}

/**
 * Mark a file as successfully written. Removes it from the pending cleanup set.
 */
export function completeFile(filePath) {
  pendingFiles.delete(filePath);
}

/**
 * Remove all tracked partial files from disk.
 */
export function removePendingFiles() {
  for (const f of pendingFiles) {
    try {
      if (existsSync(f)) unlinkSync(f);
    } catch { /* best-effort */ }
  }
  pendingFiles.clear();
}

/**
 * Create an AbortController-based build timeout.
 * Returns { signal, cleanup } — call cleanup() when the build finishes.
 *
 * @param {number} ms - Timeout in milliseconds (0 = no timeout)
 * @returns {{ signal: AbortSignal, cleanup: () => void }}
 */
export function createBuildTimeout(ms = DEFAULT_BUILD_TIMEOUT_MS) {
  if (!ms || ms <= 0) {
    return { signal: undefined, cleanup: () => {} };
  }

  const controller = new AbortController();
  activeBuildControllers.add(controller);

  const timer = setTimeout(() => {
    controller.abort(new Error(`Build timed out after ${ms}ms`));
  }, ms);

  // Don't block process exit for this timer
  if (timer.unref) timer.unref();

  const cleanup = () => {
    clearTimeout(timer);
    activeBuildControllers.delete(controller);
  };

  return { signal: controller.signal, cleanup };
}

/**
 * Check if a signal has been aborted and throw if so.
 * Call this at safe checkpoints in long-running operations.
 */
export function checkAbort(signal) {
  if (signal?.aborted) {
    throw signal.reason || new Error('Build aborted');
  }
}

/**
 * Abort all in-flight builds (used during process shutdown).
 */
export function abortAllBuilds() {
  for (const controller of activeBuildControllers) {
    controller.abort(new Error('Process shutting down'));
  }
  activeBuildControllers.clear();
}

/**
 * Run a function with build timeout and partial-file cleanup.
 * If the function throws or times out, any tracked files are removed.
 *
 * @param {Function} fn - Async or sync function to execute
 * @param {object} [options]
 * @param {number} [options.timeout] - Timeout in ms (default: DEFAULT_BUILD_TIMEOUT_MS)
 * @param {string} [options.outputPath] - File to track for cleanup on failure
 * @returns {*} Return value of fn
 */
export async function withBuildGuard(fn, options = {}) {
  const { timeout = DEFAULT_BUILD_TIMEOUT_MS, outputPath } = options;
  const { signal, cleanup } = createBuildTimeout(timeout);

  if (outputPath) trackFile(outputPath);

  try {
    const result = await fn(signal);
    if (outputPath) completeFile(outputPath);
    return result;
  } catch (err) {
    if (outputPath) {
      try {
        if (existsSync(outputPath)) unlinkSync(outputPath);
      } catch { /* best-effort */ }
      pendingFiles.delete(outputPath);
    }
    throw err;
  } finally {
    cleanup();
  }
}
