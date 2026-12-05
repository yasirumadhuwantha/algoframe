import type { SimulationParams, SimulationStep } from '../types/traceTypes';
export function previewTargets(params: SimulationParams, step: SimulationStep) {
  const op = params.operation ?? '', structure = params.structure;
  const kind = ['delete', 'pop', 'dequeue', 'remove_vertex', 'remove_edge'].includes(op) ? 'delete' : ['insert', 'push', 'enqueue', 'add_vertex', 'add_edge'].includes(op) ? 'insert' : 'inspect';
  let indices: number[] = [];
  if (['dynamic_array', 'singly_linked_list', 'doubly_linked_list'].includes(structure)) indices = [op === 'search' ? step.nodes.findIndex(node => node.val === params.insertValue) : params.insertIndex];
  else if (structure === 'hash_table') indices = [((params.insertValue % params.capacity) + params.capacity) % params.capacity];
  else if (structure === 'stack') indices = [Math.max(0, params.values.length - 1)];
  else if (structure === 'queue') indices = [op === 'enqueue' ? ((params.frontIndex ?? 0) + params.values.length) % params.capacity : params.frontIndex ?? 0];
  else if (structure === 'graph') indices = step.nodes.flatMap((node, i) => node.val === params.insertValue || (['add_edge', 'remove_edge'].includes(op) && node.val === params.targetVertex) ? [i] : []);
  else if (structure === 'binary_tree') {
    let node = step.nodes.find(node => node.role_label === 'ROOT');
    const seen = new Set<string>();
    while (node && !seen.has(node.id)) {
      seen.add(node.id); indices.push(step.nodes.indexOf(node));
      if (node.val === params.insertValue) break;
      const address = params.insertValue < Number(node.val) ? node.left_addr : node.right_addr;
      node = step.nodes.find(item => item.addr === address);
    }
  }
  return { kind, ids: indices.filter(i => i >= 0).map(i => step.nodes[i]?.id).filter((id): id is string => !!id) };
}
