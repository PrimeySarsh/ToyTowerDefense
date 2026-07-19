import type { GameEventMap } from '../types/game'

type Listener<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void

export class TypedEventBus {
  private listeners = new Map<keyof GameEventMap, Set<(payload: never) => void>>()

  on<K extends keyof GameEventMap>(event: K, listener: Listener<K>): () => void {
    const bucket = this.listeners.get(event) ?? new Set()
    bucket.add(listener as (payload: never) => void)
    this.listeners.set(event, bucket)
    return () => bucket.delete(listener as (payload: never) => void)
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    this.listeners.get(event)?.forEach((listener) => listener(payload as never))
  }

  clear(): void {
    this.listeners.clear()
  }
}
