'use strict';

const { validateConfig } = require('./config');

const PAUSED_BODY_PATTERN = /project\s+is\s+paused|project\s+paused|is\s+paused|database\s+is\s+paused/i;
const MISSING_TABLE_PATTERN = /PGRST205|42P01|could not find the table|relation .* does not exist/i;

function createTimeoutController(timeoutMs, externalSignal) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  function onExternalAbort() {
    controller.abort();
  }

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  };
}

async function readResponseTextSafe(response) {
  try {
    return await response.text();
  } catch {
    return '';
  }
}

function classifyHttpFailure(status, bodyText, context = {}) {
  const snippet = (bodyText || '').slice(0, 400).trim();

  if (status === 540 || PAUSED_BODY_PATTERN.test(snippet)) {
    return {
      ok: false,
      projectStatus: 'paused',
      errorCode: 'PROJECT_PAUSED',
      errorMessage:
        'Supabase project appears to be paused or inactive. Ordinary database/API requests cannot reactivate a paused project; restore it from the Supabase Dashboard.',
      httpStatus: status,
      retryable: false
    };
  }

  if (status === 401 || status === 403) {
    return {
      ok: false,
      projectStatus: 'error',
      errorCode: 'AUTH_ERROR',
      errorMessage: `Supabase authentication/authorization failed (HTTP ${status}). Verify SUPABASE_ANON_KEY and RLS SELECT policy.${snippet ? ` Details: ${snippet}` : ''}`,
      httpStatus: status,
      retryable: false
    };
  }

  if (status === 404 && MISSING_TABLE_PATTERN.test(snippet)) {
    const tableName = context.tableName || 'keepalive_health';
    return {
      ok: false,
      projectStatus: 'degraded',
      errorCode: 'MISSING_TABLE',
      errorMessage: `Health-check table '${tableName}' was not found (HTTP 404). Run packages/core/sql/setup.sql in your Supabase SQL Editor or set KEEP_ALIVE_CHECK_MODE=endpoint.`,
      httpStatus: status,
      retryable: false
    };
  }

  if (status === 429) {
    return {
      ok: false,
      projectStatus: 'degraded',
      errorCode: 'RATE_LIMITED',
      errorMessage: `Supabase rate limited the health check (HTTP 429).${snippet ? ` Details: ${snippet}` : ''}`,
      httpStatus: status,
      retryable: true
    };
  }

  if (status === 408 || status >= 500) {
    return {
      ok: false,
      projectStatus: 'unreachable',
      errorCode: 'HTTP_SERVER_ERROR',
      errorMessage: `Supabase returned HTTP ${status}.${snippet ? ` Details: ${snippet}` : ''}`,
      httpStatus: status,
      retryable: true
    };
  }

  return {
    ok: false,
    projectStatus: 'error',
    errorCode: 'HTTP_ERROR',
    errorMessage: `Supabase returned unexpected HTTP ${status}.${snippet ? ` Details: ${snippet}` : ''}`,
    httpStatus: status,
    retryable: false
  };
}

