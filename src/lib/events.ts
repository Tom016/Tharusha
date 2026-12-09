import type { ServiceId } from '../data/services'
import { scrollToId } from './motion'

const EVENT = 'th:select-service'

export function bookService(id?: ServiceId) {
  if (id) window.dispatchEvent(new CustomEvent<ServiceId>(EVENT, { detail: id }))
  scrollToId('book')
}

export function onServiceSelected(cb: (id: ServiceId) => void) {
  const handler = (e: Event) => cb((e as CustomEvent<ServiceId>).detail)
  window.addEventListener(EVENT, handler)
  return () => window.removeEventListener(EVENT, handler)
}
