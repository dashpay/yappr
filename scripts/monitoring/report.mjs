// Check results: how they are made and shown, and which of them fail the run.

// Cloudflare builds the mirror, not our deploy: its failures keep their own
// section, annotation and incident, and leave the run's result to the other
// sites and the chain.
const MIRROR = 'site/mirror';
const isFailure = result => result.status === 'fail';
const isMirror = result => result.key === MIRROR;

export const runFailed = results => results.some(result => isFailure(result) && !isMirror(result));

/** Runs a check: its detail passes, `{ warn }` warns, `{ skip }` skips, and a throw fails. */
export async function checked(fn) {
  try {
    const detail = await fn();
    if (typeof detail?.skip === 'string') return { status: 'skip', detail: detail.skip };
    if (typeof detail?.warn === 'string') return { status: 'warn', detail: detail.warn };
    return { status: 'pass', detail };
  } catch (error) { return { status: 'fail', detail: String(error.message ?? error) }; }
}

/** The results a worker printed, one JSON object a line, whose keys start with `prefix`. */
export function workerResults(stdout, prefix) {
  return stdout.split('\n').flatMap(text => {
    let result;
    try { result = JSON.parse(text); } catch { return []; }
    return result?.key?.startsWith(prefix) && ['pass', 'warn', 'fail', 'skip'].includes(result.status) ? [result] : [];
  });
}

const line = result => `- **${result.status.toUpperCase()}** ${result.key}: ${result.detail.replaceAll('\n', ' ')}`;

export function summary(results) {
  const sections = [
    ['Failures', results.filter(result => isFailure(result) && !isMirror(result))],
    ['Warnings', results.filter(result => result.status === 'warn')],
    ['Mirror (reported separately, does not fail the run)', results.filter(result => isMirror(result) && result.status !== 'pass')],
  ];
  const shown = new Set(sections.flatMap(([, entries]) => entries));
  sections.push(['Other checks', results.filter(result => !shown.has(result))]);
  return `\n### Production monitoring: ${runFailed(results) ? 'failing' : 'passing'}\n\n${sections.filter(([, entries]) => entries.length).map(([title, entries]) => `#### ${title}\n\n${entries.map(line).join('\n')}\n`).join('\n')}`;
}

const escapeData = text => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
const escapeProperty = text => escapeData(text).replaceAll(':', '%3A').replaceAll(',', '%2C');

/** GitHub workflow commands that put each failure and warning on the run page. */
export function annotations(results) {
  return results.filter(result => isFailure(result) || result.status === 'warn')
    .map(result => `::${isFailure(result) ? 'error' : 'warning'} title=${escapeProperty(result.key)}::${escapeData(result.detail)}`);
}
