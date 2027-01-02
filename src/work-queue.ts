type Ticket = {
  active: () => boolean;
  resolve: (release: (() => void) | undefined) => void;
  waiting: () => void;
  reject: (error: unknown) => void;
};

// Only the owner starts work. A previous native export can outlive the JS process.
export function createWorkQueue(
  exportRunning: () => Promise<boolean>,
  delay = 400,
) {
  const tickets: Ticket[] = [];
  let occupied = false;
  let polling = false;
  const listeners = new Set<() => void>();
  const busy = () => occupied || tickets.length > 0;
  const notify = () => {
    for (const listener of listeners) listener();
  };
  function removeCancelled() {
    for (let i = tickets.length - 1; i >= 0; i--) {
      if (!tickets[i].active()) tickets.splice(i, 1)[0].resolve(undefined);
    }
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function pump() {
    if (polling) return;
    clearTimeout(timer);
    polling = true;
    try {
      removeCancelled();
      if (occupied || !tickets.length) return;
      if (await exportRunning()) {
        tickets[0]?.waiting();
        return;
      }
      removeCancelled();
      const ticket = tickets.shift();
      if (!ticket) return;
      occupied = true;
      let released = false;
      ticket.resolve(() => {
        if (released) return;
        released = true;
        occupied = false;
        void pump();
      });
    } catch (error) {
      tickets.shift()?.reject(error);
    } finally {
      polling = false;
      notify();
      if (tickets.length) timer = setTimeout(pump, delay);
    }
  }
  return {
    busy,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    acquire(active: () => boolean, waiting: () => void = () => {}) {
      return new Promise<(() => void) | undefined>((resolve, reject) => {
        if (!active()) return resolve(undefined);
        let announced = false;
        const ticket = {
          resolve,
          reject,
          active,
          waiting: () => {
            if (!announced && active()) {
              announced = true;
              waiting();
            }
          },
        };
        if (busy()) ticket.waiting();
        tickets.push(ticket);
        notify();
        void pump();
      });
    },
  };
}
