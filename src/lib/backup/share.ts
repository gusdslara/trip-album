/** Menu de compartilhar do sistema. O Google Drive aparece nele quando está instalado. */
export function canShareFile(file: File) {
  return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true;
}

/** Muitos desktops não compartilham arquivos ZIP; aí o backup é baixado. */
export const sharesArchives = () => canShareFile(new File(['PK'], 'teste.zip', { type: 'application/zip' }));

export type ShareResult = 'shared' | 'cancelled' | 'needs-tap';

export async function shareFile(file: File): Promise<ShareResult> {
  try {
    await navigator.share({ files: [file], title: file.name });
    return 'shared';
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    if (name === 'AbortError') return 'cancelled';
    // Montar o arquivo demorou mais que a validade do toque: basta tocar de novo.
    if (name === 'NotAllowedError') return 'needs-tap';
    throw error;
  }
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
