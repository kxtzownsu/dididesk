type Listener<Value> = (value: Value) => void;
type Listeners<Events> = { [Name in keyof Events]?: Set<Listener<Events[Name]>> };

export class Emitter<Events extends object> {
  private listeners: Listeners<Events> = {};

  on<Name extends keyof Events>(name: Name, listener: Listener<Events[Name]>): () => void {
    const registered = (this.listeners[name] ??= new Set());
    registered.add(listener);
    return () => {
      registered.delete(listener);
    };
  }

  emit<Name extends keyof Events>(name: Name, value: Events[Name]): void {
    for (const listener of [...(this.listeners[name] ?? [])]) {
      try {
        listener(value);
      } catch (error) {
        reportError(error);
      }
    }
  }

  clear(): void {
    this.listeners = {};
  }
}
