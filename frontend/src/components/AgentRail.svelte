<script lang="ts">
  import { t } from '$lib/i18n';
  import AgentLogo from '$components/AgentLogo.svelte';
  import StatusMark from '$components/StatusMark.svelte';
  import { agentStatusGroup, agentStatusMarks, hostLabel, tabName } from '$lib/agents';
  import type { Agent } from '$lib/types';
  import { workspaceAgentName, workspaceGroups } from '$lib/workspaces';

  let {
    agents,
    active,
    onopen,
    onjump,
  }: {
    agents: Agent[];
    active: Agent;
    onopen: (agent: Agent) => void;
    onjump: () => void;
  } = $props();

  const groups = $derived(workspaceGroups(agents, [], $t));
</script>

<aside class="agent-rail" aria-label={$t('Agent navigation')}>
  <header>
    <strong>{$t('Agents')}</strong>
    <button type="button" onclick={onjump} aria-label={$t('Search all agents')} title={$t('Search all agents')}>⌕</button>
  </header>
  <div class="agent-rail-groups">
    {#each groups as group (group.key)}
      <section aria-label={$t('{name} workspace on {host}', { name: group.label, host: group.host })}>
        <h2 title={group.cwd}>{group.label}<small>@{group.host}</small></h2>
        {#each group.agents as agent (agent.pane_id)}
          <button class:active={agent.pane_id === active.pane_id} type="button" aria-current={agent.pane_id === active.pane_id ? 'page' : undefined} onclick={() => onopen(agent)}>
            <span class="agent-identity">
              <AgentLogo agent={agent.agent} />
              <StatusMark {...agentStatusMarks[agentStatusGroup(agent)]} />
            </span>
            <span>
              <strong>{workspaceAgentName(agent, $t)}</strong>
              <small>{[tabName(agent), agent.session, hostLabel(agent) !== group.host ? `@${hostLabel(agent)}` : ''].filter(Boolean).join(' · ')}</small>
            </span>
          </button>
        {/each}
      </section>
    {/each}
  </div>
</aside>
