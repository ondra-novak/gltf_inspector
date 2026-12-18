import type { TreeNode } from '../core/types'

export interface FlatRow {
  node: TreeNode
  depth: number
  hasChildren: boolean
  expanded: boolean
  cycle: boolean
}

/** Flatten tree into visible rows (iterative; expansion state is keyed by TreeNode identity). */
export function flattenTree(roots: TreeNode[], expanded: Set<TreeNode>): FlatRow[] {
  const rows: FlatRow[] = []
  const stack: { node: TreeNode; depth: number }[] = []
  for (let i = roots.length - 1; i >= 0; i--) stack.push({ node: roots[i], depth: 0 })
  while (stack.length) {
    const { node, depth } = stack.pop()!
    const cycle = !!node.cycle
    const hasChildren = !cycle && node.children.length > 0
    const isOpen = hasChildren && expanded.has(node)
    rows.push({ node, depth, hasChildren, expanded: isOpen, cycle })
    if (isOpen) for (let i = node.children.length - 1; i >= 0; i--) stack.push({ node: node.children[i], depth: depth + 1 })
  }
  return rows
}
