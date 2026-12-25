import { archiveName, ArchiveError, createArchive, readArchive } from '../backup/archive';
import * as drive from '../backup/drive';
import { canShareFile, downloadFile, shareFile } from '../backup/share';
import { t, type MessageKey } from '../i18n/index.svelte';
import { album } from './album.svelte';
import { toasts } from './toasts.svelte';

const percent = (fraction: number) => ({ p: Math.round(fraction * 100) });

class Backup {
  /** Texto da etapa em andamento; vazio quando parado. */
  step = $state('');
  /** Arquivo pronto esperando um novo toque para abrir o menu de compartilhar. */
  ready = $state.raw<File | null>(null);
  /** Nome do arquivo baixado quando o aparelho não compartilha arquivos. */
  downloaded = $state('');
  remote = $state.raw<drive.DriveBackup[] | null>(null);

  async #run(work: () => Promise<void>) {
    if (this.step) return;
    this.downloaded = '';
    try {
      await work();
    } catch (error) {
      console.error(error);
      const code = error instanceof ArchiveError || error instanceof drive.DriveError ? error.code : 'failed';
      toasts.show(t(`error.${code}` satisfies MessageKey), { tone: 'error' });
    } finally {
      this.step = '';
    }
  }

  async #build() {
    this.step = t('backup.building', { p: 0 });
    const blob = await createArchive(album.sorted, album.getPhoto, (fraction) => (this.step = t('backup.building', percent(fraction))));
    return new File([blob], archiveName(), { type: 'application/zip' });
  }

  /** O botão principal: direto na conta Google quando configurado, senão pelo menu do aparelho. */
  toDrive = () =>
    this.#run(async () => {
      if (drive.driveConfigured) {
        this.step = t('backup.connecting');
        await drive.connect();
        const file = await this.#build();
        this.step = t('backup.uploading', { p: 0 });
        await drive.uploadBackup(file, (fraction) => (this.step = t('backup.uploading', percent(fraction))));
        album.markBackup();
        this.remote = null;
        toasts.show(t('backup.done'));
        return;
      }
      const file = await this.#build();
      if (canShareFile(file)) await this.#share(file);
      else {
        downloadFile(file);
        this.downloaded = file.name;
      }
    });

  async #share(file: File) {
    const result = await shareFile(file);
    this.ready = result === 'needs-tap' ? file : null;
    if (result !== 'shared') return;
    album.markBackup();
    toasts.show(t('backup.shared'));
  }

  sendReady = () => this.#run(async () => void (this.ready && (await this.#share(this.ready))));

  toFile = () =>
    this.#run(async () => {
      downloadFile(await this.#build());
      album.markBackup();
    });

  async #import(file: Blob) {
    this.step = t('file.reading', { p: 0 });
    const { trips, photos } = await readArchive(file, (fraction) => (this.step = t('file.reading', percent(fraction))));
    if (await album.merge(trips, photos)) toasts.show(t('file.imported', { trips: trips.length, photos: photos.length }));
  }

  fromFile = (file: Blob) => this.#run(() => this.#import(file));

  listRemote = () =>
    this.#run(async () => {
      this.step = t('backup.connecting');
      this.remote = await drive.listBackups();
    });

  fromDrive = (id: string) =>
    this.#run(async () => {
      this.step = t('backup.connecting');
      await this.#import(await drive.downloadBackup(id));
    });
}

export const backup = new Backup();
