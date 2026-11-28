<script lang="ts">
  import { t } from '$lib/i18n';
  import Button from '$components/ui/Button.svelte';
  import CopyIcon from '$components/ui/CopyIcon.svelte';
  import { copyText } from '$lib/clipboard';
  import { fencedCodeText } from '$lib/markdown';
  import { securityState } from '$lib/security';
  import {
    toggleSpeech as toggleResponseSpeech,
    speechEnabled,
    speechLanguage,
    speechLanguageLabel,
    speechState,
  } from '$lib/speech';
  import { relayStore } from '$lib/store';
  import type { Agent, ConversationEntry } from '$lib/types';

  let { entry, agent, agentName }: { entry: ConversationEntry; agent: Agent; agentName: string } = $props();
  const connections = relayStore.connections;
  const code = $derived(fencedCodeText(entry.text));

  function toggleSpeech(text: string): void {
    void toggleResponseSpeech(
      text,
      $connections.get(agent.relay_id)?.speechLanguages ?? [],
      (chunk, language) => relayStore.speakToAgent(agent, chunk, language),
      (message) => relayStore.showToast(message, true),
    );
  }

  async function copyMarkdown(entry: ConversationEntry) {
    if (!entry.text || !navigator.clipboard?.writeText) {
      relayStore.showToast($t('Clipboard access is unavailable. Select the text manually.'), true);
      return;
    }
    if (await copyText(entry.text)) {
      relayStore.showToast($t('Markdown copied.'));
    } else {
      relayStore.showToast($t('Could not copy. Select it manually.'), true);
    }
  }
  async function copyCode(code: string) {
    if ($securityState.locked || !navigator.clipboard?.writeText) {
      relayStore.showToast($t('Clipboard access is unavailable while the app is locked.'), true);
      return;
    }
    if (await copyText(code)) {
      relayStore.showToast($t('Code copied.'));
    } else {
      relayStore.showToast($t('Could not copy. Select it manually.'), true);
    }
  }
</script>

{#if entry.role === 'assistant' && entry.text && $speechEnabled}
  <Button
    variant="ghost"
    size="sm"
    aria-label={$speechState === 'speaking' ? $t('Stop reading response') : $t('Read response aloud')}
    title={$speechState === 'speaking' ? $t('Stop reading') : $t('Read aloud in {language}', { language: $t(speechLanguageLabel($speechLanguage)) })}
    onclick={() => toggleSpeech(entry.text)}
  >{$speechState === 'speaking' ? $t('Stop') : $t('Speak')}</Button>
{/if}
{#if entry.text}
  <Button
    class="copy-conversation-markdown"
    variant="ghost"
    size="icon"
    aria-label={entry.role === 'user' ? $t('Copy your message as Markdown') : $t('Copy {name} message as Markdown', { name: agentName })}
    title={$t('Copy Markdown')}
    onclick={() => copyMarkdown(entry)}
  >
    <CopyIcon />
  </Button>
{/if}
{#if code}
  <Button
    class="copy-conversation-code"
    variant="ghost"
    size="icon"
    disabled={$securityState.locked}
    aria-label={entry.role === 'user' ? $t('Copy code from your message') : $t('Copy code from {name} message', { name: agentName })}
    title={$t('Copy code')}
    onclick={() => copyCode(code)}
  >&lt;/&gt;</Button>
{/if}
