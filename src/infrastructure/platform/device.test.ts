import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Linking } from 'react-native';

import type { TetherNativeModule } from '@modules/tether';

import { createSystemSettings } from './device';

describe('Android hotspot settings', () => {
  const send = jest.spyOn(Linking, 'sendIntent');
  beforeEach(() => {
    send.mockReset().mockResolvedValue(undefined);
  });

  it.each(['starting', 'running', 'stopping'] as const)('protects a %s Wi-Fi Direct session', async (status) => {
    const native = { getState: () => ({ status }), stop: jest.fn() };
    await createSystemSettings(native as unknown as TetherNativeModule).openHotspotSettings();
    expect(native.stop).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('opens the hotspot screen without launching other settings when available', async () => {
    await createSystemSettings(null).openHotspotSettings();
    expect(send.mock.calls).toEqual([['com.android.settings.WIFI_TETHER_SETTINGS']]);
  });

  it('falls back to wireless settings when the phone lacks both tethering shortcuts', async () => {
    send.mockRejectedValueOnce(new Error('No hotspot activity'))
      .mockRejectedValueOnce(new Error('No tethering activity'));
    await createSystemSettings(null).openHotspotSettings();
    expect(send.mock.calls).toEqual([
      ['com.android.settings.WIFI_TETHER_SETTINGS'],
      ['android.settings.TETHER_SETTINGS'],
      ['android.settings.WIRELESS_SETTINGS'],
    ]);
  });

  it('reports a failed handoff so the screen can show manual instructions', async () => {
    send.mockRejectedValue(new Error('Unavailable'));
    await expect(createSystemSettings(null).openHotspotSettings()).rejects.toThrow('Unavailable');
  });
});
