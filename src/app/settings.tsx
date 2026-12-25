import {
  Icon,
  IconButton,
  OutlinedButton,
  OutlinedTextField,
  Row,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, padding } from '@expo/ui/jetpack-compose/modifiers';
import { useAtom, useAtomValue } from 'jotai';
import { type ReactNode, useEffect, useState } from 'react';

import { container } from '@/composition';
import { APP_INFO } from '@/core/app-info';
import {
  DEFAULT_PROXY_SETTINGS,
  IDLE_TIMEOUTS,
  IP_PREFERENCES,
  parseProxyPort,
} from '@/domain/proxy/proxy-settings';
import { BANDS, createDefaultHotspotConfig } from '@/domain/wifi-direct/hotspot-config';
import { generateNetworkName } from '@/domain/wifi-direct/network-name';
import { generatePassphrase } from '@/domain/wifi-direct/passphrase';
import { hotspotConfigAtom, hotspotValidationAtom, proxySettingsAtom } from '@/state/settings';
import { ChoiceRow, Hint, NavRow, Section } from '@/ui/components/rows';
import { Screen } from '@/ui/components/screen';
import { useForegroundTick } from '@/ui/hooks';
import { HotspotRestartRow } from '@/ui/hotspot/restart-row';
import { icons } from '@/ui/icons';
import { t } from '@/ui/strings';

export default function SettingsScreen() {
  const [config, setConfig] = useAtom(hotspotConfigAtom);
  const [proxy, setProxy] = useAtom(proxySettingsAtom);
  const validation = useAtomValue(hotspotValidationAtom);
  const [showPassword, setShowPassword] = useState(true);
  const [portText, setPortText] = useState(String(proxy.port));
  useForegroundTick(); // re-render on return from system settings
  const batteryOk = container.system.isIgnoringBatteryOptimizations();

  const errors = validation.ok ? {} : validation.error;
  const portResult = parseProxyPort(portText);

  const resetDefaults = () => {
    setConfig(createDefaultHotspotConfig(container.deviceLabel, APP_INFO.ssidSuffix, container.random));
    setProxy(DEFAULT_PROXY_SETTINGS);
    setPortText(String(DEFAULT_PROXY_SETTINGS.port));
  };

  return (
    <Screen title={t.settings.title} back>
      <HotspotRestartRow />
      <Section title={t.settings.network}>
        <Field
          label={t.settings.networkName}
          value={config.networkName}
          onChange={(networkName) => setConfig((c) => ({ ...c, networkName }))}
          error={errors.networkName && t.settings.nameErrors[errors.networkName]}
          hint={t.settings.networkNameHint}
          trailing={
            <IconButton
              onClick={() =>
                setConfig((c) => ({
                  ...c,
                  networkName: generateNetworkName(container.deviceLabel, APP_INFO.ssidSuffix, container.random),
                }))
              }>
              <Icon source={icons.generate} contentDescription={t.settings.generate} />
            </IconButton>
          }
        />
        <Field
          label={t.settings.password}
          value={config.passphrase}
          onChange={(passphrase) => setConfig((c) => ({ ...c, passphrase }))}
          error={errors.passphrase && t.settings.passwordErrors[errors.passphrase]}
          hint={t.settings.passwordHint}
          password={!showPassword}
          trailing={
            <Row>
              <IconButton onClick={() => setShowPassword((v) => !v)}>
                <Icon
                  source={showPassword ? icons.hide : icons.show}
                  contentDescription={showPassword ? t.common.hide : t.common.show}
                />
              </IconButton>
              <IconButton onClick={() => setConfig((c) => ({ ...c, passphrase: generatePassphrase(container.random) }))}>
                <Icon source={icons.generate} contentDescription={t.settings.generate} />
              </IconButton>
            </Row>
          }
        />
        <Text style={{ typography: 'labelLarge' }} modifiers={[padding(16, 8, 16, 0)]}>
          {t.settings.band}
        </Text>
        <ChoiceRow
          options={BANDS.map((value) => ({ value, label: t.settings.bands[value] }))}
          value={config.band}
          onChange={(band) => setConfig((c) => ({ ...c, band }))}
        />
        <Hint>{t.settings.bandHint}</Hint>
      </Section>

      <Section title={t.settings.proxy}>
        <Field
          label={t.settings.port}
          value={portText}
          keyboard="number"
          onChange={(text) => {
            setPortText(text);
            const parsed = parseProxyPort(text);
            if (parsed.ok) setProxy((p) => ({ ...p, port: parsed.value }));
          }}
          error={portResult.ok ? undefined : t.settings.portInvalid}
          hint={t.settings.portHint}
        />
        <Text style={{ typography: 'labelLarge' }} modifiers={[padding(16, 8, 16, 0)]}>
          {t.settings.ipPreference}
        </Text>
        <ChoiceRow
          options={IP_PREFERENCES.map((value) => ({ value, label: t.settings.ipPreferences[value] }))}
          value={proxy.ipPreference}
          onChange={(ipPreference) => setProxy((p) => ({ ...p, ipPreference }))}
        />
      </Section>

      <Section title={t.settings.power}>
        <Text style={{ typography: 'labelLarge' }} modifiers={[padding(16, 8, 16, 0)]}>
          {t.settings.idleTimer}
        </Text>
        <ChoiceRow
          options={IDLE_TIMEOUTS.map((value) => ({ value, label: t.settings.idleTimers[value] }))}
          value={proxy.idleTimeoutMinutes}
          onChange={(idleTimeoutMinutes) => setProxy((p) => ({ ...p, idleTimeoutMinutes }))}
        />
        <Hint>{t.settings.idleHint}</Hint>
        <NavRow
          icon={batteryOk ? icons.batteryOk : icons.batteryAlert}
          title={t.settings.battery}
          subtitle={batteryOk ? t.settings.batteryOk : t.settings.batteryAsk}
          onPress={() => void container.system.openBatteryOptimization()}
        />
      </Section>

      <OutlinedButton onClick={resetDefaults} modifiers={[fillMaxWidth()]}>
        <Text>{t.settings.reset}</Text>
      </OutlinedButton>
    </Screen>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  password?: boolean;
  keyboard?: 'text' | 'number';
  trailing?: ReactNode;
};

/** Outlined text field bound to a persisted value; external changes (Generate, Reset) flow back in. */
function Field({ label, value, onChange, error, hint, password = false, keyboard = 'text', trailing }: FieldProps) {
  const state = useNativeState(value);
  useEffect(() => {
    if (state.get() !== value) state.set(value);
  }, [state, value]);

  return (
    <OutlinedTextField
      value={state}
      onValueChange={onChange}
      singleLine
      isError={Boolean(error)}
      visualTransformation={password ? 'password' : 'none'}
      keyboardOptions={{ keyboardType: keyboard, autoCorrectEnabled: false, capitalization: 'none' }}
      modifiers={[fillMaxWidth(), padding(16, 8, 16, 0)]}>
      <OutlinedTextField.Label>
        <Text>{label}</Text>
      </OutlinedTextField.Label>
      {error || hint ? (
        <OutlinedTextField.SupportingText>
          <Text>{error ?? hint ?? ''}</Text>
        </OutlinedTextField.SupportingText>
      ) : null}
      {trailing ? <OutlinedTextField.TrailingIcon>{trailing}</OutlinedTextField.TrailingIcon> : null}
    </OutlinedTextField>
  );
}
