<script lang="ts">
  import { CloudUpload, Download, ExternalLink, FolderOpen, History, LoaderCircle, MonitorDown, Send } from '@lucide/svelte';
  import { driveConfigured, preloadGoogle } from '../backup/drive';
  import { sharesArchives } from '../backup/share';
  import { formatBytes, formatDateTime, i18n, languages, t } from '../i18n/index.svelte';
  import { album } from '../state/album.svelte';
  import { backup } from '../state/backup.svelte';
  import { install } from '../state/install.svelte';
  import Panel from './Panel.svelte';

  interface Props {
    backend: string;
    onclose: () => void;
  }
  let { backend, onclose }: Props = $props();

  const hint = driveConfigured ? 'backup.driveHint' : sharesArchives() ? 'backup.shareHint' : 'backup.downloadHint';
  const empty = $derived(album.trips.length === 0);
  const busy = $derived(backup.step !== '');
  let used = $state(0);
  $effect(() => {
    void album.trips;
    void navigator.storage?.estimate?.().then((estimate) => (used = estimate.usage ?? 0));
  });
  $effect(() => {
    if (driveConfigured) preloadGoogle().catch(() => {});
  });

  function open(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) void backup.fromFile(file);
  }
</script>

<Panel title={t('backup.title')} {onclose}>
  <section>
    {#if backup.ready}
      <button class="btn btn-film w-full" onclick={backup.sendReady} disabled={busy}><Send size={20} />{t('backup.tapToSend')}</button>
    {:else}
      <button class="btn btn-film w-full" onclick={backup.toDrive} disabled={busy || empty}>
        {#if busy}<LoaderCircle size={20} class="animate-spin" />{backup.step}{:else}<CloudUpload size={20} />{t('backup.drive')}{/if}
      </button>
    {/if}
    <p class="mt-3 text-sm text-muted">{empty ? t('backup.empty') : t(hint)}</p>
    {#if backup.downloaded}
      <div class="mt-3 border-l-2 border-film pl-3 text-sm" role="status">
        <p>{t('backup.downloaded', { name: backup.downloaded })}</p>
        <a class="inline-flex min-h-11 items-center gap-1.5 font-semibold text-film underline underline-offset-4" href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener">{t('backup.openDrive')}<ExternalLink size={16} /></a>
      </div>
    {/if}
    {#if !empty}
      <p class="mt-3 text-sm">
        {album.lastBackup ? t('backup.last', { when: formatDateTime(album.lastBackup) }) : t('backup.never')}
        {#if album.lastBackup && album.lastChange > album.lastBackup}<span class="text-film">{t('backup.changed')}</span>{/if}
      </p>
    {/if}
    {#if driveConfigured}
      <button class="btn mt-4 w-full" onclick={backup.listRemote} disabled={busy}><History size={20} />{t('drive.restore')}</button>
      {#if backup.remote}
        <ul class="mt-2">
          {#each backup.remote as item (item.id)}
            <li>
              <button class="flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-3 text-left hover:bg-raised disabled:opacity-55" disabled={busy} onclick={() => backup.fromDrive(item.id)}>
                <span>{formatDateTime(item.createdTime)}</span><span class="text-sm text-muted">{formatBytes(Number(item.size))}</span>
              </button>
            </li>
          {:else}
            <li class="px-3 py-2 text-sm text-muted">{t('drive.empty')}</li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>

  <section class="mt-8 border-t border-line pt-6">
    <h3 class="font-semibold">{t('file.section')}</h3>
    <div class="mt-3 grid gap-2">
      <button class="btn" onclick={backup.toFile} disabled={busy || empty}><Download size={20} />{t('file.export')}</button>
      <label class="btn has-focus-visible:outline-2 has-focus-visible:outline-film">
        <FolderOpen size={20} />{t('file.import')}
        <input class="sr-only" type="file" accept=".zip,application/zip" onchange={open} disabled={busy} />
      </label>
    </div>
    <p class="mt-3 text-sm text-muted">{t('file.note')}</p>
  </section>

  <section class="mt-8 space-y-4 border-t border-line pt-6">
    {#if install.available}
      <button class="btn w-full" onclick={install.prompt}><MonitorDown size={20} />{t('install.action')}</button>
    {:else if install.ios && !install.standalone}
      <p class="text-sm">{t('install.ios')}</p>
    {/if}
    <label class="block">
      <span class="field-label">{t('settings.language')}</span>
      <select class="field" bind:value={() => i18n.lang, (value) => (i18n.lang = value)}>
        {#each languages as language (language.value)}<option value={language.value}>{language.label}</option>{/each}
      </select>
    </label>
    <p class="text-sm text-muted">
      {t('settings.storage', { used: formatBytes(used) })}{#if backend}<br />{t('settings.graphics', { backend })}{/if}
    </p>
  </section>
</Panel>
