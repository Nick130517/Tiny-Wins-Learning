import React from 'react';
import { Modal, View } from 'react-native';
import { colors } from '../theme';
import { Body, Button, Card, H2 } from './ui';

/** Works the same on Android and web (Alert.alert does not show on web). */
export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(19,28,68,0.55)', justifyContent: 'center', padding: 24 }}>
        <Card colour={colors.cream}>
          <H2>{title}</H2>
          {message ? <Body style={{ marginTop: 8 }}>{message}</Body> : null}
          <View style={{ flexDirection: 'row', gap: 14, marginTop: 20, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Button label={cancelLabel} size="sm" colour={colors.white} onPress={onCancel} />
            <Button label={confirmLabel} size="sm" colour={danger ? colors.coral : colors.star} textColour={danger ? colors.white : colors.ink} onPress={onConfirm} />
          </View>
        </Card>
      </View>
    </Modal>
  );
}
