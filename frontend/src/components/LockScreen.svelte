<script lang="ts">
  import { t } from '$lib/i18n';
  import AppDialog from '$components/ui/AppDialog.svelte';
  import Button from '$components/ui/Button.svelte';
  import { securityState, unlockWithDevice } from '$lib/security';
</script>

<AppDialog
  id="unlock-dialog"
  open={$securityState.locked}
  dismissible={false}
  title={$t('Unlock Herdr')}
  description={$securityState.reason === 'resume'
    ? $t('Verify to pick up where you left off.')
    : $t('Verify with your device fingerprint, face unlock, or passcode.')}
>
  <Button disabled={$securityState.busy} onclick={() => unlockWithDevice($securityState.reason)}>{$t('Unlock')}</Button>
  {#if $securityState.status}<p class="form-status" role="status">{$t($securityState.status)}</p>{/if}
</AppDialog>
