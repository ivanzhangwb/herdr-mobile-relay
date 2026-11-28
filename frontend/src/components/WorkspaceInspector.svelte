<script lang="ts">
  import { locale, t } from '$lib/i18n';
  import { tick } from 'svelte';
  import CodeTokens from '$components/CodeTokens.svelte';
  import { fileLanguage, fitsSyntaxBudget, loadCodeColours, type LoadSyntax, type ScanCode } from '$lib/code-reading';
  import Button from '$components/ui/Button.svelte';
  import type { FileTarget } from '$lib/file-links';
  import { loadWorkspaceTree, loadWorkspaceFile, loadWorkspaceGitStatus, loadWorkspaceGitDiff, type WorkspaceFileTarget } from '$lib/workspace-inspection';
  import type { Agent, WorkspaceFile, WorkspaceGitDiff, WorkspaceGitStatus, WorkspaceTree } from '$lib/types';

  let {
    open = $bindable(false),
    agent,
    fileTarget,
    loadSyntax,
  }: {
    open?: boolean;
    agent: Agent | null;
    fileTarget: WorkspaceFileTarget | null;
    loadSyntax: LoadSyntax;
  } = $props();

  let dialog = $state<HTMLDialogElement>();
  let textarea = $state<HTMLTextAreaElement>();
  let mirror = $state<HTMLElement>();
  let diffElement = $state<HTMLElement>();
  let forcedColours = $state(false);
  const numbers = $derived(new Intl.NumberFormat($locale));
  const percent = $derived(new Intl.NumberFormat($locale, { style: 'percent' }));
  let query = $state('');
  let section = $state<'files' | 'changes'>('files');
  let tree = $state<WorkspaceTree | null>(null);
  let git = $state<WorkspaceGitStatus | null>(null);
  let preview = $state<WorkspaceFile | WorkspaceGitDiff | null>(null);
  let previewKind = $state<'file' | 'diff'>('file');
  let previewLine = $state(0);
  let selectedPath = $state('');
  let loading = $state(false);
  let previewLoading = $state(false);
  let treeError = $state('');
  let previewError = $state<{ message: string; path?: string } | null>(null);
  const error = $derived(previewError
    ? previewError.path !== undefined
      ? $t('Could not open {path}: {message}', { path: previewError.path, message: $t(previewError.message) })
      : $t(previewError.message)
    : !fileTarget && section === 'files' ? $t(treeError) : '');
  let gitReason = $state('');
  let workspaceGeneration = 0;
  let previewGeneration = 0;
  let loadedIdentity = '';
  let sidebarOpen = $state(true);
  let sidebarSwipe: { pointerId: number; x: number; y: number } | null = null;
  const MIN_DIFF_ZOOM = 0.7;
  const MAX_DIFF_ZOOM = 2.5;
  const DIFF_ZOOM_STEP = 0.15;
  let diffZoom = $state(1);
  const diffPointers = new Map<number, { x: number; y: number }>();
  let diffPinch: { distance: number; zoom: number } | null = null;

  const filteredEntries = $derived((tree?.entries || []).filter((entry) => {
    const needle = query.trim().toLocaleLowerCase();
    return !needle || entry.path.toLocaleLowerCase().includes(needle);
  }));
  const filteredChanges = $derived((git?.files || []).filter((entry) => {
    const needle = query.trim().toLocaleLowerCase();
    return !needle || `${entry.path} ${entry.original_path || ''}`.toLocaleLowerCase().includes(needle);
  }));

  $effect(() => {
    if (open && dialog && !dialog.open) dialog.showModal();
  });

  $effect(() => {
    if (!open) return;
    const media = window.matchMedia('(forced-colors: active)');
    const update = () => { forcedColours = media.matches; };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });

  $effect(() => {
    const target = agent;
    if (open && fileTarget && (!target || target.pane_id !== fileTarget.pane_id || target.cwd !== fileTarget.cwd)) {
      close();
      return;
    }
    const identity = target ? `${target.pane_id}\u0000${String(target.cwd || '')}` : '';
    if (!open || !target) {
      loadedIdentity = '';
      return;
    }
    if (identity === loadedIdentity) return;
    loadedIdentity = identity;
    void loadWorkspace(target);
  });

  function close() {
    workspaceGeneration += 1;
    previewGeneration += 1;
    loadedIdentity = '';
    loading = false;
    previewLoading = false;
    open = false;
  }

  function cancel(event: Event) {
    event.preventDefault();
    close();
  }

  function capturePointer(event: PointerEvent) {
    const target = event.currentTarget;
    if (!(target instanceof HTMLElement)) return;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events and older webviews may not register an active pointer.
    }
  }

  function releasePointer(event: PointerEvent) {
    const target = event.currentTarget;
    if (!(target instanceof HTMLElement) || !target.hasPointerCapture(event.pointerId)) return;
    try {
      target.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer can be released by the browser before this handler runs.
    }
  }

  function startSidebarSwipe(event: PointerEvent) {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    sidebarSwipe = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    capturePointer(event);
  }

  function finishSidebarSwipe(event: PointerEvent) {
    if (!sidebarSwipe || sidebarSwipe.pointerId !== event.pointerId) return;
    const start = sidebarSwipe;
    sidebarSwipe = null;
    releasePointer(event);
    const horizontal = start.x - event.clientX;
    const vertical = Math.abs(start.y - event.clientY);
    if (horizontal < 48 || horizontal < vertical * 1.25) return;
    event.preventDefault();
    sidebarOpen = false;
  }

  function cancelSidebarSwipe() {
    sidebarSwipe = null;
  }
  function setDiffZoom(value: number) {
    diffZoom = Math.min(MAX_DIFF_ZOOM, Math.max(MIN_DIFF_ZOOM, value));
  }

  function resetDiffZoom() {
    diffZoom = 1;
    diffPointers.clear();
    diffPinch = null;
  }

  function diffPointerDistance(): number {
    const points = [...diffPointers.values()];
    if (points.length !== 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  function startDiffPinch(event: PointerEvent) {
    if (event.pointerType !== 'touch' || diffPointers.size >= 2) return;
    diffPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    capturePointer(event);
    const distance = diffPointerDistance();
    if (distance > 0) diffPinch = { distance, zoom: diffZoom };
  }

  function moveDiffPinch(event: PointerEvent) {
    if (!diffPointers.has(event.pointerId)) return;
    diffPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!diffPinch || diffPointers.size !== 2) return;
    const distance = diffPointerDistance();
    if (distance <= 0) return;
    event.preventDefault();
    setDiffZoom(diffPinch.zoom * distance / diffPinch.distance);
  }

  function finishDiffPinch(event: PointerEvent) {
    if (!diffPointers.delete(event.pointerId)) return;
    releasePointer(event);
    diffPinch = null;
  }

  function zoomDiffWheel(event: WheelEvent) {
    if (!event.ctrlKey) return;
    event.preventDefault();
    setDiffZoom(diffZoom * Math.exp(-event.deltaY * 0.01));
  }

  let scanner = $state<ScanCode | null>(null);
  const fileText = $derived(preview && 'kind' in preview && preview.kind === 'text' ? preview.text : undefined);
  const diffText = $derived(preview && 'diff' in preview ? preview.diff : undefined);
  const language = $derived.by(() => {
    const text = fileText ?? diffText;
    if (!open || !preview || !text || (fileText && forcedColours)) return;
    const language = fileLanguage(preview.path);
    return language && fitsSyntaxBudget(text) ? language : undefined;
  });
  $effect(() => {
    const current = preview;
    if (!current || !language || scanner || (diffText && !diffElement)) return;
    return loadCodeColours(diffElement, loadSyntax, scan => { scanner = scan; });
  });

  const fileTokens = $derived(language && scanner && fileText ? scanner(fileText.replace(/\r\n?/g, '\n'), language) : null);
  const diffRows = $derived.by(() => {
    if (!diffText) return [];
    let inHunk = false;
    return diffText.split('\n').map(line => {
      const sign = line[0];
      let tone = 'diff-context';
      let body = false;
      if (line.startsWith('@@')) {
        inHunk = true;
        tone = 'diff-hunk';
      } else if (line.startsWith('\\ ')) tone = 'diff-note';
      else if (inHunk && (!line || sign === '+' || sign === '-' || sign === ' ')) {
        body = Boolean(line);
        tone = sign === '+' ? 'diff-addition' : sign === '-' ? 'diff-deletion' : 'diff-context';
      } else {
        inHunk = false;
        if (line.startsWith('--- ') || line.startsWith('+++ ')) tone = 'diff-file';
        else if (/^(?:diff --git|index|(?:new|deleted) file mode|similarity index|rename (?:from|to)|Binary files) /u.test(line)) tone = 'diff-meta';
        else if (sign === '+' || sign === '-') tone = sign === '+' ? 'diff-addition' : 'diff-deletion';
      }
      const tokens = body && language && scanner ? scanner(line.slice(1), language) : null;
      return { line, sign, tone, tokens };
    });
  });

  function syncMirror() {
    if (!textarea || !mirror) return;
    mirror.style.transform = `translate(${-textarea.scrollLeft}px, ${-textarea.scrollTop}px)`;
  }

  $effect(() => {
    if (textarea && mirror) syncMirror();
  });


  async function loadWorkspace(target: Agent) {
    const current = ++workspaceGeneration;
    previewGeneration += 1;
    query = '';
    sidebarOpen = !fileTarget;
    section = 'files';
    tree = null;
    git = null;
    preview = null;
    previewLine = 0;
    previewLoading = false;
    selectedPath = '';
    resetDiffZoom();
    treeError = '';
    previewError = null;
    gitReason = '';
    loading = true;
    if (fileTarget) void showPreview(fileTarget.path, 'file', fileTarget);
    const [treeResult, gitResult] = await Promise.allSettled([
      loadWorkspaceTree(target),
      loadWorkspaceGitStatus(target),
    ]);
    if (current !== workspaceGeneration) return;
    if (treeResult.status === 'fulfilled') tree = treeResult.value;
    else treeError = (treeResult.reason as Error).message;
    if (gitResult.status === 'fulfilled') {
      git = gitResult.value;
      if (!git.available) gitReason = 'This workspace is not inside a Git repository.';
    } else {
      git = { available: false, files: [] };
      gitReason = gitResult.reason instanceof Error
        ? gitResult.reason.message
        : 'Git status could not be read.';
    }
    loading = false;
  }

  async function showPreview(path: string, kind: 'file' | 'diff', link?: FileTarget) {
    if (!agent) return;
    const current = ++previewGeneration;
    selectedPath = path;
    preview = null;
    previewLine = 0;
    previewKind = kind;
    resetDiffZoom();
    previewError = null;
    previewLoading = true;
    try {
      const next = await (kind === 'file'
        ? loadWorkspaceFile(agent, path)
        : loadWorkspaceGitDiff(agent, path));
      if (current === previewGeneration) preview = next;
    } catch (loadError) {
      if (current === previewGeneration) {
        const message = (loadError as Error).message;
        if (message || link) previewError = { message, path: link ? path : undefined };
      }
    } finally {
      if (current === previewGeneration) previewLoading = false;
    }
    if (!link?.line) return;
    await tick();
    if (current === previewGeneration && textarea) showLine(textarea, link.line);
  }

  function showLine(element: HTMLTextAreaElement, line: number) {
    const lines = element.value.split('\n');
    if (line > lines.length) return;
    let start = 0;
    for (let index = 0; index < line - 1; index += 1) start += lines[index].length + 1;
    element.setSelectionRange(start, start + lines[line - 1].length);
    const { paddingTop, lineHeight } = getComputedStyle(element);
    element.scrollTop = parseFloat(paddingTop) + (line - 1) * parseFloat(lineHeight);
    syncMirror();
    previewLine = line;
  }

  function selectSection(next: 'files' | 'changes') {
    if (section === next) return;
    previewGeneration += 1;
    previewLoading = false;
    section = next;
    sidebarOpen = true;
    preview = null;
    previewLine = 0;
    selectedPath = '';
    resetDiffZoom();
    previewError = null;
  }

  function statusLabel(status: string): string {
    if (status === '??') return $t('New');
    if (status.includes('D')) return $t('Deleted');
    if (status.includes('R')) return $t('Renamed');
    if (status.includes('A')) return $t('Added');
    if (status.includes('M')) return $t('Modified');
    return status.trim() || $t('Changed');
  }

  function pathDepth(path: string): number {
    return Math.min(8, Math.max(0, path.split('/').length - 1));
  }
</script>

{#if open}
  <dialog bind:this={dialog} class="workspace-dialog" aria-labelledby="workspace-dialog-title" oncancel={cancel} onclose={close}>
    <div class="workspace-inspector">
      <header>
        <div>
          <h2 id="workspace-dialog-title">{$t('Workspace')}</h2>
          <p>{String(agent?.cwd || $t('Workspace unavailable'))}</p>
        </div>
        <Button variant="ghost" size="icon" class="workspace-close" aria-label={$t('Close workspace inspector')} onclick={close}>×</Button>
      </header>

      <div class="workspace-toolbar">
        <div class="workspace-section-tabs" role="tablist" aria-label={$t('Workspace sections')}>
          <button class:active={section === 'files'} type="button" role="tab" aria-selected={section === 'files'} onclick={() => selectSection('files')}>{$t('Files')}</button>
          <button class:active={section === 'changes'} type="button" role="tab" aria-selected={section === 'changes'} onclick={() => selectSection('changes')}>{git?.files.length ? $t('Changes ({count})', { count: numbers.format(git.files.length) }) : $t('Changes')}</button>
        </div>
        <Button
          class="workspace-sidebar-toggle"
          variant="ghost"
          size="icon"
          aria-label={$t(sidebarOpen
            ? section === 'files' ? 'Hide file list' : 'Hide changed-file list'
            : section === 'files' ? 'Show file list' : 'Show changed-file list')}
          title={$t(sidebarOpen ? 'Hide sidebar' : 'Show sidebar')}
          onclick={() => { sidebarOpen = !sidebarOpen; }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
            <path d="M4 6h16M4 12h16M4 18h16"></path>
          </svg>
        </Button>
        {#if git?.available && git.branch}<span class="git-branch" title={$t('Git branch')}>{git.branch}</span>{/if}
        {#if git?.available}
          {#if git.ahead !== undefined && git.behind !== undefined}
            <span class="git-branch" title={$t('Commits relative to the configured upstream')}>↑{numbers.format(git.ahead)} ↓{numbers.format(git.behind)}</span>
          {:else}
            <span class="git-branch" title={$t('This branch has no configured upstream')}>{$t('No upstream')}</span>
          {/if}
        {/if}
        <label class="workspace-search">
          <span class="sr-only">{$t(section === 'files' ? 'Filter workspace files' : 'Filter workspace changes')}</span>
          <input bind:value={query} type="search" placeholder={$t(section === 'files' ? 'Filter files…' : 'Filter changes…')} autocomplete="off" />
        </label>
      </div>

      <div class:sidebar-collapsed={!sidebarOpen} class="workspace-body">
        {#if sidebarOpen}<aside
          aria-label={$t(section === 'files' ? 'Workspace files' : 'Changed files')}
          onpointerdown={startSidebarSwipe}
          onpointerup={finishSidebarSwipe}
          onpointercancel={cancelSidebarSwipe}
        >
          {#if loading}
            <p class="workspace-message" role="status">{$t('Reading workspace…')}</p>
          {:else if section === 'files' && fileTarget && treeError}
            <p class="workspace-error" role="alert">{$t(treeError)}</p>
          {:else if section === 'files'}
            {#if tree?.truncated}<p class="workspace-notice">{$t('File list limited to the first 4,000 entries.')}</p>{/if}
            {#each filteredEntries as entry (entry.path)}
              {#if entry.kind === 'directory'}
                <div class="workspace-directory" style={`--path-depth: ${pathDepth(entry.path)}`} title={entry.path}>▸ {entry.name}</div>
              {:else}
                <button class:active={selectedPath === entry.path && previewKind === 'file'} style={`--path-depth: ${pathDepth(entry.path)}`} type="button" title={entry.path} onclick={() => showPreview(entry.path, 'file')}>{entry.name}</button>
              {/if}
            {:else}
              <p class="workspace-message">{$t('No matching files.')}</p>
            {/each}
          {:else if git?.available}
            {#if git.truncated}<p class="workspace-notice">{$t('Changed-file list is truncated.')}</p>{/if}
            {#each filteredChanges as changed (changed.path)}
              <button class:active={selectedPath === changed.path && previewKind === 'diff'} type="button" title={changed.path} onclick={() => showPreview(changed.path, 'diff')}>
                <span>{changed.path}</span><em>{statusLabel(changed.status)}</em>
              </button>
            {:else}
              <p class="workspace-message">{$t('No matching changes.')}</p>
            {/each}
          {:else}
            <p class="workspace-message">{$t(gitReason) || $t('Git status is unavailable for this workspace.')}</p>
          {/if}
        </aside>{/if}

        <main aria-label={$t('Workspace preview')}>
          {#if previewLoading}
            <p class="workspace-message" role="status">{$t('Loading {path}…', { path: selectedPath })}</p>
          {:else if error}
            <p class="workspace-error" role="alert">{error}</p>
          {:else if preview && 'kind' in preview && preview.kind === 'image' && preview.data_url}
            <figure>
              <img src={preview.data_url} alt={$t('Preview of {path}', { path: preview.path })} />
              <figcaption>{preview.path} · {$t('{size} KB', { size: numbers.format(Math.ceil(preview.size / 1024)) })}</figcaption>
            </figure>
          {:else if preview && 'kind' in preview}
            <header class="preview-heading"><strong>{preview.path}</strong><span>{$t(previewLine ? 'Line {line} · {size} KB' : '{size} KB', { line: numbers.format(previewLine || 0), size: numbers.format(Math.ceil(preview.size / 1024)) })}</span></header>
            <div class="workspace-file-text" class:coloured={fileTokens !== null}>
              {#if fileTokens}
                <pre class="workspace-code-preview workspace-code-mirror" aria-hidden="true" bind:this={mirror}><CodeTokens tokens={fileTokens} /></pre>
              {/if}
              <textarea bind:this={textarea} class="workspace-code-preview" onscroll={syncMirror} readonly wrap="off" spellcheck="false" aria-label={$t('Contents of {path}', { path: preview.path })} value={preview.text || ''}></textarea>
            </div>
          {:else if preview && 'diff' in preview}
            <header class="preview-heading">
              <strong>{preview.path}</strong>
              <div class="preview-heading-meta">
                <span>{$t('Unified diff')}</span>
                <div class="workspace-diff-zoom" role="group" aria-label={$t('Diff zoom')}>
                  <button type="button" aria-label={$t('Zoom out diff')} title={$t('Zoom out')} onclick={() => setDiffZoom(diffZoom - DIFF_ZOOM_STEP)}>−</button>
                  <button type="button" aria-label={$t('Reset diff zoom')} title={$t('Reset zoom')} onclick={resetDiffZoom}>{percent.format(diffZoom)}</button>
                  <button type="button" aria-label={$t('Zoom in diff')} title={$t('Zoom in')} onclick={() => setDiffZoom(diffZoom + DIFF_ZOOM_STEP)}>+</button>
                </div>
              </div>
            </header>
            {#if preview.diff}
              <pre
                class="workspace-code-preview workspace-diff"
                bind:this={diffElement}
                style={`--diff-zoom: ${diffZoom}`}
                aria-label={$t('Diff for {path}', { path: preview.path })}
                onpointerdown={startDiffPinch}
                onpointermove={moveDiffPinch}
                onpointerup={finishDiffPinch}
                onpointercancel={finishDiffPinch}
                onwheel={zoomDiffWheel}
              >{#each diffRows as { line, sign, tone, tokens }, index (index)}<span class={`workspace-diff-line ${tone}`}>{#if tokens}{sign}<CodeTokens {tokens} />{:else}{line}{/if}</span>{/each}</pre>
            {:else}
              <p class="workspace-message">{$t('No text diff for this file.')}</p>
            {/if}
          {:else}
            <p class="workspace-message">{$t(section === 'files' ? 'Choose a file to preview it.' : 'Choose a change to preview it.')}</p>
          {/if}
        </main>
      </div>
    </div>
  </dialog>
{/if}
