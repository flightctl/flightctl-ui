/**
 * Framework-agnostic navigation guard used when react-router Prompt/useBlocker
 * are unavailable (e.g. OpenShift Console BrowserRouter) or retired for a
 * single shared leave-confirmation path.
 */
/** Wording of the leave confirmation, for a page that needs more than the default unsaved-changes message. */
export type NavigationLockMessage = {
  title: string;
  body: string;
  proceedLabel: string;
};

export class NavigationGuardController {
  private locks: { message?: NavigationLockMessage }[] = [];
  private pending: (() => void) | null = null;
  private readonly listeners = new Set<() => void>();

  get isLocked(): boolean {
    return this.locks.length > 0;
  }

  /** The message of the most recent lock that has one. The default message is used otherwise. */
  get message(): NavigationLockMessage | undefined {
    for (let i = this.locks.length - 1; i >= 0; i -= 1) {
      if (this.locks[i].message) {
        return this.locks[i].message;
      }
    }
    return undefined;
  }

  get isBlocked(): boolean {
    return this.pending !== null;
  }

  /** Add a lock while a dirty form is mounted, optionally with its own message. Returns unregister. */
  register(message?: NavigationLockMessage): () => void {
    const lock = { message };
    this.locks.push(lock);
    this.notify();
    return () => {
      this.locks = this.locks.filter((current) => current !== lock);
      if (this.locks.length === 0) {
        this.pending = null;
      }
      this.notify();
    };
  }

  /**
   * Run `navigate` immediately when unlocked; otherwise hold it until
   * proceed() or reset().
   */
  tryNavigate(run: () => void): void {
    if (!this.isLocked) {
      run();
      return;
    }
    this.pending = run;
    this.notify();
  }

  proceed(): void {
    const fn = this.pending;
    this.pending = null;
    this.notify();
    fn?.();
  }

  reset(): void {
    this.pending = null;
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }
}
