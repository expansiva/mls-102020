// Stand-in for auraNavigate. The real one loads the shell; the runner only records the href.
function auraNavigate(href, options) {
  const bucket = globalThis.__sharedRunnerNav;
  if (Array.isArray(bucket)) bucket.push({ href: String(href ?? ''), options: options ?? {} });
  return true;
}

function auraNavigateFromEvent() {}

module.exports = { auraNavigate, auraNavigateFromEvent };
