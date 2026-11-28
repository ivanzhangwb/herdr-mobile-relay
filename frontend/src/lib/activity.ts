import type { Translate } from './i18n';
import type { Activity } from './types';
import type { StatusAppearance } from './status-marks';

const namedActionSummaries = new Map([
  ['agent_start', 'Started '],
  ['agent_rename', 'Renamed tab to '],
  ['workspace_create', 'Created workspace '],
  ['workspace_rename', 'Renamed workspace to '],
  ['workspace_close', 'Closed workspace '],
  ['worktree_create', 'Created worktree '],
  ['worktree_open', 'Opened worktree '],
  ['worktree_remove', 'Removed worktree '],
  ['upload', 'Attached '],
]);

const standardActionSummaries = new Map([
  ['question', ['Answered question', 'Opened next question', 'Opened previous question']],
  ['agent_clear', ['Cleared agent']],
  ['agent_stop', ['Stopped agent']],
  ['tab_reorder', ['Reordered tab']],
  ['workspace_reorder', ['Reordered workspace', 'Reordered workspace group']],
  ['submit_prompt', ['Prompt sent']],
  ['send_secret', ['Password entered']],
  ['input', ['Terminal input sent']],
  ['send_terminal_text', ['Terminal text delivered; Enter not sent']],
  ['send_filter_text', ['Filter text verified; select separately']],
]);

export function activityTitle(activity: Partial<Activity>, translate: Translate): string {
  const { kind, summary, status } = activity;
  if (!summary) return translate(kind || 'Activity');
  // An attention summary can be a command or a question from the agent.
  if (status === 'attention') return summary;
  if (kind === 'finished' && summary === `${activity.agent || 'Agent'} completed`) {
    return activity.agent ? translate('{agent} completed', { agent: activity.agent }) : translate('Agent completed');
  }
  const prefix = kind && namedActionSummaries.get(kind);
  if (prefix && summary.startsWith(prefix)) {
    return translate(`${prefix}{name}`, { name: summary.slice(prefix.length) });
  }
  if (kind === 'approval' && /^Approved option \d+$/.test(summary)) {
    return translate('Approved option {count}', { count: summary.slice('Approved option '.length) });
  }
  if (kind && standardActionSummaries.get(kind)?.includes(summary)) return translate(summary);
  return summary;
}

export function activityStatus(status: string | undefined, translate: Translate): string {
  return translate(status?.replaceAll('_', ' ') || 'Status unknown');
}

export function activityMatchesSearch(activity: Partial<Activity>, query: string, translate?: Translate): boolean {
  if (!query) return true;
  const details = activity.details && typeof activity.details === 'object' ? Object.values(activity.details) : [];
  return [
    activity.summary, activity.kind, activity.status, activity.relay_label,
    activity.project, activity.session, activity.agent, activity.host,
    activity.pane_id, activity.request_id, activity.extract, ...details,
    translate && activityTitle(activity, translate), translate && activityStatus(activity.status, translate),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(query.toLowerCase());
}

export function activityForNotification<T extends Pick<Activity, 'details'>>(
  activities: T[],
  notificationId: string,
): T | null {
  if (!notificationId) return null;
  return activities.find((activity) => activity.details
    && (activity.details as { event_id?: string }).event_id === notificationId) || null;
}

export function activityMark(status: unknown): StatusAppearance {
  const value = String(status || '').toLowerCase();
  if (value === 'failed') return { shape: 'square', tone: 'danger' };
  if (['attention', 'unconfirmed', 'completed_with_warning', 'warning'].includes(value)) return { shape: 'triangle', tone: 'warning' };
  if (value === 'working') return { shape: 'chevron', tone: 'warning' };
  if (value === 'idle' || value === 'ready') return { shape: 'ring', tone: 'success' };
  if (['confirmed', 'completed', 'done'].includes(value)) return { shape: 'check', tone: 'success' };
  return { shape: 'dash', tone: 'muted' };
}
