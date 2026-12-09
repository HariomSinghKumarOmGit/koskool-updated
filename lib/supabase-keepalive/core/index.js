'use strict';

const { CoreKeepAlive } = require('./src/scheduler');
const { resolveConfig, validateConfig, inspectSupabaseKeyRole } = require('./src/config');
const { performHealthCheck, classifyHttpFailure } = require('./src/checker');
const { executeWithRetry, calculateBackoffMs } = require('./src/retry');
const { createLogger } = require('./src/logger');
const { StateStore } = require('./src/state');

function createCoreKeepAlive(options = {}) {
  return new CoreKeepAlive(options);
}

module.exports = {
  CoreKeepAlive,
  createCoreKeepAlive,
  resolveConfig,
  validateConfig,
  inspectSupabaseKeyRole,
  performHealthCheck,
  classifyHttpFailure,
  executeWithRetry,
  calculateBackoffMs,
  createLogger,
  StateStore
};
