import { Card, FilledTonalButton, Row, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, paddingAll, weight } from '@expo/ui/jetpack-compose/modifiers';

type ActionCardProps = { message: string; actionLabel: string; onAction: () => void; enabled?: boolean };

/** A one-line message with a single action (restart to apply settings, restart into an update…). */
export function ActionCard({ message, actionLabel, onAction, enabled = true }: ActionCardProps) {
  return (
    <Card modifiers={[fillMaxWidth()]}>
      <Row verticalAlignment="center" modifiers={[fillMaxWidth(), paddingAll(16)]}>
        <Text style={{ typography: 'bodyMedium' }} modifiers={[weight(1)]}>
          {message}
        </Text>
        <FilledTonalButton enabled={enabled} onClick={onAction}>
          <Text>{actionLabel}</Text>
        </FilledTonalButton>
      </Row>
    </Card>
  );
}
