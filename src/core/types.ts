export type Path = (string | number)[]
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Gltf = Record<string, any>

export interface Ref {
  from: Path
  collection: string
  index: number
  exists: boolean
}

export interface TreeNode {
  index: number
  children: TreeNode[]
  cycle?: boolean
  /** node already expanded elsewhere in the tree (multiple parents); shown as a stub */
  shared?: boolean
}

export interface Model {
  json: Gltf
  forward(path: Path): Ref | undefined
  refsFrom(collection: string, index: number): Ref[]
  usedBy(collection: string, index: number): Ref[]
  sceneTrees: { scene: number; roots: TreeNode[] }[]
  orphanNodes: number[]
  collections: string[]
}
