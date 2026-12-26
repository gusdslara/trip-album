/** Detecta o modo de entrada atual (touch, mouse ou teclado) para adaptar dicas e controles. */

export type InputMode = 'touch' | 'mouse' | 'keyboard';

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

function initialMode(): InputMode {
  if (typeof matchMedia === 'undefined') return 'mouse';
  return matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
}

class InputState {
  mode = $state<InputMode>(initialMode());
  isTouch = $derived(this.mode === 'touch');
  #listening = false;

  constructor() {
    this.start();
  }

  start() {
    if (this.#listening || typeof window === 'undefined') return;
    this.#listening = true;
    window.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType === 'touch' || event.pointerType === 'pen') {
          this.mode = 'touch';
        } else if (event.pointerType === 'mouse') {
          this.mode = 'mouse';
        }
      },
      { passive: true },
    );
    window.addEventListener(
      'keydown',
      (event) => {
        if (isTypingTarget(event.target)) return;
        if (event.key.length === 1 || event.key.startsWith('Arrow') || event.key === 'Tab' || event.key === 'Enter' || event.key === 'Escape') {
          this.mode = 'keyboard';
        }
      },
      { passive: true },
    );
  }
}

export const input = new InputState();
