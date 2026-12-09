import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('./index.js');

export const {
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
} = core;

export default core;
