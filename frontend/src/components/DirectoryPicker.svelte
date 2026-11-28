<script lang="ts">
  import { t } from '$lib/i18n';
  import Button from '$components/ui/Button.svelte';
  import type { RelayConnectionView } from '$lib/types';

  let {
    connection,
    cwd,
    listId,
    labelId,
    element = $bindable(),
    open = $bindable(false),
    onselect,
    notice = '',
    emptyNotice = '',
  }: {
    connection: Pick<RelayConnectionView, 'directoryBrowser' | 'directoryLoading' | 'directoryError'> | undefined;
    cwd: string;
    listId: string;
    labelId: string;
    element?: HTMLDivElement;
    open?: boolean;
    onselect: (path: string) => void;
    notice?: string;
    emptyNotice?: string;
  } = $props();
</script>

<div bind:this={element} class:open class="directory-browser" aria-labelledby={labelId}>
  <div class="directory-toolbar">
    <Button
      size="icon"
      variant="secondary"
      aria-label={$t('Open parent directory')}
      disabled={!connection?.directoryBrowser?.parent}
      onclick={() => connection?.directoryBrowser?.parent && onselect(connection.directoryBrowser.parent)}
    >↑</Button>
    <button
      class="directory-current"
      type="button"
      aria-expanded={open}
      aria-controls={listId}
      onclick={() => { open = !open; }}
    >
      <span>{connection?.directoryBrowser?.current.label || cwd || (connection?.directoryLoading ? $t('Loading…') : $t('Unavailable'))}</span>
      <span aria-hidden="true">⌄</span>
    </button>
  </div>
  {#if open}
    <div id={listId} class="directory-list" aria-label={$t('Subdirectories')}>
      {#if notice}
        <p>{notice}</p>
      {:else if connection?.directoryLoading}
        <p>{$t('Loading folders…')}</p>
      {:else if connection?.directoryError}
        <p role="alert">{$t(connection.directoryError)}</p>
      {:else}
        {#if connection?.directoryBrowser?.parent}
          <button type="button" onclick={() => onselect(connection.directoryBrowser?.parent || '')}>{$t('↰ Parent folder')}</button>
        {/if}
        {#each connection?.directoryBrowser?.directories || [] as directory (directory.path)}
          <button type="button" onclick={() => onselect(directory.path)}>📁 {directory.name}</button>
        {/each}
        {#if emptyNotice && connection?.directoryBrowser && !connection.directoryBrowser.directories.length}
          <p>{emptyNotice}</p>
        {/if}
      {/if}
    </div>
  {/if}
</div>
