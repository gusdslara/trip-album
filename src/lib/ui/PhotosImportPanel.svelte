<script lang="ts">
  import { Cloud, ExternalLink, FileArchive, FolderOpen, Images, KeyRound, LoaderCircle, ShieldCheck, X } from '@lucide/svelte';
  import {
    getEnvGoogleClientId,
    getGoogleClientId,
    isGoogleConfigured,
    preloadGoogle,
    setCustomGoogleClientId,
  } from '../google/auth';
  import { t } from '../i18n/index.svelte';
  import { GooglePhotosError, pickGooglePhotos, type PickerStep } from '../photos/google-photos';
  import { readTakeoutZip } from '../photos/takeout';
  import { album } from '../state/album.svelte';
  import { toasts } from '../state/toasts.svelte';
  import Panel from './Panel.svelte';

  interface Props {
    onclose: () => void;
    onopen: (tripId: string) => void;
    onplace: (files: File[]) => void;
  }
  let { onclose, onopen, onplace }: Props = $props();

  const hasEnvClientId = getEnvGoogleClientId() !== '';
  let customClientId = $state(getGoogleClientId());
  let configured = $state(isGoogleConfigured());
  let busy = $state(false);
  let statusText = $state('');
  let pickerUri = $state('');
  let errorText = $state('');
  let abortController = $state.raw<AbortController | null>(null);

  $effect(() => {
    if (configured) void preloadGoogle().catch(() => {});
  });

  function saveClientId(event: SubmitEvent) {
    event.preventDefault();
    setCustomGoogleClientId(customClientId);
    configured = isGoogleConfigured();
    errorText = '';
    if (configured) void preloadGoogle().catch(() => {});
  }

  function stepLabel(step: PickerStep, detail?: { done?: number; total?: number }): string {
    switch (step) {
      case 'auth':
        return t('gphotos.step.auth');
      case 'session':
        return t('gphotos.step.session');
      case 'waiting':
        return t('gphotos.step.waiting');
      case 'listing':
        return t('gphotos.step.listing');
      case 'downloading':
        return t('gphotos.step.downloading', { done: detail?.done ?? 0, total: detail?.total ?? 0 });
    }
  }

  function errorMessage(code: GooglePhotosError['code']): string {
    switch (code) {
      case 'cancelled':
        return t('error.cancelled');
      case 'denied':
        return t('gphotos.error.denied');
      case 'offline':
        return t('error.offline');
      case 'cors':
        return t('gphotos.error.cors');
      default:
        return t('error.failed');
    }
  }

  async function finalizeImport(located: { file: File; lat: number; lon: number; takenAt: number | null }[], unlocated: File[]) {
    let summary: { tripsCreated: number; photosAdded: number; countries: number; firstTripId?: string } = {
      tripsCreated: 0,
      photosAdded: 0,
      countries: 0,
    };
    if (located.length) {
      statusText = t('import.grouping', { done: 0, total: located.length });
      summary = await album.importLocated(located, ({ done, total }) => {
        statusText = t('import.grouping', { done, total });
      });
    }

    if (summary.photosAdded > 0) {
      toasts.show(
        t('import.done', {
          trips: summary.tripsCreated || 1,
          photos: summary.photosAdded,
          countries: summary.countries,
        }),
      );
    }

    if (unlocated.length) {
      onplace(unlocated);
      if (!located.length) toasts.show(t('place.noGps'));
    } else if (summary.firstTripId) {
      onopen(summary.firstTripId);
    } else {
      onclose();
    }
  }

  async function connectGooglePhotos() {
    if (busy) return;
    errorText = '';
    pickerUri = '';
    if (!configured) {
      errorText = t('gphotos.error.noClientId');
      return;
    }
    busy = true;
    abortController = new AbortController();
    try {
      const result = await pickGooglePhotos({
        signal: abortController.signal,
        onStep(step, detail) {
          statusText = stepLabel(step, detail);
          if (detail?.pickerUri) pickerUri = detail.pickerUri;
        },
      });
      if (!result.located.length && !result.unlocated.length) {
        statusText = '';
        toasts.show(t('gphotos.empty'));
        return;
      }
      await finalizeImport(result.located, result.unlocated);
    } catch (error) {
      if (error instanceof GooglePhotosError) {
        errorText = errorMessage(error.code);
      } else {
        console.error(error);
        errorText = t('error.failed');
      }
    } finally {
      abortController = null;
      busy = false;
      statusText = '';
      pickerUri = '';
    }
  }

  function cancelBusy() {
    abortController?.abort();
  }

  async function importTakeout(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || busy) return;
    busy = true;
    errorText = '';
    statusText = t('takeout.reading', { done: 0, total: 0 });
    try {
      const result = await readTakeoutZip(file, ({ done, total }) => {
        statusText = t('takeout.reading', { done, total });
      });
      if (!result.located.length && !result.unlocated.length) {
        errorText = t('takeout.empty');
        return;
      }
      await finalizeImport(result.located, result.unlocated);
    } catch (error) {
      console.error(error);
      errorText = t('error.corrupt');
    } finally {
      busy = false;
      statusText = '';
    }
  }

  async function importLocalBatch(event: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(event.currentTarget.files ?? [])].filter(
      (file) => file.type.startsWith('image/') || /\.(jpe?g|png|webp|hei[cf])$/i.test(file.name),
    );
    event.currentTarget.value = '';
    if (!files.length || busy) return;
    busy = true;
    errorText = '';
    statusText = t('import.scanning', { n: files.length });
    try {
      const result = await album.locateAll(files);
      await finalizeImport(result.located, result.unlocated);
    } catch (error) {
      console.error(error);
      errorText = t('error.failed');
    } finally {
      busy = false;
      statusText = '';
    }
  }
