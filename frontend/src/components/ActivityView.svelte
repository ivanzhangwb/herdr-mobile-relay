<script lang="ts">
  import { locale, t } from '$lib/i18n';
  import { onMount } from 'svelte';
  import AppDialog from '$components/ui/AppDialog.svelte';
  import StatusMark from '$components/StatusMark.svelte';
  import Button from '$components/ui/Button.svelte';
  import { activityMatchesSearch, activityMark, activityStatus, activityTitle } from '$lib/activity';
  import { dailyActivitySummary, formatWorkingDuration } from '$lib/daily-activity';
  import { navigate } from '$lib/router';
  import { relayStore } from '$lib/store';
  import type { Activity } from '$lib/types';

  const activities = relayStore.activities;
  const agents = relayStore.agents;
  let search = $state('');
  let confirmOpen = $state(false);
  let deleting = $state(false);
  let now = $state(Date.now());
  function activityIsDisplayable(activity: Activity): boolean {
    return String(activity.kind || '').toLocaleLowerCase() !== 'working';
  }
  const displayedActivities = $derived($activities.filter(activityIsDisplayable));
  const visible = $derived(displayedActivities.filter((activity) => activityMatchesSearch(activity, search.trim(), $locale === 'en' ? undefined : $t)));
  const numbers = $derived(new Intl.NumberFormat($locale));
  const daily = $derived(dailyActivitySummary($activities, $agents, now));

  onMount(() => {
    relayStore.requestActivities();
    const timer = setInterval(() => { now = Date.now(); }, 60_000);
    return () => clearInterval(timer);
  });

  function open(activity: Activity) {
    navigate({ view: 'activity_detail', key: activity.activity_key });
  }

  async function deleteAll() {
    if (deleting) return;
    deleting = true;
    try {
      await relayStore.clearActivities();
      confirmOpen = false;
      relayStore.showToast($t('Activity deleted.'));
    } catch (error) {
      confirmOpen = false;
      relayStore.showToast($t((error as Error).message), true);
    } finally {
      deleting = false;
    }
  }
</script>

<main class="page activity-page" aria-labelledby="activity-title">
  <div class="activity-detail-head activity-toolbar">
    <h2 id="activity-title">{$t('Activity')}</h2>
    <Button variant="danger" size="sm" disabled={!$activities.length || deleting} onclick={() => { confirmOpen = true; }}>{$t('Delete all')}</Button>
  </div>
  <section class="activity-summary" aria-labelledby="activity-summary-title">
    <header>
      <div>
        <h3 id="activity-summary-title">{$t('Last 24 hours')}</h3>
        <p>{$t(daily.relays === 1 ? 'Across {count} relay · retained activity' : 'Across {count} relays · retained activity', { count: numbers.format(daily.relays) })}</p>
      </div>
      <time datetime={new Date(daily.since).toISOString()}>{$t('Since {time}', { time: new Date(daily.since).toLocaleTimeString($locale, { hour: 'numeric', minute: '2-digit' }) })}</time>
    </header>
    <div class="activity-summary-metrics">
      <div><strong>{formatWorkingDuration(daily.workingMs, $t, numbers)}</strong><span>{$t('Working')}</span></div>
      <div><strong>{numbers.format(daily.attention)}</strong><span>{$t('Needed you')}</span></div>
      <div><strong>{numbers.format(daily.completions)}</strong><span>{$t('Completed')}</span></div>
      <div><strong>{numbers.format(daily.actions)}</strong><span>{$t('Actions')}</span></div>
    </div>
    {#if daily.agents.length}
      <details>
        <summary>{$t('By agent')} <span>{numbers.format(daily.agents.length)}</span></summary>
        <div class="activity-summary-agents">
          {#each daily.agents as item (item.key)}
            <div>
              <span><strong>{item.label}</strong><small>@{item.host}</small></span>
              <span>{$t('{duration} · {attention} needs · {completions} done', { duration: formatWorkingDuration(item.workingMs, $t, numbers), attention: numbers.format(item.attention), completions: numbers.format(item.completions) })}</span>
            </div>
          {/each}
        </div>
      </details>
    {/if}
  </section>
  <label class="sr-only" for="activity-search">{$t('Search activity')}</label>
  <input id="activity-search" class="activity-search" bind:value={search} type="search" placeholder={$t('Search activity…')} />
  <div class="activity-list" aria-live="polite">
    {#if !displayedActivities.length}
      <div class="empty-state">{$t('No activity yet.')}</div>
    {:else if !visible.length}
      <div class="empty-state">{$t('No matching activity.')}</div>
    {/if}
    {#each visible as activity (activity.activity_key)}
      <button type="button" class="agent-card activity-item" onclick={() => open(activity)}>
        <span class="activity-title">
          <StatusMark {...activityMark(activity.status)} />
          <strong class="agent-project">{activityTitle(activity, $t)}</strong>
          <time datetime={new Date(Number(activity.timestamp)).toISOString()}>{new Date(Number(activity.timestamp)).toLocaleString($locale, { dateStyle: 'short', timeStyle: 'short' })}</time>
          <span class="activity-chevron" aria-hidden="true">›</span>
        </span>
        <span class="activity-meta">{[activity.relay_label, activity.project, activity.session, activity.agent, activityStatus(activity.status, $t)].filter(Boolean).join(' · ')}</span>
      </button>
    {/each}
  </div>
</main>

<AppDialog
  id="delete-activities-dialog"
  bind:open={confirmOpen}
  title={$t('Delete all activity?')}
  description={$t('This permanently deletes the activity history stored by every configured relay.')}
  dismissible={!deleting}
>
  <p class="hint">{$t('Running agents and their conversations are not affected.')}</p>
  <div class="dialog-actions">
    <Button variant="danger" disabled={deleting} onclick={deleteAll}>{$t(deleting ? 'Deleting…' : 'Delete all')}</Button>
    <Button variant="ghost" disabled={deleting} onclick={() => { confirmOpen = false; }}>{$t('Cancel')}</Button>
  </div>
</AppDialog>
