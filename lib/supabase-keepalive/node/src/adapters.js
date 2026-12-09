'use strict';

let cachedCore = null;

function loadCore() {
  if (cachedCore) return cachedCore;
  cachedCore = require('../../core');
  return cachedCore;
}

const SINGLETON_SYMBOL = Symbol.for('universal-supabase-keepalive.singleton');

/**
 * Create a new Supabase Keep-Alive scheduler instance.
 * @param {import('@universal-supabase-keepalive/core').KeepAliveOptions} [options]
 */
function createKeepAlive(options = {}) {
  const { createCoreKeepAlive } = loadCore();
  return createCoreKeepAlive(options);
}

/**
 * HMR-safe singleton factory for frameworks like Next.js or long-lived Node servers.
 * Prevents duplicate schedulers across module hot reloads.
 */
function getOrCreateKeepAlive(options = {}) {
  const existing = globalThis[SINGLETON_SYMBOL];
  if (existing) return existing;
  const instance = createKeepAlive({
    unrefTimer: true,
    registerSignalHandlers: true,
    ...options
  });
  globalThis[SINGLETON_SYMBOL] = instance;
  return instance;
}

function resetKeepAliveSingleton() {
  const existing = globalThis[SINGLETON_SYMBOL];
  delete globalThis[SINGLETON_SYMBOL];
  return existing;
}

/**
 * One-line initializer for Next.js `instrumentation.ts` (`register()`).
 * Automatically skips Edge runtime & browser contexts.
 */
async function initNextJsKeepAlive(options = {}) {
  if (typeof process === 'undefined') return null;
  if (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== 'nodejs') {
    return null;
  }
  const instance = getOrCreateKeepAlive({
    component: 'nextjs-keepalive',
    ...options
  });
  await instance.start();
  return instance;
}

function isAuthorized(authHeader, secret) {
  if (!secret) return true;
  return authHeader === `Bearer ${secret}`;
}

/**
 * Create a Next.js App Router compatible GET/POST route handler.
 * GET returns current keep-alive health status; POST triggers an immediate check.
 */
function createNextRouteHandler(instanceOrOptions = {}, routeOptions = {}) {
  const getInstance = () =>
    typeof instanceOrOptions?.getStatus === 'function'
      ? instanceOrOptions
      : getOrCreateKeepAlive(instanceOrOptions);

  const secret =
    routeOptions.secret ??
    (typeof process !== 'undefined' ? process.env.KEEP_ALIVE_CRON_SECRET || process.env.CRON_SECRET : undefined);

  return {
    async GET() {
      const ka = getInstance();
      const status = ka.getStatus();
      const healthy = !['paused', 'unreachable', 'error'].includes(status.projectStatus);
      return Response.json(status, { status: healthy ? 200 : 503 });
    },
    async POST(request) {
      const authHeader = request?.headers?.get ? request.headers.get('authorization') : null;
      if (!isAuthorized(authHeader, secret)) {
        return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
      }
      const ka = getInstance();
      const result = await ka.checkNow({ source: 'http-trigger' });
      return Response.json(
        { result, status: ka.getStatus() },
        { status: result.ok ? 200 : 503 }
      );
    }
  };
}

/**
 * Express / Node HTTP status route handler: `app.get('/health/supabase', createExpressStatusHandler(keepAlive))`
 */
function createExpressStatusHandler(instance) {
  return function keepAliveStatusHandler(_req, res) {
    const status = instance.getStatus();
    const healthy = !['paused', 'unreachable', 'error'].includes(status.projectStatus);
    const httpCode = healthy ? 200 : 503;

    if (typeof res.status === 'function' && typeof res.json === 'function') {
      return res.status(httpCode).json(status);
    }
    res.writeHead(httpCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(status));
  };
}

/**
 * Express / Node HTTP trigger route handler: `app.post('/health/supabase/check', createExpressTriggerHandler(keepAlive))`
 */
function createExpressTriggerHandler(instance, routeOptions = {}) {
  const secret =
    routeOptions.secret ??
    (typeof process !== 'undefined' ? process.env.KEEP_ALIVE_CRON_SECRET || process.env.CRON_SECRET : undefined);

  return async function keepAliveTriggerHandler(req, res) {
    const authHeader = req?.headers?.authorization;
    if (!isAuthorized(authHeader, secret)) {
      const payload = { ok: false, error: 'Unauthorized' };
      if (typeof res.status === 'function' && typeof res.json === 'function') {
        return res.status(401).json(payload);
      }
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
      return;
    }

    const result = await instance.checkNow({ source: 'http-trigger' });
    const status = instance.getStatus();
    const httpCode = result.ok ? 200 : 503;

    if (typeof res.status === 'function' && typeof res.json === 'function') {
      return res.status(httpCode).json({ result, status });
    }
    res.writeHead(httpCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ result, status }));
  };
}

module.exports = {
  createKeepAlive,
  getOrCreateKeepAlive,
  resetKeepAliveSingleton,
  initNextJsKeepAlive,
  createNextRouteHandler,
  createExpressStatusHandler,
  createExpressTriggerHandler,
  loadCore
};
