<script lang="ts">
  import { locale, t } from '$lib/i18n';
  import AppSwitch from '$components/ui/AppSwitch.svelte';
  import Button from '$components/ui/Button.svelte';
  import Card from '$components/ui/Card.svelte';
  import {
    clearSnooze,
    pushPolicyScopeKey,
    withGlobalSnooze,
    withTimedSnooze,
    type DevicePushPolicy,
    type NotificationPlatformInfo,
    type NotificationPolicyScope,
    type PushCategory,
    type PushPolicyChange,
    type PushTestRequest,
    type PushTestState,
  } from '$lib/push-policy';

  type ConfigurableCategory = Exclude<PushCategory, 'brief' | 'update'>;
  const CATEGORY_LABELS: Record<ConfigurableCategory, { label: string; detail: string }> = {
    attention: { label: 'Approval needed', detail: 'An agent needs your review.' },
    question: { label: 'Questions', detail: 'An agent needs your answer.' },
    finished: { label: 'Finished', detail: 'An agent finished.' },
    test: { label: 'Test notifications', detail: 'Delivery checks for this device.' },
  };
  const CONFIGURABLE_CATEGORIES: ConfigurableCategory[] = ['attention', 'question', 'finished', 'test'];

  let {
    scopes = [],
    platform,
    testStates = {},
    busy = false,
    deliveryEnabled = false,
    onpolicychange,
    ontoggle,
    ontest,
  }: {
    scopes?: NotificationPolicyScope[];
    platform: NotificationPlatformInfo;
    testStates?: Record<string, PushTestState>;
    busy?: boolean;
    // Categories, delays, and tests only mean something once this browser
    // subscribes, so they stay hidden until push delivery is on.
    deliveryEnabled?: boolean;
    onpolicychange?: (change: PushPolicyChange) => void | Promise<void>;
    ontoggle?: () => void | Promise<void>;
    ontest?: (request: PushTestRequest) => void | Promise<void>;
  } = $props();

  let selectedKey = $state('');
  let localPolicies = $state<Record<string, DevicePushPolicy>>({});
  let saving = $state(false);
  let policyError = $state('');

  const selectedScope = $derived.by(() => {
    const exact = scopes.find(scope => pushPolicyScopeKey(scope.relay_id, scope.device_id) === selectedKey);
    return exact || scopes[0] || null;
  });
  const effectiveSelectedKey = $derived(selectedScope
    ? pushPolicyScopeKey(selectedScope.relay_id, selectedScope.device_id)
    : '');
  const selectedPolicy = $derived(selectedScope
    ? localPolicies[effectiveSelectedKey] || selectedScope.policy
    : null);
  const selectedTestState = $derived<PushTestState>((selectedScope
    ? testStates[selectedScope.relay_id]
    : undefined) || { status: 'idle' });
  const blocked = $derived(!platform.supports_push || platform.permission === 'denied');
  const deliveryHint = $derived.by(() => {
    if (!platform.supports_push) return $t('This browser cannot receive push notifications.');
    if (platform.permission === 'denied') return $t('Notifications are blocked for this site. Allow them below, then enable delivery again.');
    if (deliveryEnabled) return $t('This browser keeps per-relay subscriptions synchronized.');
    return $t('Enable delivery before testing or receiving background notifications.');
  });

  function chooseScope(event: Event): void {
    selectedKey = (event.currentTarget as HTMLSelectElement).value;
  }

  async function applyPolicy(policy: DevicePushPolicy): Promise<void> {
    if (!selectedScope || !selectedPolicy || saving) return;
    const key = effectiveSelectedKey;
    const previous = selectedPolicy;
    localPolicies = { ...localPolicies, [key]: policy };
    policyError = '';
    saving = true;
    try {
      await onpolicychange?.({
        relay_id: selectedScope.relay_id,
        device_id: selectedScope.device_id,
        policy,
      });
    } catch {
      localPolicies = { ...localPolicies, [key]: previous };
      policyError = 'The relay did not save this notification policy.';
    } finally {
      saving = false;
    }
  }

  function changeCategory(category: PushCategory, checked: boolean): void {
    if (!selectedPolicy) return;
    applyPolicy({
      ...selectedPolicy,
      categories: { ...selectedPolicy.categories, [category]: checked },
    });
  }

  function changeMilliseconds(field: 'settle_ms' | 'cooldown_ms', event: Event): void {
    if (!selectedPolicy) return;
    const value = Number((event.currentTarget as HTMLSelectElement).value);
    applyPolicy({ ...selectedPolicy, [field]: value });
  }

  function changeSnooze(event: Event): void {
    if (!selectedPolicy) return;
    const duration = (event.currentTarget as HTMLSelectElement).value;
    if (duration === 'global') applyPolicy(withGlobalSnooze(selectedPolicy));
    else if (duration === 'off') applyPolicy(clearSnooze(selectedPolicy));
    else applyPolicy(withTimedSnooze(selectedPolicy, Number(duration)));
  }

  function snoozeSelection(policy: DevicePushPolicy): string {
    if (!policy.snoozed) return 'off';
    return policy.snooze_until ? 'timed' : 'global';
  }

  function sendTest(): void {
    if (!selectedScope?.current_device) return;
    void ontest?.({ relay_id: selectedScope.relay_id });
  }

  const testMessage = $derived.by(() => {
    if (selectedTestState.status === 'sending') return $t('Asking the relay service to send a neutral test…');
    if (selectedTestState.status === 'accepted') {
      return $t(selectedTestState.result === 'queued'
        ? 'The relay service queued the test. This does not confirm that the phone displayed it.'
        : 'The relay service accepted the test. This does not confirm that the phone displayed it.');
    }
    if (selectedTestState.status === 'rejected') return $t('The relay could not accept the test ({code}).', { code: selectedTestState.code });
    return $t('A test reports relay service acceptance only; it cannot confirm handset display or human delivery.');
  });
