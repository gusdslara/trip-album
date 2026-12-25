export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
  action?: { label: string; run: () => void };
}

let next = 0;
class Toasts {
  items = $state<Toast[]>([]);
  show(text: string, options: { tone?: Toast['tone']; action?: Toast['action'] } = {}) {
    const id = ++next;
    this.items = [...this.items.filter((toast) => toast.text !== text), { id, text, tone: options.tone ?? 'info', action: options.action }];
    if (!options.action) setTimeout(() => this.dismiss(id), options.tone === 'error' ? 9000 : 5000);
  }
  dismiss(id: number) {
    this.items = this.items.filter((toast) => toast.id !== id);
  }
}
export const toasts = new Toasts();
