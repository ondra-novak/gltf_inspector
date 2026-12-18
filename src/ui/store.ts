import { reactive, markRaw } from 'vue'
import { buildModel } from '../core/model'
import { BufferStore } from '../core/buffers'
import type { Model } from '../core/types'

export interface Selection {
  collection: string
  index: number
}

interface State {
  model: Model | null
  buffers: BufferStore | null
  error: string | null
  fileName: string
  view: string
  selection: Selection | null
  history: Selection[]
  pos: number
  bufferVersion: number
  bufferWarning: string | null
}

const initial = (): State => ({
  model: null, buffers: null, error: null, fileName: '', view: 'scene',
  selection: null, history: [], pos: -1, bufferVersion: 0, bufferWarning: null,
})

const state = reactive(initial()) as State

export const store = {
  get model() { return state.model },
  get buffers() { return state.buffers },
  get error() { return state.error },
  get fileName() { return state.fileName },
  get view() { return state.view },
  set view(v: string) { state.view = v },
  get selection() { return state.selection },
  get bufferVersion() { return state.bufferVersion },
  get bufferWarning() { return state.bufferWarning },
  get canBack() { return state.pos > 0 },
  get canForward() { return state.pos < state.history.length - 1 },

  reset() { Object.assign(state, initial()) },

  loadGltfText(text: string, fileName: string): void {
    Object.assign(state, initial())
    state.fileName = fileName
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch (e) {
      state.error = `Invalid JSON: ${(e as Error).message}`
      return
    }
    try {
      const model = buildModel(json)
      state.model = markRaw(model)
      state.buffers = markRaw(new BufferStore(model.json))
    } catch (e) {
      state.error = (e as Error).message
    }
  },

  select(collection: string, index: number): void {
    const cur = state.history[state.pos]
    if (cur && cur.collection === collection && cur.index === index) return
    state.history = [...state.history.slice(0, state.pos + 1), { collection, index }]
    state.pos = state.history.length - 1
    state.selection = state.history[state.pos]
  },
  back(): void {
    if (state.pos > 0) { state.pos--; state.selection = state.history[state.pos] }
  },
  forward(): void {
    if (state.pos < state.history.length - 1) { state.pos++; state.selection = state.history[state.pos] }
  },
  breadcrumb(): Selection[] {
    return state.history.slice(0, state.pos + 1)
  },

  /** Supply a .bin buffer; returns a warning text if its size does not match. */
  supplyBuffer(i: number, data: ArrayBuffer): string | undefined {
    if (!state.buffers) return undefined
    const { warning } = state.buffers.supply(i, data)
    state.bufferWarning = warning ?? null
    state.bufferVersion++
    return warning
  },
}
