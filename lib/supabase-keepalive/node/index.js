'use strict';

const adapters = require('./src/adapters');
const core = adapters.loadCore();

module.exports = {
  ...adapters,
  CoreKeepAlive: core.CoreKeepAlive,
  resolveConfig: core.resolveConfig,
  validateConfig: core.validateConfig,
  performHealthCheck: core.performHealthCheck,
  createLogger: core.createLogger
};
