const store = new Map()

export const adminCache = {
  get(key) {
    return store.get(key)
  },
  set(key, value) {
    store.set(key, value)
  },
  has(key) {
    return store.has(key)
  },
  del(key) {
    store.delete(key)
  },
}
