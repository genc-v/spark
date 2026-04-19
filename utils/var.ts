let _schedule: (() => void) | null = null

export function connectVars(schedule: () => void) {
  _schedule = schedule
}

export function scheduleRender() {
  _schedule?.()
}

export function createVar<V>(initial: V) {
  let _val = initial
  return {
    get value(): V {
      return _val
    },
    set value(v: V) {
      if (v === _val) return
      _val = v
      _schedule?.()
    },
  }
}
