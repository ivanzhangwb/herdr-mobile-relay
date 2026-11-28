import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DeviceSettings from '$components/DeviceSettings.svelte';
import { setLocale } from '$lib/i18n';

const device = {
  deviceId: 'device-current',
  credentialId: 'credential-current',
  name: 'Current phone',
  role: 'controller' as const,
  pairedAt: Date.now(),
  current: true,
};

describe('device settings', () => {
  afterEach(async () => { await setLocale('en'); });

  it('creates and exposes a one-use invitation link', async () => {
    const user = userEvent.setup();
    const invitationLink = 'https://app.example/#setup=secret&invite=invitation';
    const onInvite = vi.fn().mockResolvedValue(invitationLink);
    render(DeviceSettings, {
      relayId: 'relay-a',
      relayLabel: 'Laptop',
      devices: [device],
      currentDeviceId: device.deviceId,
      connected: true,
      canAdminister: true,
      onRename: vi.fn().mockResolvedValue(undefined),
      onInvite,
      onRevoke: vi.fn().mockResolvedValue(undefined),
      onReset: vi.fn().mockResolvedValue(undefined),
      onForgetCurrent: vi.fn().mockResolvedValue(undefined),
    });

    await user.click(screen.getByRole('button', { name: 'Invite Device' }));
    await user.type(screen.getByRole('textbox', { name: 'Device name' }), 'Review tablet');
    await user.click(screen.getByRole('button', { name: 'Create Invitation' }));

    expect(onInvite).toHaveBeenCalledWith({ relayId: 'relay-a', name: 'Review tablet', role: 'reader' });
    expect(await screen.findByDisplayValue(invitationLink)).toHaveAttribute('readonly');
    expect(screen.getByRole('status')).toHaveTextContent('Share the one-use link');
  });

  it('localizes the invitation form and its validation without changing device names or relay values', async () => {
    const user = userEvent.setup();
    const invitationLink = 'https://app.example/#setup=secret&invite=invitation';
    const onInvite = vi.fn()
      .mockRejectedValueOnce(new Error('Enter a device name.'))
      .mockResolvedValueOnce(invitationLink);
    render(DeviceSettings, {
      relayId: 'relay-a',
      relayLabel: 'Laptop',
      devices: [device],
      currentDeviceId: device.deviceId,
      connected: true,
      canAdminister: true,
      onRename: vi.fn().mockResolvedValue(undefined),
      onInvite,
      onRevoke: vi.fn().mockResolvedValue(undefined),
      onReset: vi.fn().mockResolvedValue(undefined),
      onForgetCurrent: vi.fn().mockResolvedValue(undefined),
    });

    await setLocale('zh-CN');
    expect(await screen.findByRole('article', { name: 'Current phone，控制端' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: '邀请设备' }));
    const invite = within(screen.getByRole('dialog', { name: '邀请设备' }));
    const name = invite.getByRole('textbox', { name: '设备名称' });
    const submit = invite.getByRole('button', { name: '创建邀请' });
    expect(invite.getByRole('combobox', { name: '角色' })).toHaveValue('reader');

    await user.type(name, '   ');
    await user.click(submit);
    expect(await invite.findByRole('alert')).toHaveTextContent('请输入设备名称。');
    expect(onInvite).not.toHaveBeenCalled();

    await user.clear(name);
    await user.type(name, 'Review tablet');
    await user.click(submit);
    expect(await invite.findByRole('alert')).toHaveTextContent('Enter a device name.');
    await user.click(submit);
    expect(onInvite).toHaveBeenLastCalledWith({ relayId: 'relay-a', name: 'Review tablet', role: 'reader' });
    expect(await screen.findByLabelText('一次性邀请链接')).toHaveValue(invitationLink);
  });
});
