import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import AgentInteraction from '$components/AgentInteraction.svelte';
import AttachmentProgress from '$components/AttachmentProgress.svelte';
import ConversationHistory from '$components/ConversationHistory.svelte';
import TerminalView from '$components/TerminalView.svelte';
import Toast from '$components/ui/Toast.svelte';
import { setLocale } from '$lib/i18n';
import { clearPromptDraft } from '$lib/prompt-drafts';
import { targetRefForAgent } from '$lib/resource-id';
import { setSpeechEnabled } from '$lib/speech';
import { relayStore } from '$lib/store';
import type { Agent, QuestionInteraction } from '$lib/types';

const agent: Agent = {
  relay_id: 'language', relay_label: 'Language', raw_pane_id: 'pane', pane_id: 'language::pane',
  server_session_id: 'primary', terminal_id: 'terminal', generation: 1, agent_session_id: 'session',
  project: 'Conversation', agent: 'codex', status: 'idle',
};

beforeEach(async () => {
  await setLocale('en');
  relayStore.connections.set(new Map([[agent.relay_id, {
    status: 'connected', capabilities: ['slash_commands'], inventory: { state: 'ready' },
  }]] as never));
  vi.spyOn(relayStore, 'readPane').mockImplementation(() => {});
  vi.spyOn(relayStore, 'watchPane').mockImplementation(() => {});
  vi.spyOn(relayStore, 'unwatchPane').mockImplementation(() => {});
});

afterEach(async () => {
  cleanup();
  clearPromptDraft(agent);
  setSpeechEnabled(false);
  relayStore.connections.set(new Map());
  relayStore.toast.set(null);
  relayStore.clearResponding(agent.pane_id);
  vi.restoreAllMocks();
  await setLocale('en');
  localStorage.removeItem('herdr-ui-language');
  localStorage.removeItem('herdr-conversation-view');
});

