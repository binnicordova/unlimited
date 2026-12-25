import {
  Card,
  Column,
  Icon,
  IconButton,
  ListItem,
  Row,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
  useMaterialColors,
} from '@expo/ui/jetpack-compose';
import { alpha, clickable, fillMaxWidth, padding } from '@expo/ui/jetpack-compose/modifiers';
import type { ReactNode } from 'react';

import { icons } from '@/ui/icons';
import { t } from '@/ui/strings';

const TRANSPARENT = { containerColor: 'transparent' } as const;

/** Titled card grouping related rows. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const colors = useMaterialColors();
  return (
    <Column verticalArrangement={{ spacedBy: 8 }} modifiers={[fillMaxWidth()]}>
      {title ? (
        <Text style={{ typography: 'titleSmall' }} color={colors.primary} modifiers={[padding(8, 0, 8, 0)]}>
          {title}
        </Text>
      ) : null}
      <Card modifiers={[fillMaxWidth()]}>
        <Column modifiers={[fillMaxWidth(), padding(0, 4, 0, 4)]}>{children}</Column>
      </Card>
    </Column>
  );
}

type NavRowProps = {
  icon: number;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  enabled?: boolean;
};

/** Icon + title + subtitle; tappable when `onPress` is set. */
export function NavRow({ icon, title, subtitle, onPress, trailing, enabled = true }: NavRowProps) {
  const colors = useMaterialColors();
  const modifiers = [...(onPress && enabled ? [clickable(onPress)] : []), ...(enabled ? [] : [alpha(0.55)])];
  return (
    <ListItem colors={TRANSPARENT} modifiers={modifiers}>
      <ListItem.LeadingContent>
        <Icon source={icon} tint={colors.primary} />
      </ListItem.LeadingContent>
      <ListItem.HeadlineContent>
        <Text>{title}</Text>
      </ListItem.HeadlineContent>
      {subtitle ? (
        <ListItem.SupportingContent>
          <Text>{subtitle}</Text>
        </ListItem.SupportingContent>
      ) : null}
      {trailing || onPress ? (
        <ListItem.TrailingContent>{trailing ?? <Icon source={icons.chevronRight} />}</ListItem.TrailingContent>
      ) : null}
    </ListItem>
  );
}

/** Label + monospace value with a copy button (Wi-Fi name, password, proxy). */
export function CopyRow({ label, value, onCopy }: { label: string; value: string; onCopy: (value: string) => void }) {
  return (
    <ListItem colors={TRANSPARENT}>
      <ListItem.OverlineContent>
        <Text>{label}</Text>
      </ListItem.OverlineContent>
      <ListItem.HeadlineContent>
        <Text style={{ typography: 'titleMedium', fontFamily: 'monospace' }}>{value}</Text>
      </ListItem.HeadlineContent>
      <ListItem.TrailingContent>
        <IconButton onClick={() => onCopy(value)}>
          <Icon source={icons.copy} contentDescription={`${t.common.copy} ${label}`} />
        </IconButton>
      </ListItem.TrailingContent>
    </ListItem>
  );
}

type Choice<T> = { value: T; label: string };

/** Material segmented control for a small, closed set of options. */
export function ChoiceRow<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth(), padding(16, 4, 16, 8)]}>
      {options.map((option) => (
        <SegmentedButton
          key={String(option.value)}
          selected={option.value === value}
          onClick={() => onChange(option.value)}>
          <SegmentedButton.Label>
            <Text>{option.label}</Text>
          </SegmentedButton.Label>
        </SegmentedButton>
      ))}
    </SingleChoiceSegmentedButtonRow>
  );
}

/** Small caption under a control. */
export function Hint({ children }: { children: string }) {
  const colors = useMaterialColors();
  return (
    <Text style={{ typography: 'bodySmall' }} color={colors.onSurfaceVariant} modifiers={[padding(16, 0, 16, 8)]}>
      {children}
    </Text>
  );
}

/** Label/value pair laid out side by side. */
export function Stat({ label, value }: { label: string; value: string }) {
  const colors = useMaterialColors();
  return (
    <Column>
      <Text style={{ typography: 'labelMedium' }} color={colors.onSurfaceVariant}>
        {label}
      </Text>
      <Text style={{ typography: 'titleLarge' }}>{value}</Text>
    </Column>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return (
    <Row horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth(), padding(16, 8, 16, 8)]}>
      {children}
    </Row>
  );
}
