'use strict';

const fs = require('node:fs');
const path = require('node:path');

function createInitialState(config) {
  return {
    version: 1,
    schedulerStatus: config.enabled ? 'stopped' : 'disabled',
    projectStatus: 'unknown',
    startedAt: null,
    lastCheckAt: null,
    lastSuccessAt: null,
    lastFailureAt: null,
    nextScheduledAt: null,
    totalChecks: 0,
    totalSuccesses: 0,
    totalFailures: 0,
    consecutiveFailures: 0,
    lastLatencyMs: null,
    totalLatencyMs: 0,
    latencySamples: 0,
    averageResponseTimeMs: null,
    lastCheckMode: config.checkMode,
    lastHttpStatus: null,
    lastError: null,
    errorHistory: []
  };
}

class StateStore {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.state = createInitialState(config);
    this._loadFromDisk();
  }

  _loadFromDisk() {
    if (!this.config.stateFile) return;
    try {
      if (!fs.existsSync(this.config.stateFile)) return;
      const raw = fs.readFileSync(this.config.stateFile, 'utf8');
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        this.state = {
          ...this.state,
          ...parsed,
          // Always reset transient runtime status on fresh process boot
          schedulerStatus: this.config.enabled ? 'stopped' : 'disabled',
          errorHistory: Array.isArray(parsed.errorHistory)
            ? parsed.errorHistory.slice(0, this.config.maxErrorHistory)
            : []
        };
      }
    } catch (err) {
      this.logger?.warn('Failed to load persisted state file; starting with clean state.', {
        stateFile: this.config.stateFile,
        error: err.message
      });
    }
  }

  persist() {
    if (!this.config.stateFile) return;
    try {
      const dir = path.dirname(this.config.stateFile);
      fs.mkdirSync(dir, { recursive: true });
      const tmpFile = `${this.config.stateFile}.tmp.${process.pid}`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmpFile, this.config.stateFile);
    } catch (err) {
      this.logger?.warn('Failed to persist state file.', {
        stateFile: this.config.stateFile,
        error: err.message
      });
    }
  }

  setSchedulerStatus(status, extra = {}) {
    this.state.schedulerStatus = status;
    Object.assign(this.state, extra);
    this.persist();
  }

  recordResult(result) {
    const now = result.timestamp || new Date().toISOString();
    this.state.lastCheckAt = now;
    this.state.totalChecks += 1;
    this.state.lastCheckMode = result.mode || this.config.checkMode;
    this.state.lastHttpStatus = result.httpStatus ?? null;

    if (typeof result.durationMs === 'number' && Number.isFinite(result.durationMs)) {
      this.state.lastLatencyMs = result.durationMs;
      this.state.totalLatencyMs += result.durationMs;
      this.state.latencySamples += 1;
      this.state.averageResponseTimeMs = Math.round(
        this.state.totalLatencyMs / this.state.latencySamples
      );
    }

    if (result.ok) {
      this.state.projectStatus = 'healthy';
      this.state.lastSuccessAt = now;
      this.state.consecutiveFailures = 0;
      this.state.lastError = null;
    } else {
      this.state.projectStatus = result.projectStatus || 'error';
      this.state.lastFailureAt = now;
      this.state.totalFailures += 1;
      this.state.consecutiveFailures += 1;

      const errEntry = {
        timestamp: now,
        code: result.errorCode || 'UNKNOWN_ERROR',
        message: result.errorMessage || 'Unknown error',
        httpStatus: result.httpStatus ?? null,
        attempts: result.attempts ?? 1,
        durationMs: result.durationMs ?? null
      };

      this.state.lastError = errEntry;
      this.state.errorHistory = [errEntry, ...this.state.errorHistory].slice(
        0,
        this.config.maxErrorHistory
      );
    }

    if (result.ok) {
      this.state.totalSuccesses += 1;
    }

    this.persist();
    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      ...this.state,
      config: {
        enabled: this.config.enabled,
        intervalHours: this.config.intervalHours,
        intervalMs: this.config.intervalMs,
        retryCount: this.config.retryCount,
        timeoutMs: this.config.timeoutMs,
        checkMode: this.config.checkMode,
        tableName: this.config.tableName,
        supabaseUrlConfigured: Boolean(this.config.supabaseUrl)
      },
      errorHistory: [...this.state.errorHistory]
    };
  }
}

module.exports = {
  StateStore,
  createInitialState
};
