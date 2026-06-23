const isProd = process.env.NODE_ENV === 'production';

const fmt = (level, msg, meta) => {
  const ts = new Date().toISOString();
  const base = `[${ts}] ${level} ${msg}`;
  if (!meta) return base;
  return isProd ? `${base} ${JSON.stringify(meta)}` : `${base}\n  ${JSON.stringify(meta, null, 2)}`;
};

const logger = {
  info:  (msg, meta) => console.log(fmt('INFO ', msg, meta)),
  warn:  (msg, meta) => console.warn(fmt('WARN ', msg, meta)),
  error: (msg, meta) => console.error(fmt('ERROR', msg, meta)),
};

module.exports = logger;