</script>

<Card aria-labelledby="notification-settings-title">
  <h3 id="notification-settings-title">{$t('Notifications')}</h3>
  <Button
    disabled={busy || !platform.supports_push}
    onclick={() => void ontoggle?.()}
  >{deliveryEnabled ? $t('Stop Push Notifications') : $t('Enable Push Notifications')}</Button>
  <p class="hint" role="status">{deliveryHint}</p>

  {#if deliveryEnabled}
    {#if scopes.length > 0 && selectedScope && selectedPolicy}
      <label class="field-label scope-label" for="notification-scope" data-settings-context>{$t('Relay and device')}</label>
      <select id="notification-scope" value={effectiveSelectedKey} onchange={chooseScope} disabled={busy || saving}>
        {#each scopes as scope (pushPolicyScopeKey(scope.relay_id, scope.device_id))}
          <option value={pushPolicyScopeKey(scope.relay_id, scope.device_id)}>
            {$t(scope.current_device ? '{relay} — {device} (this device)' : '{relay} — {device}', {
              relay: scope.relay_label, device: scope.device_label,
            })}
          </option>
        {/each}
      </select>

      <fieldset aria-label={$t('Notification categories')} disabled={busy || saving}>
        {#each CONFIGURABLE_CATEGORIES as category (category)}
          <div class="setting-row">
            <AppSwitch
              checked={selectedPolicy.categories[category]}
              label={$t(CATEGORY_LABELS[category].label)}
              descriptionId={`push-category-${category}`}
              onchange={checked => changeCategory(category, checked)}
            />
            <p id={`push-category-${category}`} class="hint">{$t(CATEGORY_LABELS[category].detail)}</p>
          </div>
        {/each}
      </fieldset>

      <div class="grid">
        <label>
          {$t('Settle delay')}
          <select value={String(selectedPolicy.settle_ms)} onchange={event => changeMilliseconds('settle_ms', event)} disabled={busy || saving}>
            <option value="0">{$t('Immediately')}</option>
            <option value="2000">{$t('2 seconds')}</option>
            <option value="5000">{$t('5 seconds')}</option>
            <option value="15000">{$t('15 seconds')}</option>
          </select>
        </label>
        <label>
          {$t('Cooldown')}
          <select value={String(selectedPolicy.cooldown_ms)} onchange={event => changeMilliseconds('cooldown_ms', event)} disabled={busy || saving}>
            <option value="0">{$t('None')}</option>
            <option value="30000">{$t('30 seconds')}</option>
            <option value="60000">{$t('1 minute')}</option>
            <option value="300000">{$t('5 minutes')}</option>
          </select>
        </label>
        <label>
          {$t('Snooze')}
          <select value={snoozeSelection(selectedPolicy)} onchange={changeSnooze} disabled={busy || saving}>
            <option value="off">{$t('Not snoozed')}</option>
            {#if selectedPolicy.snoozed && selectedPolicy.snooze_until}<option value="timed">{$t('Until {date}', { date: new Date(selectedPolicy.snooze_until).toLocaleString($locale) })}</option>{/if}
            <option value="3600000">{$t('For 1 hour')}</option>
            <option value="28800000">{$t('For 8 hours')}</option>
            <option value="86400000">{$t('For 24 hours')}</option>
            <option value="global">{$t('Until I turn it back on')}</option>
          </select>
        </label>
      </div>

      {#if policyError}<p class="hint error" role="alert">{$t(policyError)}</p>{/if}

      <div class="test-row">
        <Button
          variant="secondary"
          size="sm"
          disabled={busy || saving || selectedTestState.status === 'sending' || !selectedScope.current_device}
          onclick={sendTest}
        >{$t('Send neutral test')}</Button>
        {#if !selectedScope.current_device}
          <p class="hint">{$t('Test notifications from that device.')}</p>
        {/if}
      </div>
      <p class="hint" aria-live="polite">{testMessage}</p>
    {:else}
      <p class="hint">{$t('No paired notification device is available.')}</p>
    {/if}
  {/if}

  {#if platform.platform === 'ios' && !platform.installed}
    <section class="guidance" aria-labelledby="ios-install-title">
      <h4 id="ios-install-title">{$t('Install on iPhone or iPad first')}</h4>
      <ol>
        <li>{$t('Open this site in Safari on iOS or iPadOS 16.4+.')}</li>
        <li>{$t('Tap Share, Add to Home Screen, then Add.')}</li>
        <li>{$t('Open Herdr from the Home Screen and return here.')}</li>
      </ol>
      <p class="hint">{$t('iOS allows Web Push only from an installed Home Screen app after a tap.')}</p>
    </section>
  {/if}

  {#if blocked}
    <section class="guidance" aria-labelledby="manual-settings-title">
      <h4 id="manual-settings-title">{$t('Allow notifications for this app')}</h4>
      {#if platform.platform === 'ios'}
        <p class="hint"><strong>{$t('iPhone or iPad:')}</strong> {$t('In Settings, open Notifications, choose Herdr, and enable Allow Notifications.')}</p>
      {:else if platform.platform === 'android'}
        <p class="hint"><strong>{$t('Android:')}</strong> {$t('Long-press Herdr, open App info, then Notifications. For a browser tab, use its site settings.')}</p>
      {:else}
        <p class="hint">{$t("Use your browser's site permissions and your system's notification settings.")}</p>
      {/if}
    </section>
  {/if}
</Card>

<style>
  h4 { font-size: .82rem; margin: 0 0 .35rem; }
  .scope-label { display: block; margin: .9rem 0 .3rem; }
  fieldset { border: 0; margin: 1rem 0 0; padding: 0; }
  .setting-row { border-top: 1px solid var(--border); padding: .7rem 0 .45rem; }
  .setting-row .hint { margin: .25rem 0 0; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: .7rem; margin-top: 1rem; }
  .grid label { display: block; font-size: .78rem; font-weight: 650; }
  .grid select { margin-top: .3rem; }
  .test-row { display: flex; align-items: center; gap: .7rem; margin-top: .9rem; }
  .test-row .hint { margin: 0; }
  .guidance { border-top: 1px solid var(--border); margin-top: .9rem; padding-top: .9rem; }
  .guidance ol { font-size: .8rem; line-height: 1.5; margin: .35rem 0 .5rem; padding-left: 1.35rem; }
</style>