</script>

<Panel title={t('import.title')} {onclose}>
  <p class="flex items-start gap-2 rounded-control border border-line bg-space p-3 text-xs leading-relaxed text-muted">
    <ShieldCheck size={16} strokeWidth={1.75} class="mt-0.5 shrink-0 text-film" />
    <span>{t('import.intro')}</span>
  </p>

  {#if statusText}
    <div class="mt-4 flex items-center gap-2.5 rounded-control border border-line bg-space p-3 text-sm" role="status">
      <LoaderCircle size={18} class="shrink-0 animate-spin text-film" />
      <span class="min-w-0 flex-1 break-words">{statusText}</span>
      {#if abortController}
        <button type="button" class="icon-btn size-9" onclick={cancelBusy} aria-label={t('common.cancel')}>
          <X size={16} />
        </button>
      {/if}
    </div>
    {#if pickerUri}
      <a
        class="btn mt-2 w-full text-sm"
        href={pickerUri}
        target="_blank"
        rel="noopener"
      >
        <ExternalLink size={16} />{t('gphotos.openWindow')}
      </a>
    {/if}
  {/if}

  {#if errorText}
    <p class="mt-4 break-words rounded-control border border-danger bg-space p-3 text-sm leading-relaxed text-danger" role="alert">
      {errorText}
    </p>
  {/if}

  <!-- Opção 1: Google Photos Picker API -->
  <section class="mt-6 min-w-0 border-t border-line pt-5">
    <h3 class="field-label">{t('gphotos.section')}</h3>
    <p class="text-sm leading-relaxed text-muted">{t('gphotos.note')}</p>
    <button
      type="button"
      class="btn btn-film mt-3 w-full max-w-full py-2 text-center leading-snug"
      data-testid="google-photos-connect"
      disabled={busy}
      onclick={connectGooglePhotos}
    >
      <Cloud size={18} class="shrink-0" /><span class="min-w-0">{t('gphotos.connect')}</span>
    </button>

    {#if !hasEnvClientId}
      <details class="mt-3 min-w-0 rounded-control border border-line bg-space p-3" open={!configured}>
        <summary class="flex min-h-8 items-center gap-2 text-xs font-semibold text-muted">
          <KeyRound size={14} strokeWidth={1.75} class="shrink-0" /><span class="min-w-0 break-words">{configured ? t('gphotos.clientIdSaved') : t('gphotos.clientIdSetup')}</span>
        </summary>
        <form class="mt-2.5 space-y-2" onsubmit={saveClientId}>
          <input
            class="field min-w-0 text-sm"
            type="text"
            bind:value={customClientId}
            placeholder="xxxx.apps.googleusercontent.com"
            aria-label={t('gphotos.clientIdLabel')}
            data-testid="google-client-id-input"
          />
          <button type="submit" class="btn w-full max-w-full py-2 text-center text-sm leading-snug" data-testid="google-client-id-save">
            {t('gphotos.clientIdSave')}
          </button>
          <p class="break-words text-xs leading-relaxed text-muted">{t('gphotos.clientIdHint')}</p>
        </form>
      </details>
    {/if}
  </section>

  <!-- Opção 2: Google Takeout ZIP (GPS intacto 100% offline) -->
  <section class="mt-6 min-w-0 border-t border-line pt-5">
    <h3 class="field-label">{t('takeout.section')}</h3>
    <p class="text-sm leading-relaxed text-muted">{t('takeout.note')}</p>
    <label class="btn mt-3 w-full max-w-full py-2 text-center leading-snug has-focus-visible:outline-2 has-focus-visible:outline-film" aria-disabled={busy}>
      <FileArchive size={18} class="shrink-0" /><span class="min-w-0">{t('takeout.action')}</span>
      <input
        class="sr-only"
        type="file"
        accept=".zip,application/zip"
        disabled={busy}
        data-testid="takeout-zip-input"
        onchange={importTakeout}
      />
    </label>
  </section>

  <!-- Opção 3: Fotos ou pasta do aparelho -->
  <section class="mt-6 min-w-0 border-t border-line pt-5">
    <h3 class="field-label">{t('batch.section')}</h3>
    <p class="text-sm leading-relaxed text-muted">{t('batch.note')}</p>
    <div class="mt-3 grid gap-2">
      <label class="btn w-full max-w-full py-2 text-center leading-snug has-focus-visible:outline-2 has-focus-visible:outline-film" aria-disabled={busy}>
        <Images size={18} class="shrink-0" /><span class="min-w-0">{t('batch.files')}</span>
        <input
          class="sr-only"
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          disabled={busy}
          onchange={importLocalBatch}
        />
      </label>
      <label class="btn w-full max-w-full py-2 text-center leading-snug has-focus-visible:outline-2 has-focus-visible:outline-film" aria-disabled={busy}>
        <FolderOpen size={18} class="shrink-0" /><span class="min-w-0">{t('batch.folder')}</span>
        <input
          class="sr-only"
          type="file"
          multiple
          webkitdirectory
          disabled={busy}
          onchange={importLocalBatch}
        />
      </label>
    </div>
  </section>
</Panel>