async function performSingleRequest(url, init, config, externalSignal, context) {
  const fetcher = config.fetcher || globalThis.fetch;
  if (typeof fetcher !== 'function') {
    return {
      ok: false,
      projectStatus: 'error',
      errorCode: 'NO_FETCH',
      errorMessage: 'No fetch implementation available. Node.js 18+ or a custom fetcher is required.',
      retryable: false,
      durationMs: 0
    };
  }

  const startedAt = Date.now();
  const timeoutCtrl = createTimeoutController(config.timeoutMs, externalSignal);

  try {
    const response = await fetcher(url, {
      ...init,
      signal: timeoutCtrl.signal
    });
    const durationMs = Date.now() - startedAt;

    if (response.ok) {
      // Drain body cleanly to free socket
      await readResponseTextSafe(response);
      return {
        ok: true,
        projectStatus: 'healthy',
        httpStatus: response.status,
        durationMs,
        timestamp: new Date().toISOString()
      };
    }

    const bodyText = await readResponseTextSafe(response);
    return {
      ...classifyHttpFailure(response.status, bodyText, context),
      durationMs,
      timestamp: new Date().toISOString()
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    if (externalSignal?.aborted && !timeoutCtrl.didTimeout()) {
      return {
        ok: false,
        projectStatus: 'unknown',
        errorCode: 'ABORTED',
        errorMessage: 'Health check aborted.',
        retryable: false,
        durationMs,
        timestamp: new Date().toISOString()
      };
    }

    if (timeoutCtrl.didTimeout() || err?.name === 'AbortError') {
      return {
        ok: false,
        projectStatus: 'unreachable',
        errorCode: 'TIMEOUT',
        errorMessage: `Supabase health check timed out after ${config.timeoutMs}ms.`,
        retryable: true,
        durationMs,
        timestamp: new Date().toISOString()
      };
    }

    return {
      ok: false,
      projectStatus: 'unreachable',
      errorCode: 'NETWORK_ERROR',
      errorMessage: `Network error reaching Supabase: ${err?.message || String(err)}`,
      retryable: true,
      durationMs,
      timestamp: new Date().toISOString()
    };
  } finally {
    timeoutCtrl.cleanup();
  }
}

/**
 * Perform one minimal, policy-compliant Supabase health check.
 */
async function performHealthCheck(config, externalSignal) {
  const validation = validateConfig(config);
  if (!validation.valid) {
    return {
      ok: false,
      projectStatus: 'error',
      errorCode: 'INVALID_CONFIG',
      errorMessage: validation.errors.join(' '),
      retryable: false,
      durationMs: 0,
      timestamp: new Date().toISOString()
    };
  }

  const baseHeaders = {
    apikey: config.supabaseKey,
    Authorization: `Bearer ${config.supabaseKey}`,
    Accept: 'application/json',
    'User-Agent': 'universal-supabase-keepalive/1.0'
  };

  if (config.checkMode === 'endpoint') {
    const url = `${config.supabaseUrl}/auth/v1/health`;
    const res = await performSingleRequest(
      url,
      { method: 'GET', headers: baseHeaders },
      config,
      externalSignal,
      { mode: 'endpoint' }
    );
    return { ...res, mode: 'endpoint', target: '/auth/v1/health' };
  }

  if (config.checkMode === 'rpc') {
    const url = `${config.supabaseUrl}/rest/v1/rpc/${encodeURIComponent(config.rpcName)}`;
    const res = await performSingleRequest(
      url,
      {
        method: 'POST',
        headers: { ...baseHeaders, 'Content-Type': 'application/json' },
        body: '{}'
      },
      config,
      externalSignal,
      { mode: 'rpc' }
    );
    return { ...res, mode: 'rpc', target: `/rest/v1/rpc/${config.rpcName}` };
  }

  if (config.checkMode === 'write') {
    const url = `${config.supabaseUrl}/rest/v1/${encodeURIComponent(config.tableName)}`;
    const res = await performSingleRequest(
      url,
      {
        method: 'POST',
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({ timestamp: new Date().toISOString() })
      },
      config,
      externalSignal,
      { mode: 'write', tableName: config.tableName }
    );
    return { ...res, mode: 'write', target: `/rest/v1/${config.tableName}` };
  }

  // Default: 'read' (or 'auto') — minimal read-only SELECT limit=1
  const readUrl = `${config.supabaseUrl}/rest/v1/${encodeURIComponent(
    config.tableName
  )}?select=*&limit=1`;
  const readRes = await performSingleRequest(
    readUrl,
    { method: 'GET', headers: baseHeaders },
    config,
    externalSignal,
    { mode: config.checkMode, tableName: config.tableName }
  );

  if (readRes.ok || config.checkMode !== 'auto' || readRes.errorCode !== 'MISSING_TABLE') {
    return { ...readRes, mode: 'read', target: `/rest/v1/${config.tableName}` };
  }

  // 'auto' fallback to /auth/v1/health when dedicated table is absent
  const fallbackUrl = `${config.supabaseUrl}/auth/v1/health`;
  const fallbackRes = await performSingleRequest(
    fallbackUrl,
    { method: 'GET', headers: baseHeaders },
    config,
    externalSignal,
    { mode: 'endpoint' }
  );

  return {
    ...fallbackRes,
    mode: 'endpoint-fallback',
    target: '/auth/v1/health',
    warning: `Table '${config.tableName}' not found; fell back to /auth/v1/health. Run setup.sql for full DB connectivity verification.`
  };
}

module.exports = {
  performHealthCheck,
  classifyHttpFailure
};
