import { describe, test, expect } from 'vitest'
import { flattenTree } from '../src/ui/flatten'
import { summaryOf } from '../src/ui/summary'
import { buildModel } from '../src/core/model'
import type { TreeNode } from '../src/core/types'

const tree = (): TreeNode[] => buildModel({ scenes: [{ nodes: [0] }], nodes: [{ children: [1, 2] }, { children: [3] }, {}, {}] }).sceneTrees[0].roots

describe('flattenTree', () => {
  test('collapsed shows only roots, marked as having children', () => {
    const rows = flattenTree(tree(), new Set())
    expect(rows.map((r) => [r.node.index, r.depth, r.hasChildren, r.expanded])).toEqual([[0, 0, true, false]])
  })

  test('expanded nodes list their children in order with depth', () => {
    const roots = tree()
    const rows = flattenTree(roots, new Set([roots[0], roots[0].children[0]]))
    expect(rows.map((r) => [r.node.index, r.depth])).toEqual([[0, 0], [1, 1], [3, 2], [2, 1]])
  })

  test('a node with two parents gets a row under each', () => {
    const roots = buildModel({ scenes: [{ nodes: [0, 1] }], nodes: [{ children: [2] }, { children: [2] }, {}] }).sceneTrees[0].roots
    const rows = flattenTree(roots, new Set(roots))
    expect(rows.map((r) => r.node.index)).toEqual([0, 2, 1, 2])
    expect(rows[1].node).not.toBe(rows[3].node)
  })

  test('RF: cycle node never expands and has no children', () => {
    const roots = buildModel({ scenes: [{ nodes: [0] }], nodes: [{ children: [1] }, { children: [0] }] }).sceneTrees[0].roots
    const cyc = roots[0].children[0].children[0]
    const rows = flattenTree(roots, new Set([roots[0], roots[0].children[0], cyc]))
    const last = rows[rows.length - 1]
    expect(last).toMatchObject({ cycle: true, hasChildren: false, expanded: false })
  })

  test('RF: 10000-deep chain fully expanded flattens without overflow', () => {
    const nodes = Array.from({ length: 10000 }, (_, i) => (i < 9999 ? { children: [i + 1] } : {}))
    const roots = buildModel({ scenes: [{ nodes: [0] }], nodes }).sceneTrees[0].roots
    const expanded = new Set<TreeNode>()
    for (let n: TreeNode | undefined = roots[0]; n; n = n.children[0]) expanded.add(n)
    expect(flattenTree(roots, expanded)).toHaveLength(10000)
  })
})

describe('summaryOf', () => {
  test('prefers name, then type-specific hints', () => {
    expect(summaryOf('nodes', { name: 'Armature' })).toBe('Armature')
    expect(summaryOf('accessors', { type: 'VEC3', count: 24, componentType: 5126 })).toBe('VEC3 FLOAT × 24')
    expect(summaryOf('bufferViews', { buffer: 0, byteLength: 96 })).toBe('buffer 0 · 96 B')
    expect(summaryOf('buffers', { uri: 'a.bin', byteLength: 10 })).toBe('a.bin')
    expect(summaryOf('meshes', { primitives: [{}, {}] })).toBe('2 primitives')
    expect(summaryOf('scenes', {})).toBe('')
  })
})
