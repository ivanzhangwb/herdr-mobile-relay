import { expect, test } from '@playwright/test';
import { commands, connectFedora, reply, server } from '../support/journey-relay';

test.use({ locale: 'zh-CN' });

test('opens a Chinese agent search and inspects the selected workspace diff', async ({ page }) => {
  await connectFedora(page, { capabilities: ['workspace_inspection'] });
  await server(page, 0, {
    type: 'agents',
    agents: [{ pane_id: 'w1:p1', status: 'working', name: 'Close', project: 'Mobile relay', agent: 'codex', cwd: '/work/mobile' }],
  });

  const home = page.getByRole('main', { name: '智能体' });
  await expect(home.getByRole('button', { name: '打开 Fedora 上的 Close', exact: true })).toBeVisible();
  await expect(home.getByText('工作中', { exact: true })).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '搜索所有智能体' }).click();
  const jump = page.getByRole('dialog', { name: '跳转到智能体' });
  const search = jump.getByRole('searchbox', { name: '搜索智能体和工作区' });
  await search.fill('no-such-project');
  await expect(jump.getByText('没有匹配的智能体。')).toBeVisible();
  await search.fill('/work/mobile');
  await jump.getByRole('button', { name: /Close/ }).click();
  await page.getByRole('button', { name: '检查工作区', exact: true }).click();

  const workspace = page.getByRole('dialog', { name: '工作区' });
  await expect(workspace.getByText('/work/mobile', { exact: true })).toBeVisible();
  await workspace.getByRole('tab', { name: '更改（1）' }).click();
  await workspace.getByRole('button', { name: 'README.md 已修改' }).click();
  await expect(workspace.getByLabel('README.md 的差异', { exact: true }).locator('.workspace-diff-line')).toHaveText([
    'diff --git a/README.md b/README.md', '--- a/README.md', '+++ b/README.md', '@@ -1 +1 @@', '-Old text', '+Read-only change',
  ]);
  await workspace.getByRole('button', { name: '关闭工作区检查器' }).click();
  await expect(workspace).toBeHidden();
});

test('uses the Chinese launch form and sends the selected directory and original task', async ({ page }) => {
  await connectFedora(page);
  await page.getByRole('banner').getByRole('button', { name: '启动智能体' }).click();
  const launch = page.getByRole('main', { name: '启动智能体' });
  await launch.getByLabel('智能体', { exact: true }).selectOption('codex');
  await expect.poll(async () => (await commands(page)).filter(command => command.type === 'list_directories').length).toBe(1);
  const initial = (await commands(page)).find(command => command.type === 'list_directories')!;
  await reply(page, initial, {
    current: { path: '/home/test/work', label: '~/work' }, parent: '/home/test',
    directories: [{ name: 'tools', path: '/home/test/work/tools' }],
  });
  await launch.getByRole('button', { name: '~/work' }).click();
  await expect(launch.getByRole('button', { name: '打开上级目录' })).toBeEnabled();
  await launch.getByRole('button', { name: '📁 tools' }).click();
  await expect.poll(async () => (await commands(page)).filter(command => command.type === 'list_directories').length).toBe(2);
  const child = (await commands(page)).findLast(command => command.type === 'list_directories')!;
  expect(child.path).toBe('/home/test/work/tools');
  await reply(page, child, {
    current: { path: '/home/test/work/tools', label: '~/work/tools' }, parent: '/home/test/work', directories: [],
  });
  await launch.getByRole('button', { name: '~/work/tools' }).click();
  await expect(launch.getByText('此文件夹没有子目录，当前选择保持不变。')).toBeVisible();
  await launch.getByRole('textbox', { name: '名称' }).fill('tools-codex');
  await launch.getByRole('textbox', { name: /初始任务/ }).fill('Run `git status --short`.');
  await launch.getByRole('button', { name: '启动智能体', exact: true }).click();
  await expect.poll(async () => (await commands(page)).find(command => command.type === 'agent_start')).toMatchObject({
    profile_id: 'codex', name: 'tools-codex', cwd: '/home/test/work/tools', prompt: 'Run `git status --short`.',
  });
});

test('filters Chinese activity labels and preserves captured commands and responses', async ({ page }) => {
  await connectFedora(page);
  const timestamp = Date.now();
  const command = 'git status --short';
  const extract = '## Raw response\n M README.md';
  await server(page, 0, {
    type: 'activity_history',
    activities: [
      { id: 'approval', timestamp, kind: 'blocked', summary: command, status: 'attention' },
      { id: 'result', timestamp, kind: 'finished', summary: 'codex completed', status: 'completed', agent: 'codex', extract },
    ],
  });
  await page.getByRole('banner').getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '活动历史' }).click();
  const activity = page.locator('.activity-page');
  await expect(activity.getByRole('button', { name: /git status --short/ })).toBeVisible();
  await activity.getByRole('searchbox', { name: '搜索活动' }).fill('已完成');
  await expect(activity.getByRole('button', { name: /git status --short/ })).toBeHidden();
  await activity.getByRole('button', { name: /codex 已完成/ }).click();
  await expect(page.getByRole('region', { name: '捕获的回复' }).locator('pre')).toHaveText(extract);
  const eventTime = page.locator('.activity-detail-time');
  await expect(eventTime).toHaveAttribute('datetime', new Date(timestamp).toISOString());
  await expect(eventTime).toHaveText(await page.evaluate((value) => new Date(value).toLocaleString('zh-CN', {
    dateStyle: 'medium', timeStyle: 'short',
  }), timestamp));
});
