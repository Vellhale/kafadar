import { Pressable, View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { makeStyles, spacing } from '@/theme';

import type { ChatRow } from '../timeline';

type MessageBubbleProps = {
  row: Extract<ChatRow, { type: 'message' }>;
  senderName: string;
  /** Gönderenin profil fotoğrafının adresi */
  senderAvatar: string | null;
  onLongPress: () => void;
  onPressSender: () => void;
};

const BUBBLE_RADIUS = 18;
const JOINED_RADIUS = 6;
const AVATAR_SIZE = 28;

export function MessageBubble({ row, senderName, senderAvatar, onLongPress, onPressSender }: MessageBubbleProps) {
  const styles = useStyles();
  const { message, isMine, startsGroup, endsGroup, time } = row;
  const deleted = message.deletedAt !== null;

  if (message.kind === 'system') {
    return (
      <AppText variant="caption" tone="subtle" align="center" style={styles.system}>
        {message.body}
      </AppText>
    );
  }

  // Grup içindeki bitişik köşeler küçük: art arda mesajlar tek parça gibi görünür
  const corners = isMine
    ? {
        borderTopRightRadius: startsGroup ? BUBBLE_RADIUS : JOINED_RADIUS,
        borderBottomRightRadius: endsGroup ? BUBBLE_RADIUS : JOINED_RADIUS,
      }
    : {
        borderTopLeftRadius: startsGroup ? BUBBLE_RADIUS : JOINED_RADIUS,
        borderBottomLeftRadius: endsGroup ? BUBBLE_RADIUS : JOINED_RADIUS,
      };

  return (
    <View style={[styles.row, isMine && styles.rowMine, startsGroup ? styles.groupGap : styles.joinedGap]}>
      {isMine ? null : (
        <View style={styles.avatarSlot}>
          {endsGroup ? (
            <Pressable
              onPress={onPressSender}
              accessibilityRole="button"
              accessibilityLabel={`${senderName} profili`}
              style={styles.avatar}>
              <Avatar name={senderName} seed={message.senderId ?? message.id} uri={senderAvatar} size={AVATAR_SIZE} />
            </Pressable>
          ) : null}
        </View>
      )}

      <View style={[styles.column, isMine && styles.columnMine]}>
        {!isMine && startsGroup ? (
          <AppText variant="caption" tone="muted" numberOfLines={1} style={styles.name} onPress={onPressSender}>
            {senderName}
          </AppText>
        ) : null}

        <Pressable
          onLongPress={onLongPress}
          delayLongPress={300}
          disabled={deleted || message.pending}
          accessibilityHint={deleted ? undefined : 'Seçenekler için basılı tut'}
          style={[
            styles.bubble,
            isMine ? styles.bubbleMine : styles.bubbleTheirs,
            corners,
            deleted && styles.bubbleDeleted,
            message.pending && styles.pending,
          ]}>
          <AppText style={deleted ? styles.deletedText : isMine ? styles.mineText : undefined}>
            {deleted ? 'Bu mesaj silindi' : message.body}
          </AppText>
        </Pressable>

        {endsGroup ? (
          <AppText variant="caption" tone="subtle" style={styles.time}>
            {message.pending ? 'Gönderiliyor…' : time}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  rowMine: {
    justifyContent: 'flex-end',
  },
  groupGap: {
    marginTop: spacing.md,
  },
  joinedGap: {
    marginTop: 2,
  },
  avatarSlot: {
    width: AVATAR_SIZE,
  },
  // Saat satırı balonun altında; avatar balonla aynı hizada dursun
  avatar: {
    marginBottom: 20,
  },
  column: {
    maxWidth: '78%',
    alignItems: 'flex-start',
  },
  columnMine: {
    alignItems: 'flex-end',
  },
  name: {
    marginBottom: 2,
    marginHorizontal: spacing.sm,
  },
  bubble: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
    borderRadius: BUBBLE_RADIUS,
  },
  bubbleMine: {
    backgroundColor: colors.accent,
  },
  bubbleTheirs: {
    backgroundColor: colors.surfaceRaised,
  },
  bubbleDeleted: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.border,
  },
  pending: {
    opacity: 0.6,
  },
  mineText: {
    color: colors.onAccent,
  },
  deletedText: {
    color: colors.textSubtle,
    fontStyle: 'italic',
  },
  time: {
    marginTop: 2,
    marginHorizontal: spacing.sm,
  },
  system: {
    marginVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
}));
