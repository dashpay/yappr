// Keep the failure reporter independent of npm installation.
export function incidentPlan(results, existing) {
  // Skipped checks are unknown; they must never resolve an existing incident.
  return results.filter(result => result.status !== 'skip').map(result => {
    const title = `[monitoring] ${result.key}`;
    const issues = existing.filter(issue => issue.title === title);
    // A warning keeps an open incident current; it never opens or closes one.
    const action = result.status === 'pass' ? 'close' : result.status === 'fail' && !issues.length ? 'open' : 'update';
    return { title, result, issues, action };
  });
}
