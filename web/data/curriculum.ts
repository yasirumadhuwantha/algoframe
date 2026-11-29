import type { SimulationParams, StructureType } from '../types/traceTypes';

export interface Lesson {
  id: StructureType;
  week: number;
  title: string;
  description: string;
  principle: string;
  operations: string[];
  defaults: SimulationParams;
  exampleValues: number[];
}

export const OPERATION_LABELS: Record<string, string> = {
  define: 'Define (Initial)', add_vertex: 'Add Vertex', remove_vertex: 'Remove Vertex', add_edge: 'Add Edge', remove_edge: 'Remove Edge', bfs: 'Breadth-First Search', dfs: 'Depth-First Search',
  insert: 'Insert', delete: 'Delete', search: 'Search', access: 'Access by Index',
  push: 'Push', pop: 'Pop', peek: 'Peek', enqueue: 'Enqueue', dequeue: 'Dequeue', inorder: 'Inorder Traversal',
};

const lesson = (id: StructureType, week: number, title: string, description: string, principle: string,
  operations: string[], values: number[], insertValue = 67): Lesson => ({
    id, week, title, description, principle, operations: ['define', ...operations], exampleValues: values,
    defaults: { structure: id, operation: 'define', values: [], insertValue, insertIndex: 0, capacity: id === 'hash_table' ? 7 : 6, payloadValue: 99, frontIndex: 0, edges: [], targetVertex: 1 },
  });

export const LESSONS: Lesson[] = [
  lesson('dynamic_array', 1, 'Arrays', 'Follow indexed access, element shifts, and buffer growth.', 'Contiguous Slots · Index-Based Access', ['insert', 'delete', 'search', 'access'], [10, 20, 30, 40], 25),
  lesson('singly_linked_list', 2, 'Singly Linked List', 'Walk references, insert a node, and reconnect links when deleting.', 'Scattered Nodes · One-Way References', ['insert', 'delete', 'search'], [14, 29, 42]),
  lesson('doubly_linked_list', 2, 'Doubly Linked List', 'Keep both next and previous references consistent.', 'Two-Way References · Predecessor Traversal', ['insert', 'delete', 'search'], [14, 29, 42]),
  lesson('stack', 3, 'Stacks', 'Push and pop at the top, with explicit full and empty checks.', 'LIFO · Last in, First Out', ['push', 'pop', 'peek'], [10, 20, 30], 40),
  lesson('queue', 4, 'Queues', 'Watch front and rear wrap around a fixed circular buffer.', 'FIFO · First in, First Out', ['enqueue', 'dequeue', 'peek'], [10, 20, 30], 40),
  lesson('binary_tree', 5, 'Trees', 'Compare keys, reconnect subtrees, and explore inorder traversal.', 'Unbalanced BST · left < node < right', ['insert', 'delete', 'search', 'inorder'], [50, 29, 75, 14, 42]),
  lesson('hash_table', 6, 'Hash Tables', 'Hash integer keys into buckets and resolve collisions by chaining.', 'key % capacity · Separate Chaining', ['insert', 'delete', 'search'], [10, 17, 24], 31),
  lesson('graph', 7, 'Graphs', 'Connect vertices, edit edges, and follow breadth-first or depth-first traversal.', 'Undirected Graph · Adjacency Lists', ['add_vertex', 'remove_vertex', 'add_edge', 'remove_edge', 'bfs', 'dfs'], [0, 1, 2, 3, 4], 0),
];
