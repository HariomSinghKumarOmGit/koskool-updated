'use strict';

const HOUR_MS = 60 * 60 * 1000;
const VALID_CHECK_MODES = new Set(['read', 'endpoint', 'rpc', 'auto', 'write']);

function parseBool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

function parseNumber(value, fallback, { min = -Infinity, max = Infinity } = {}) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

/**
 * Inspect a JWT without verifying signature to detect accidental service_role usage.
 * @param {string} key
 * @returns {string|null}
 */
function inspectSupabaseKeyRole(key) {
  if (!key || typeof key !== 'string') return null;
  const parts = key.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

/**
 * Resolve configuration from explicit options and environment variables.
 * Never allows browser-side execution to protect credentials and avoid browser traffic coupling.
 */
function resolveConfig(options = {}, env = typeof process !== 'undefined' ? process.env : {}) {
  const isBrowser =
    typeof window !== 'undefined' &&
    typeof window.document !== 'undefined' &&
    !options.allowBrowserInTests;

  if (isBrowser) {
    throw new Error(
      'universal-supabase-keepalive must only run on a server, cron job, or background worker — never in browser/frontend code.'
    );
  }

  let supabaseUrl =
    options.supabaseUrl ??
    env.SUPABASE_URL ??
    env.NEXT_PUBLIC_SUPABASE_URL ??
    '';

  let supabaseKey =
    options.supabaseKey ??
    options.supabaseAnonKey ??
    env.SUPABASE_ANON_KEY ??
    env.SUPABASE_PUBLISHABLE_KEY ??
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    env.SUPABASE_KEY ??
    '';

  supabaseUrl = String(supabaseUrl || '').trim().replace(/\/+$/, '');
  supabaseKey = String(supabaseKey || '').trim();

  const enabled = parseBool(options.enabled ?? env.KEEP_ALIVE_ENABLED, true);
  const intervalHours = parseNumber(
    options.intervalHours ?? env.KEEP_ALIVE_INTERVAL_HOURS,
    24,
    { min: 0.0001, max: 24 * 365 }
  );
  const intervalMs = parseNumber(
    options.intervalMs ?? env.KEEP_ALIVE_INTERVAL_MS,
    Math.round(intervalHours * HOUR_MS),
    { min: 100, max: 24 * 365 * HOUR_MS }
  );

  const retryCount = Math.floor(
    parseNumber(options.retryCount ?? env.KEEP_ALIVE_RETRY_COUNT, 3, { min: 0, max: 10 })
  );
  const retryBaseDelayMs = Math.floor(
    parseNumber(options.retryBaseDelayMs ?? env.KEEP_ALIVE_RETRY_BASE_DELAY_MS, 1000, {
      min: 10,
      max: 60000
    })
  );
  const timeoutMs = Math.floor(
    parseNumber(options.timeoutMs ?? options.timeout ?? env.KEEP_ALIVE_TIMEOUT, 15000, {
      min: 200,
      max: 120000
    })
  );

  const rawMode = String(options.checkMode ?? env.KEEP_ALIVE_CHECK_MODE ?? 'read')
    .trim()
    .toLowerCase();
  const checkMode = VALID_CHECK_MODES.has(rawMode) ? rawMode : 'read';

  const tableName = String(
    options.tableName ?? env.KEEP_ALIVE_TABLE_NAME ?? env.SUPABASE_TABLE_NAME ?? 'keepalive_health'
  ).trim();
  const rpcName = String(options.rpcName ?? env.KEEP_ALIVE_RPC_NAME ?? 'keepalive_ping').trim();

  const runOnStart = parseBool(options.runOnStart ?? env.KEEP_ALIVE_RUN_ON_START, true);
  const logLevel = String(options.logLevel ?? env.KEEP_ALIVE_LOG_LEVEL ?? 'info').toLowerCase();
  const logFormat = String(options.logFormat ?? env.KEEP_ALIVE_LOG_FORMAT ?? 'pretty').toLowerCase();
  const stateFile = options.stateFile ?? env.KEEP_ALIVE_STATE_FILE ?? null;
  const lockFile = options.lockFile ?? env.KEEP_ALIVE_LOCK_FILE ?? null;
  const dedupeWindowMs = Math.floor(
    parseNumber(options.dedupeWindowMs ?? env.KEEP_ALIVE_DEDUPE_WINDOW_MS, 0, {
      min: 0,
      max: 24 * 7 * HOUR_MS
    })
  );
  const maxErrorHistory = Math.floor(
    parseNumber(options.maxErrorHistory ?? env.KEEP_ALIVE_MAX_ERROR_HISTORY, 50, {
      min: 5,
      max: 500
    })
  );
  const unrefTimer = parseBool(options.unrefTimer, false);
  const registerSignalHandlers = parseBool(options.registerSignalHandlers, false);
  const allowServiceRole = parseBool(options.allowServiceRole ?? env.KEEP_ALIVE_ALLOW_SERVICE_ROLE, false);

  const keyRole = inspectSupabaseKeyRole(supabaseKey);
  const warnings = [];
  if (keyRole === 'service_role') {
    const msg =
      'Detected a Supabase service_role key. Prefer SUPABASE_ANON_KEY with least-privilege read-only RLS policies.';
    if (!allowServiceRole) {
      warnings.push(msg);
    }
  }

  return {
    supabaseUrl,
    supabaseKey,
    keyRole,
    enabled,
    intervalHours: intervalMs / HOUR_MS,
    intervalMs,
    retryCount,
    retryBaseDelayMs,
    timeoutMs,
    checkMode,
    tableName,
    rpcName,
    runOnStart,
    logLevel,
    logFormat,
    stateFile,
    lockFile,
    dedupeWindowMs,
    maxErrorHistory,
    unrefTimer,
    registerSignalHandlers,
    warnings,
    fetcher: typeof options.fetcher === 'function' ? options.fetcher : null,
    logger: options.logger || null
  };
}

function validateConfig(config) {
  const errors = [];

  if (!config.supabaseUrl) {
    errors.push('Missing SUPABASE_URL (e.g. https://your-project-ref.supabase.co).');
  } else {
    try {
      const parsed = new URL(config.supabaseUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        errors.push('SUPABASE_URL must start with http:// or https://.');
      }
    } catch {
      errors.push('SUPABASE_URL is not a valid URL.');
    }
  }

  if (!config.supabaseKey) {
    errors.push('Missing SUPABASE_ANON_KEY (public anon/publishable key).');
  }

  if (config.checkMode === 'read' && !/^[a-zA-Z0-9_]+$/.test(config.tableName)) {
    errors.push('KEEP_ALIVE_TABLE_NAME must contain only alphanumeric characters and underscores.');
  }

  if (config.checkMode === 'rpc' && !/^[a-zA-Z0-9_]+$/.test(config.rpcName)) {
    errors.push('KEEP_ALIVE_RPC_NAME must contain only alphanumeric characters and underscores.');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

module.exports = {
  HOUR_MS,
  resolveConfig,
  validateConfig,
  inspectSupabaseKeyRole,
  parseBool,
  parseNumber
};