it('switches an open terminal and composer while keeping raw output, slash commands and sent keys', async () => {
  const frame = {
    paneId: agent.pane_id, target: targetRefForAgent(agent), content: 'Loading…\nType a reply…',
    format: 'plain' as const, noEcho: false, receivedAt: performance.now(),
  };
  vi.spyOn(relayStore, 'loadSlashCommands').mockResolvedValue({
    commands: [{ command: '/review', description: 'Commands', source: 'builtin' }], truncated: false,
  });
  const send = vi.spyOn(relayStore, 'sendToAgent').mockResolvedValue({ type: 'command_result', request_id: 'sent', ok: true });
  const toast = vi.spyOn(relayStore, 'showToast').mockImplementation(() => {});
  const view = render(TerminalView, { agent, frame, allAgents: [agent], responding: new Set<string>() });
  const prompt = screen.getByRole('combobox', { name: 'Prompt' });
  expect(prompt).toHaveAttribute('placeholder', 'Type a reply…');
  await fireEvent.input(prompt, { target: { value: '/re' } });
  await screen.findByRole('option', { name: /\/review Commands/ });

  await setLocale('zh-CN');
  expect(screen.getByRole('combobox', { name: '提示' })).toBe(prompt);
  expect(prompt).toHaveValue('/re');
  expect(prompt).toHaveAttribute('placeholder', '输入回复…');
  const log = screen.getByRole('log', { name: '智能体终端输出' });
  expect(within(log).getByText('Loading…')).toBeVisible();
  expect(within(log).getByText('Type a reply…')).toBeVisible();
  const slashMenu = screen.getByRole('listbox', { name: '斜杠命令' });
  await fireEvent.click(within(slashMenu).getByRole('option', { name: /\/review Commands/ }));
  expect(prompt).toHaveValue('/review');
  await fireEvent.click(screen.getByRole('button', { name: '发送提示' }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith('已发送提示。'));
  expect(send).toHaveBeenCalledWith(agent, { type: 'submit_prompt', text: '/review' });
  await fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
  expect(send).toHaveBeenCalledWith(agent, { type: 'send_keys', keys: ['Enter'], activity_label: 'Enter' });

  view.component.openFind();
  const find = await screen.findByRole('searchbox', { name: '在终端输出中查找' });
  await fireEvent.input(find, { target: { value: 'Loading…' } });
  expect(screen.getByText('第 1 项，共 1 项')).toBeVisible();
  await setLocale('en');
  expect(screen.getByRole('searchbox', { name: 'Find in terminal output' })).toBe(find);
  expect(find).toHaveValue('Loading…');
  expect(screen.getByText('1 of 1')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Prompt' })).toBe(prompt);
});

it('switches conversation history and tool controls while keeping messages, code and payloads', async () => {
  vi.spyOn(relayStore, 'getConversationHistory').mockResolvedValue({
    available: true, reason: '', hasMore: false, total: 2, state: 'ready', mode: 'recent', sourceRevision: 'source-1',
    entries: [
      { id: 'user', timestamp: '2026-01-01', role: 'user', text: 'Type a reply…' },
      {
        id: 'reply', timestamp: '2026-01-02', role: 'assistant', text: 'Copy Markdown\n\n```js\nconst label = "Output";\n```',
        tools: [{ id: 'tool-1', name: 'Input', input: 'Loading…', output: 'Output', state: 'completed' }],
      },
    ],
  });
  localStorage.setItem('herdr-conversation-view', 'activity');
  setSpeechEnabled(true);
  const toast = vi.spyOn(relayStore, 'showToast').mockImplementation(() => {});
  render(ConversationHistory, { agent, readOnly: true });
  const history = await screen.findByRole('region', { name: 'Conversation with Conversation' });
  const details = within(history).getByText('Input', { selector: 'strong' }).closest('details')!;
  await fireEvent.click(details.querySelector('summary')!);
  await waitFor(() => expect(details).toHaveAttribute('open'));

  await setLocale('zh-CN');
  expect(screen.getByRole('region', { name: '与 Conversation 的会话' })).toBe(history);
  expect(screen.getByRole('button', { name: '复制 Conversation 消息中的代码' })).toBeVisible();
  expect(within(history).getByText('你')).toBeVisible();
  expect(within(history).getByText('Type a reply…')).toBeVisible();
  expect(within(history).getByText('Copy Markdown')).toBeVisible();
  expect(within(history).getByText('const label = "Output";', { selector: 'code' })).toBeVisible();
  expect(within(details).getByText('Input', { selector: 'strong' })).toBeVisible();
  expect(within(details).getByText('已完成')).toBeVisible();
  expect(within(details).getByText('输入')).toBeVisible();
  expect(within(details).getByText('输出')).toBeVisible();
  expect(within(details).getByText('Loading…')).toBeVisible();
  expect(within(details).getByText('Output')).toBeVisible();
  const speak = screen.getByRole('button', { name: '朗读回复' });
  expect(speak).toHaveAttribute('title', '使用英语朗读');
  await fireEvent.click(speak);
  expect(toast).toHaveBeenCalledWith('此中继没有英语语音，请在对应电脑上安装相应的 Piper 语音包。', true);
});

it('switches attachment feedback and progress labels with the original file name', async () => {
  const restart = vi.fn();
  render(AttachmentProgress, {
    snapshot: {
      uploading: false,
      canRestart: true,
      items: [{
        clientId: 'file', name: 'Output', mediaType: 'text/plain', state: 'interrupted', progress: 0.5, bytes: 10, uploadedBytes: 5,
        issue: { code: 'attachment_upload_expired' },
      }],
    },
    oncancel: vi.fn(), onrestart: restart,
  });
  expect(screen.getByRole('progressbar', { name: 'Output upload progress' })).toHaveValue(50);
  expect(screen.getByText('Interrupted')).toBeVisible();
  await setLocale('zh-CN');
  expect(screen.getByRole('progressbar', { name: 'Output 的上传进度' })).toHaveValue(50);
  expect(screen.getByText('Output')).toBeVisible();
  expect(screen.getByText('已中断')).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('上传已过期，请从头重新上传。');
  await fireEvent.click(screen.getByRole('button', { name: '重新上传中断的文件' }));
  expect(restart).toHaveBeenCalledOnce();
});

it('switches question and approval chrome without changing drafts or protocol options', async () => {
  const interaction: QuestionInteraction = {
    id: 'question', kind: 'single_select', question: 'Submit',
    options: [{ index: 0, label: 'Continue' }], submit_label: 'Next', question_index: 1, question_total: 2,
  };
  const blocked: Agent = { ...agent, status: 'blocked', attention_kind: 'question', attention_capable: true, interaction };
  const next = { ...interaction, id: 'next', question_index: 2 };
  const send = vi.spyOn(relayStore, 'sendToAgent')
    .mockResolvedValueOnce({ type: 'command_result', request_id: 'answer', ok: true, phase: 'advanced', data: { interaction: next } })
    .mockResolvedValueOnce({ type: 'command_result', request_id: 'approval', ok: true, phase: 'confirmed' });
  render(Toast);
  const view = render(AgentInteraction, { agent: blocked });
  const other = await screen.findByRole('textbox', { name: 'Other answer' });
  await fireEvent.focus(other);
  await fireEvent.input(other, { target: { value: 'Other answer' } });
  expect(screen.getByText('Question 1 of 2')).toBeVisible();

  await setLocale('zh-CN');
  expect(screen.getByRole('form', { name: 'Submit' })).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Continue' })).toBeVisible();
  expect(screen.getByText('第 1 题，共 2 题')).toBeVisible();
  expect(screen.getByRole('textbox', { name: '其他回答' })).toHaveValue('Other answer');
  await fireEvent.click(screen.getByRole('button', { name: '下一步' }));
  expect(send).toHaveBeenCalledWith(blocked, expect.objectContaining({
    type: 'answer_question', interaction_id: 'question', other_selected: true, other_text: 'Other answer',
  }), 20_000);
  expect(await screen.findByText('已保存回答。')).toBeVisible();

  const approval: Agent = {
    ...blocked, attention_kind: 'approval', interaction: null, options: ['Proceed with plan', 'Cancel'],
    approval_fingerprint: 'verified-choice',
  };
  await view.rerender({ agent: approval });
  const choices = screen.getByLabelText('审批选项');
  await fireEvent.click(within(choices).getByRole('button', { name: 'Cancel' }));
  expect(send).toHaveBeenCalledWith(approval, expect.objectContaining({
    type: 'respond', index: 1, total: 2, choice: 'Cancel', approval_fingerprint: 'verified-choice',
  }), 12_000);
  expect(await screen.findByText('已确认：Cancel')).toBeVisible();
  await setLocale('en');
  expect(screen.getByText('Confirmed: Cancel')).toBeVisible();
});
