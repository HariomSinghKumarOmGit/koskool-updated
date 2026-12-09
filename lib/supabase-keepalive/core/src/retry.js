'use strict';

/**
 * Sleep for `ms` milliseconds, rejecting/returning early if `signal` aborts.
 * @param {number} ms
 * @param {AbortSignal} [signal]
 * @returns {Promise<boolean>} true if completed, false if aborted
 */
function abortableSleep(ms, signal) {
  if (ms <= 0) return Promise.resolve(!signal?.aborted);
  if (signal?.aborted) return Promise.resolve(false);

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve(true);
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      cleanup();
      resolve(false);
    }

    function cleanup() {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    }

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

/**
 * Compute exponential backoff delay with +/- 20% jitter.
 * @param {number} attempt Zero-based retry index (0 for first retry)
 * @param {number} baseDelayMs
 * @param {number} [maxDelayMs=30000]
 * @returns {number}
 */
function calculateBackoffMs(attempt, baseDelayMs = 1000, maxDelayMs = 30000) {
  const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
  const jitterFactor = 0.8 + Math.random() * 0.4;
  return Math.round(exp * jitterFactor);
}

/**
 * Execute an async operation with exponential backoff retries.
 * `operation(attemptNumber)` receives 1-based attempt number and returns `{ ok, retryable, ... }`.
 */
async function executeWithRetry(operation, options = {}) {
  const maxRetries = Math.max(0, options.retryCount ?? 3);
  const baseDelayMs = Math.max(10, options.retryBaseDelayMs ?? 1000);
  const maxDelayMs = Math.max(baseDelayMs, options.maxDelayMs ?? 30000);
  const signal = options.signal;
  const onRetry = typeof options.onRetry === 'function' ? options.onRetry : null;

  let attempt = 0;
  let lastResult = null;

  while (attempt <= maxRetries) {
    if (signal?.aborted) {
      return {
        ok: false,
        aborted: true,
        attempts: attempt,
        errorCode: 'ABORTED',
        errorMessage: 'Operation aborted during shutdown.'
      };
    }

    attempt += 1;
    lastResult = await operation(attempt);

    if (lastResult && lastResult.ok) {
      return {
        ...lastResult,
        attempts: attempt
      };
    }

    const canRetry = Boolean(lastResult && lastResult.retryable) && attempt <= maxRetries;
    if (!canRetry || signal?.aborted) {
      return {
        ...lastResult,
        attempts: attempt
      };
    }

    const delayMs = calculateBackoffMs(attempt - 1, baseDelayMs, maxDelayMs);
    if (onRetry) {
      onRetry({
        attempt,
        maxRetries,
        delayMs,
        errorCode: lastResult?.errorCode,
        errorMessage: lastResult?.errorMessage
      });
    }

    const completed = await abortableSleep(delayMs, signal);
    if (!completed) {
      return {
        ...lastResult,
        ok: false,
        aborted: true,
        attempts: attempt,
        errorCode: 'ABORTED',
        errorMessage: 'Retry sleep aborted during shutdown.'
      };
    }
  }

  return {
    ...lastResult,
    attempts: attempt
  };
}

module.exports = {
  abortableSleep,
  calculateBackoffMs,
  executeWithRetry
};
