// Run manually or from an external uptime monitor; never executes submitted code.
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) throw new Error('Use an HTTP(S) site URL without credentials');
const request = async (route, body) => {
  const started = performance.now();
  const response = await fetch(new URL(route, base), { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000), redirect: 'error' });
  const result = await response.json();
  if (!response.ok || (body ? result.metadata?.operation !== 'define' || !Array.isArray(result.metadata?.final_values) || !result.steps?.length : result.ok !== true)) throw new Error(`Probe failed at ${route}: HTTP ${response.status}`);
  console.log(JSON.stringify({ check: body?.structure ?? 'health', status: response.status, duration_ms: Math.round(performance.now() - started) }));
};
try {
  await request('/api/health');
  for (const structure of ['dynamic_array','singly_linked_list','doubly_linked_list','stack','queue','binary_tree','hash_table','graph']) await request('/api/simulate',{structure,operation:'define',values:[1,2],capacity:6,edges:structure==='graph'?[[1,2]]:[]});
} catch { console.error('AlgoFrame probe failed. Check deployment and API runtime logs.'); process.exitCode = 1; }
