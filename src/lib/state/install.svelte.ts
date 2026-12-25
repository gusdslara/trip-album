interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

class Install {
  #event = $state.raw<InstallPromptEvent | null>(null);
  available = $derived(this.#event !== null);
  readonly standalone = matchMedia('(display-mode: standalone)').matches;
  /** O iOS não oferece instalação por botão: só dá para explicar o caminho. */
  readonly ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

  constructor() {
    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.#event = event as InstallPromptEvent;
    });
    addEventListener('appinstalled', () => (this.#event = null));
  }
  prompt = async () => {
    await this.#event?.prompt();
    this.#event = null;
  };
}
export const install = new Install();
