import type { Gltf, Model, Path, Ref, TreeNode } from './types'
import { getCollection, refTargetFor } from './schema'

const key = (collection: string, index: number) => `${collection}:${index}`

export function buildModel(input: unknown): Model {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('glTF root must be a JSON object')
  }
  const json = input as Gltf

  const byPath = new Map<string, Ref>()
  const from = new Map<string, Ref[]>()
  const to = new Map<string, Ref[]>()

  const add = (r: Ref) => {
    byPath.set(JSON.stringify(r.from), r)
    const tk = key(r.collection, r.index)
    ;(to.get(tk) ?? to.set(tk, []).get(tk)!).push(r)
    if (typeof r.from[0] === 'string' && typeof r.from[1] === 'number') {
      const fk = key(r.from[0], r.from[1])
      ;(from.get(fk) ?? from.set(fk, []).get(fk)!).push(r)
    }
  }

  const walk = (value: unknown, path: Path) => {
    if (typeof value === 'number') {
      const target = refTargetFor(path)
      if (target !== undefined) {
        const arr = getCollection(json, target)
        add({ from: path, collection: target, index: value, exists: Number.isInteger(value) && !!arr && value >= 0 && value < arr.length })
      }
    } else if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) walk(value[i], [...path, i])
    } else if (value !== null && typeof value === 'object') {
      for (const k of Object.keys(value)) walk((value as Record<string, unknown>)[k], [...path, k])
    }
  }
  walk(json, [])

  // Scene trees (iterative, to survive very deep chains)
  const nodes: Gltf[] = Array.isArray(json.nodes) ? json.nodes : []
  const reachable = new Set<number>()
  const buildTree = (rootIndex: number): TreeNode => {
    if (reachable.has(rootIndex)) return { index: rootIndex, children: [], shared: true }
    const root: TreeNode = { index: rootIndex, children: [] }
    reachable.add(rootIndex)
    const onPath = new Set<number>([rootIndex])
    // frame = node being expanded; `next` = position in its children list
    const stack: { node: TreeNode; next: number }[] = [{ node: root, next: 0 }]
    while (stack.length) {
      const top = stack[stack.length - 1]
      const kids: unknown = nodes[top.node.index]?.children
      if (!Array.isArray(kids) || top.next >= kids.length) {
        onPath.delete(top.node.index)
        stack.pop()
        continue
      }
      const c = kids[top.next++]
      if (!Number.isInteger(c) || c < 0 || c >= nodes.length) continue
      if (onPath.has(c)) { top.node.children.push({ index: c, children: [], cycle: true }); continue }
      // already expanded elsewhere: a stub, otherwise shared subtrees multiply exponentially
      if (reachable.has(c)) { top.node.children.push({ index: c, children: [], shared: true }); continue }
      const child: TreeNode = { index: c, children: [] }
      reachable.add(c)
      top.node.children.push(child)
      onPath.add(c)
      stack.push({ node: child, next: 0 })
    }
    return root
  }
  const scenes: Gltf[] = Array.isArray(json.scenes) ? json.scenes : []
  const sceneTrees = scenes.map((s, scene) => ({
    scene,
    roots: (Array.isArray(s?.nodes) ? (s.nodes as unknown[]) : [])
      .filter((n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < nodes.length)
      .map(buildTree),
  }))
  const orphanNodes = nodes.map((_, i) => i).filter((i) => !reachable.has(i))

  return {
    json,
    forward: (path) => byPath.get(JSON.stringify(path)),
    refsFrom: (c, i) => from.get(key(c, i)) ?? [],
    usedBy: (c, i) => to.get(key(c, i)) ?? [],
    sceneTrees,
    orphanNodes,
    collections: Object.keys(json).filter((k) => Array.isArray(json[k]) && json[k].length > 0),
  }
}
