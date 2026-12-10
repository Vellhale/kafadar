import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, TextField } from '@/components/ui';
import { isErrorKey, toUserMessage } from '@/lib/errors';
import { ClubLimitNotice } from '@/features/premium/components/ClubLimitNotice';
import { makeStyles, radius, spacing } from '@/theme';

import type { ClubCard } from '../api';
import { JOIN_NOTE_MAX_LENGTH, MAX_CLUB_MEMBERS } from '../constants';
import { useCancelJoinRequest, useRequestToJoin } from '../queries';

type JoinRequestPanelProps = {
  club: ClubCard;
  onWatchAd: () => void;
  onSeePlans: () => void;
};

/** Onaylı kulübün sayfasında üye olmayanlara: istek gönderme, bekleyen isteği geri çekme */
export function JoinRequestPanel({ club, onWatchAd, onSeePlans }: JoinRequestPanelProps) {
  const styles = useStyles();
  const [note, setNote] = useState('');
  const send = useRequestToJoin(club.id);
  const cancel = useCancelJoinRequest(club.id);
  const full = club.memberCount >= MAX_CLUB_MEMBERS;

  if (club.myRequest === 'pending') {
    return (
      <View style={styles.card}>
        <AppText variant="bodyStrong">İsteğin gönderildi</AppText>
        <AppText variant="caption" tone="muted">
          Kulübün yöneticisi ya da moderatörü kabul edince sana haber vereceğiz.
        </AppText>
        {cancel.error ? <AppText tone="danger">{toUserMessage(cancel.error)}</AppText> : null}
        <Button title="İsteği geri çek" variant="ghost" size="sm" loading={cancel.isPending} onPress={() => cancel.mutate()} />
      </View>
    );
  }

  if (club.myRequest === 'declined') {
    return (
      <View style={styles.card}>
        <AppText variant="bodyStrong">İsteğin kabul edilmedi</AppText>
        <AppText variant="caption" tone="muted">
          Bu kulübe bir hafta sonra yeniden istek gönderebilirsin. Zevkine uyan başka kulüplere Keşfet’ten bakabilirsin.
        </AppText>
      </View>
    );
  }

  if (full) return <Button title="Kulüp dolu" disabled onPress={() => {}} />;

  return (
    <View style={styles.form}>
      <AppText variant="caption" tone="muted">
        Bu kulübe katılmak için istek gönder. Kulübün yöneticisi ya da moderatörü kabul edince üye olursun.
      </AppText>
      <TextField
        label="Kendinden kısaca bahset (isteğe bağlı)"
        value={note}
        onChangeText={setNote}
        hint={`${note.length}/${JOIN_NOTE_MAX_LENGTH}`}
        placeholder="Örn. Nolan filmlerini çok severim, haftada bir film izlerim."
        multiline
        maxLength={JOIN_NOTE_MAX_LENGTH}
        style={styles.note}
      />
      <Button title="Katılma isteği gönder" loading={send.isPending} onPress={() => send.mutate(note)} />
      {isErrorKey(send.error, 'CLUB_LIMIT_REACHED') ? (
        <ClubLimitNotice
          onWatchAd={() => {
            send.reset();
            onWatchAd();
          }}
          onSeePlans={() => {
            send.reset();
            onSeePlans();
          }}
        />
      ) : send.error ? (
        <AppText tone="danger">{toUserMessage(send.error)}</AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  form: {
    gap: spacing.md,
  },
  note: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
}));
