import type { State } from '../interfaces'

export const initialState: State = {}

export const reducers: Record<string, (s: State, payload?: unknown) => State> = {}
