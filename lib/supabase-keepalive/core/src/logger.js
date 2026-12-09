'use strict';

const LOG_LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100
};

/**
 * Create a lightweight structured logger.
 * @param {object} [options]
 * @param {'debug'|'info'|'warn'|'error'|'silent'} [options.level='info']
 * @param {'pretty'|'json'} [options.format='pretty']
 * @param {string} [options.component='supabase-keepalive']
 * @param {function} [options.sink]
 */
function createLogger(options = {}) {
  const levelName = String(options.level || 'info').toLowerCase();
  const minLevel = LOG_LEVELS[levelName] ?? LOG_LEVELS.info;
  const format = String(options.format || 'pretty').toLowerCase() === 'json' ? 'json' : 'pretty';
  const component = options.component || 'supabase-keepalive';
  const sink = typeof options.sink === 'function' ? options.sink : null;

  function emit(level, message, meta) {
    const numeric = LOG_LEVELS[level] ?? LOG_LEVELS.info;
    if (numeric < minLevel) return;

    const timestamp = new Date().toISOString();
    const entry = {
      timestamp,
      level,
      component,
      message,
      ...(meta && Object.keys(meta).length > 0 ? { meta } : {})
    };

    if (sink) {
      sink(entry);
      return;
    }

    const line =
      format === 'json'
        ? JSON.stringify(entry)
        : `[${timestamp}] [${level.toUpperCase()}] [${component}] ${message}${
            meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : ''
          }`;

    if (level === 'error') {
      console.error(line);
    } else if (level === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  }

  return {
    debug: (msg, meta) => emit('debug', msg, meta),
    info: (msg, meta) => emit('info', msg, meta),
    warn: (msg, meta) => emit('warn', msg, meta),
    error: (msg, meta) => emit('error', msg, meta)
  };
}

module.exports = { createLogger, LOG_LEVELS };
