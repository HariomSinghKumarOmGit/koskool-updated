'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { resolveConfig } = require('./config');
const { createLogger } = require('./logger');
const { performHealthCheck } = require('./checker');
const { executeWithRetry } = require('./retry');
const { StateStore } = require('./state');

// Node.js max single setTimeout duration (~24.8 days)
const MAX_TIMEOUT_MS = 2147483647;

class CoreKeepAlive extends EventEmitter {
  constructor(options = {}) {
    super();
    this.config = resolveConfig(options);
    this.logger =
      this.config.logger ||
      createLogger({
        level: this.config.logLevel,
        format: this.config.logFormat,
        component: options.component || 'supabase-keepalive'
      });
    this.store = new StateStore(this.config, this.logger);

    this._running = false;
    this._timer = null;
    this._activeCheckPromise = null;
    this._shutdownController = null;
    this._signalHandlers = null;
    this._lockAcquired = false;

    for (const warning of this.config.warnings) {
      this.logger.warn(warning);
    }
  }

  _acquireLock() {
    if (!this.config.lockFile) return true;
    try {
      const dir = path.dirname(this.config.lockFile);
      fs.mkdirSync(dir, { recursive: true });

      if (fs.existsSync(this.config.lockFile)) {
        try {
          const content = JSON.parse(fs.readFileSync(this.config.lockFile, 'utf8'));
          if (content && typeof content.pid === 'number') {
            if (content.pid === process.pid) {
              return false;
            }
            try {
              process.kill(content.pid, 0);
              // Process is still alive
              return false;
            } catch {
              // Stale lockfile; remove it
              fs.unlinkSync(this.config.lockFile);
            }
          }
        } catch {
          fs.unlinkSync(this.config.lockFile);
        }
      }

      fs.writeFileSync(
        this.config.lockFile,
        JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }),
        { flag: 'wx' }
      );
      this._lockAcquired = true;
      return true;
    } catch (err) {
      if (err?.code === 'EEXIST') return false;
      this.logger.warn('Could not manage lock file; continuing without file lock.', {
        lockFile: this.config.lockFile,
        error: err.message
      });
      return true;
    }
  }

  _releaseLock() {
    if (!this._lockAcquired || !this.config.lockFile) return;
    try {
      if (fs.existsSync(this.config.lockFile)) {
        const content = JSON.parse(fs.readFileSync(this.config.lockFile, 'utf8'));
        if (content?.pid === process.pid) {
          fs.unlinkSync(this.config.lockFile);
        }
      }
    } catch {
      // Ignore cleanup errors
    } finally {
      this._lockAcquired = false;
    }
  }

  _isWithinDedupeWindow() {
    if (!this.config.dedupeWindowMs || this.config.dedupeWindowMs <= 0) return false;
    const lastSuccess = this.store.state.lastSuccessAt;
    if (!lastSuccess) return false;
    const elapsed = Date.now() - Date.parse(lastSuccess);
    return Number.isFinite(elapsed) && elapsed >= 0 && elapsed < this.config.dedupeWindowMs;
  }

  _clearTimer() {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }

  _scheduleNext(delayMs) {
    this._clearTimer();
    if (!this._running) return;

    const targetTime = Date.now() + delayMs;
    this.store.setSchedulerStatus('running', {
      nextScheduledAt: new Date(targetTime).toISOString()
    });

    const armChunk = () => {
      if (!this._running) return;
      const remaining = targetTime - Date.now();
      if (remaining <= 0) {
        this._timer = null;
        void this._runScheduledTick();
        return;
      }
      const chunk = Math.min(remaining, MAX_TIMEOUT_MS);
      this._timer = setTimeout(armChunk, chunk);
      if (this.config.unrefTimer && typeof this._timer.unref === 'function') {
        this._timer.unref();
      }
    };

    armChunk();
  }

  async _runScheduledTick() {
    if (!this._running) return;
    try {
      await this.checkNow({ source: 'scheduler' });
    } catch (err) {
      this.logger.error('Unexpected error during scheduled check.', { error: err.message });
    } finally {
      if (this._running) {
        this._scheduleNext(this.config.intervalMs);
      }
    }
  }

  _installSignalHandlers() {
    if (!this.config.registerSignalHandlers || this._signalHandlers) return;
    const shutdown = () => {
      void this.stop();
    };
    this._signalHandlers = shutdown;
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  }

  _removeSignalHandlers() {
    if (!this._signalHandlers) return;
    process.removeListener('SIGINT', this._signalHandlers);
    process.removeListener('SIGTERM', this._signalHandlers);
    this._signalHandlers = null;
  }

  /**
   * Start the UTC background scheduler.
   */
  async start() {
    if (!this.config.enabled) {
      this.store.setSchedulerStatus('disabled', { nextScheduledAt: null });
      this.logger.info('Supabase keep-alive is disabled (KEEP_ALIVE_ENABLED=false).');
      return { started: false, reason: 'disabled', status: this.getStatus() };
    }

    if (this._running) {
      this.logger.debug('Scheduler is already running; skipping duplicate start().');
      return { started: true, alreadyRunning: true, status: this.getStatus() };
    }

    if (!this._acquireLock()) {
      this.logger.warn('Another keep-alive instance holds the lock file; skipping duplicate start.', {
        lockFile: this.config.lockFile
      });
      return { started: false, reason: 'locked', status: this.getStatus() };
    }

    this._running = true;
    this._shutdownController = new AbortController();
    this._installSignalHandlers();

    const startedAt = new Date().toISOString();
    this.store.setSchedulerStatus('running', { startedAt });

    this.logger.info('Starting Supabase keep-alive scheduler.', {
      intervalHours: this.config.intervalHours,
      checkMode: this.config.checkMode,
      runOnStart: this.config.runOnStart
    });

    let initialResult = null;
    if (this.config.runOnStart) {
      if (this._isWithinDedupeWindow()) {
        this.logger.info('Skipping initial check because a recent check succeeded within dedupe window.');
      } else {
        initialResult = await this.checkNow({ source: 'startup' });
      }
    }

    if (this._running) {
      this._scheduleNext(this.config.intervalMs);
    }

    this.emit('started', this.getStatus());
    return {
      started: true,
      initialResult,
      status: this.getStatus()
    };
  }

  /**
   * Execute a single health check (with retries + backoff), coalescing concurrent calls.
   */
  async checkNow(meta = {}) {
    if (this._activeCheckPromise) {
      this.logger.debug('Health check already in progress; reusing active execution.');
      return this._activeCheckPromise;
    }

    const run = async () => {
      const prevStatus = this.store.state.schedulerStatus;
      this.store.setSchedulerStatus('checking');

      const signal = this._shutdownController?.signal;
      const result = await executeWithRetry(
        async (attempt) => {
          if (attempt > 1) {
            this.store.setSchedulerStatus('retrying');
          }
          return performHealthCheck(this.config, signal);
        },
        {
          retryCount: this.config.retryCount,
          retryBaseDelayMs: this.config.retryBaseDelayMs,
          signal,
          onRetry: ({ attempt, maxRetries, delayMs, errorCode, errorMessage }) => {
            this.logger.warn('Supabase health check failed; scheduling retry.', {
              attempt,
              maxRetries,
              delayMs,
              errorCode,
              errorMessage
            });
            this.emit('retry', { attempt, maxRetries, delayMs, errorCode, errorMessage });
          }
        }
      );

      if (result.warning) {
        this.logger.warn(result.warning);
      }

      const snapshot = this.store.recordResult(result);

      if (this._running) {
        this.store.setSchedulerStatus('running');
      } else {
        this.store.setSchedulerStatus(
          this.config.enabled ? (prevStatus === 'stopped' ? 'stopped' : 'stopped') : 'disabled'
        );
      }

      if (result.ok) {
        this.logger.info('Supabase health check succeeded.', {
          source: meta.source || 'manual',
          mode: result.mode,
          httpStatus: result.httpStatus,
          durationMs: result.durationMs,
          attempts: result.attempts
        });
        this.emit('success', result, snapshot);
      } else {
        this.logger.error('Supabase health check failed.', {
          source: meta.source || 'manual',
          projectStatus: result.projectStatus,
          errorCode: result.errorCode,
          errorMessage: result.errorMessage,
          httpStatus: result.httpStatus,
          attempts: result.attempts
        });
        this.emit('failure', result, snapshot);
      }

      return result;
    };

    this._activeCheckPromise = run().finally(() => {
      this._activeCheckPromise = null;
    });

    return this._activeCheckPromise;
  }

  /**
   * Gracefully stop timers, abort in-flight requests, release locks, and persist state.
   */
  async stop() {
    this._running = false;
    this._clearTimer();
    this._removeSignalHandlers();

    if (this._shutdownController) {
      this._shutdownController.abort();
    }

    if (this._activeCheckPromise) {
      try {
        await this._activeCheckPromise;
      } catch {
        // Ignore abort errors during shutdown
      }
    }

    this.store.setSchedulerStatus(this.config.enabled ? 'stopped' : 'disabled', {
      nextScheduledAt: null
    });
    this._releaseLock();
    this.logger.info('Supabase keep-alive scheduler stopped.');
    this.emit('stopped', this.getStatus());
  }

  getStatus() {
    return this.store.getSnapshot();
  }
}

module.exports = { CoreKeepAlive };
