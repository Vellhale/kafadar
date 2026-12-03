import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionSheet, AppText, Button, ErrorView, KeyboardAvoidingContainer, LoadingView } from '@/components/ui';
import { useUserId } from '@/features/auth/AuthProvider';
import { ClubCover } from '@/features/clubs/components/ClubCover';
import { useClub } from '@/features/clubs/queries';
import { useBlockUser, useReport } from '@/features/moderation/queries';
import { blockSheet, reportSheet, type SheetContent } from '@/features/moderation/sheets';
import { avatarUrl } from '@/lib/avatars';
import { toUserMessage } from '@/lib/errors';
import { firstName } from '@/lib/text';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { ChatMessage } from '../api';
import { ChatComposer } from '../components/ChatComposer';
import { MessageBubble } from '../components/MessageBubble';
import { useClubMessages, useDeleteMessage, useLiveClubMessages, useMarkClubRead, useSendMessage } from '../queries';
import { buildChatRows } from '../timeline';

type ClubChatScreenProps = {
  clubId: string;
  onBack: () => void;
  onOpenPerson: (userId: string) => void;
};

/** Mesaja uzun basınca açılan alt sayfanın adımı */
type SheetState = { step: 'actions' | 'report' | 'block'; message: ChatMessage } | null;

const NOTICE_MS = 4000;

export function ClubChatScreen({ clubId, onBack, onOpenPerson }: ClubChatScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  const userId = useUserId() ?? null;
  const club = useClub(clubId);
  const messages = useClubMessages(clubId);
  useLiveClubMessages(clubId);
  const sender = useSendMessage(clubId);
  const remove = useDeleteMessage(clubId);
  const block = useBlockUser();
  const report = useReport();

  const [draft, setDraft] = useState('');
  const [sheet, setSheet] = useState<SheetState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const allMessages = messages.data?.pages.flat() ?? [];
  const members = new Map((club.data?.members ?? []).map((member) => [member.userId, member]));

  // Sonradan katılan birinin Realtime ile gelen ilk mesajında adı bilinmiyorsa üye listesini tazele
  const hasUnknownSender = allMessages.some(
    (message) => message.senderId !== null && message.sender === null && !members.has(message.senderId),
  );
  const refetchClub = club.refetch;
  useEffect(() => {
    if (hasUnknownSender) void refetchClub();
  }, [hasUnknownSender, refetchClub]);

  // Sohbet açıkken gelen her mesaj okunmuş sayılır; çıkarken de son an kaydedilir
  const markRead = useMarkClubRead(clubId);
  const newestId = allMessages[0]?.id;
  useEffect(() => {
    markRead();
    return markRead;
  }, [markRead, newestId]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  if (club.isPending) return <LoadingView />;
  if (club.isError) {
    return (
      <ErrorView
        message={toUserMessage(club.error)}
        onRetry={() => void club.refetch()}
        secondaryAction={{ label: 'Geri dön', onPress: onBack }}
      />
    );
  }
  if (!club.data) {
    return <ErrorView message="Kulüp bulunamadı ya da kapanmış." secondaryAction={{ label: 'Geri dön', onPress: onBack }} />;
  }

  const data = club.data;
  const rows = buildChatRows(allMessages, userId);

  const nameOf = (message: ChatMessage) => {
    const member = message.senderId ? members.get(message.senderId) : undefined;
    return message.sender?.displayName ?? member?.displayName ?? message.sender?.username ?? member?.username ?? 'Kafadar';
  };
  // Fotoğraf değişince eskisi silinir: üyelerinki güncel kulüp bilgisinden, ayrılanlarınki mesajın profilinden gelir
  const avatarOf = (message: ChatMessage) => {
    const member = message.senderId ? members.get(message.senderId) : undefined;
    return avatarUrl(member ? member.avatarPath : message.sender?.avatarPath);
  };

  const otherNames = data.members
    .filter((member) => member.userId !== userId)
    .map((member) => firstName(member.displayName, member.username));
  const subtitle = !data.isMember
    ? `${data.memberCount} üye`
    : otherNames.length > 0
      ? `${otherNames.join(', ')} ve sen`
      : 'Şimdilik yalnızsın; kulübe katılanlar burada görünecek';

  const submit = () => {
    const body = draft.trim();
    if (!body) return;
    sender.reset();
    setDraft('');
    // Gönderilemezse yazdığı kaybolmasın
    sender.send(body, { onError: () => setDraft((current) => current || body) });
  };

  const openSender = (message: ChatMessage) => {
    if (message.senderId && message.senderId !== userId) onOpenPerson(message.senderId);
  };

  const sheetContent = (): SheetContent | null => {
    if (!sheet) return null;
    const { message } = sheet;
    const senderId = message.senderId;

    if (sheet.step === 'actions' && senderId === userId) {
      return {
        options: [
          {
            label: 'Mesajı sil',
            icon: 'trash-outline',
            destructive: true,
            onPress: () => {
              setSheet(null);
              remove.mutate(message.id, { onError: (error) => setNotice(toUserMessage(error)) });
            },
          },
        ],
      };
    }
    if (!senderId) return null;

    const fullName = nameOf(message);
    const name = firstName(fullName, null);
    if (sheet.step === 'actions') {
      return {
        title: fullName,
        options: [
          {
            label: 'Profili gör',
            icon: 'person-circle-outline',
            onPress: () => {
              setSheet(null);
              onOpenPerson(senderId);
            },
          },
          { label: 'Mesajı raporla', icon: 'flag-outline', onPress: () => setSheet({ step: 'report', message }) },
          { label: 'Engelle', icon: 'ban-outline', destructive: true, onPress: () => setSheet({ step: 'block', message }) },
        ],
      };
    }
    if (sheet.step === 'report') {
      return reportSheet((reason) => {
        setSheet(null);
        report.mutate(
          { reportedUserId: senderId, messageId: message.id, clubId, reason },
          {
            onSuccess: () => setNotice('Teşekkürler, raporun alındı.'),
            onError: (error) => setNotice(toUserMessage(error)),
          },
        );
      });
    }
    return blockSheet(name, () => {
      setSheet(null);
      block.mutate(senderId, {
        onSuccess: () => setNotice(`${name} engellendi; mesajlarını artık görmeyeceksin.`),
        onError: (error) => setNotice(toUserMessage(error)),
      });
    });
  };
  const content = sheetContent();

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Geri" style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <ClubCover name={data.name} height={40} style={styles.thumb} />
        <View style={styles.headerText}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {data.name}
          </AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {subtitle}
          </AppText>
        </View>
      </View>

      {data.isMember ? (
        <KeyboardAvoidingContainer>
          {messages.isPending ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.accentText} />
            </View>
          ) : messages.isError ? (
            <View style={styles.center}>
              <AppText tone="danger" align="center">
                {toUserMessage(messages.error)}
              </AppText>
              <Button title="Tekrar dene" variant="secondary" onPress={() => void messages.refetch()} />
            </View>
          ) : rows.length === 0 ? (
            <EmptyChat />
          ) : (
            <FlatList
              inverted
              data={rows}
              keyExtractor={(row) => row.key}
              renderItem={({ item }) =>
                item.type === 'day' ? (
                  <DaySeparator label={item.label} />
                ) : (
                  <MessageBubble
                    row={item}
                    senderName={nameOf(item.message)}
                    senderAvatar={avatarOf(item.message)}
                    onLongPress={() => setSheet({ step: 'actions', message: item.message })}
                    onPressSender={() => openSender(item.message)}
                  />
                )
              }
              // Ters liste: "son" en eski mesajlardır
              onEndReached={() => {
                if (messages.hasNextPage && !messages.isFetchingNextPage) void messages.fetchNextPage();
              }}
              onEndReachedThreshold={0.4}
              ListFooterComponent={
                messages.isFetchingNextPage ? <ActivityIndicator color={colors.accentText} style={styles.older} /> : undefined
              }
              contentContainerStyle={styles.list}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
            />
          )}

          {notice || sender.error ? (
            <AppText variant="caption" tone={notice ? 'muted' : 'danger'} align="center" style={styles.notice}>
              {notice ?? `Mesaj gönderilemedi. ${toUserMessage(sender.error)}`}
            </AppText>
          ) : null}
          <ChatComposer value={draft} onChangeText={setDraft} onSend={submit} />
        </KeyboardAvoidingContainer>
      ) : (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={28} color={colors.textMuted} />
          <AppText variant="heading" align="center">
            Sohbet yalnızca üyelere açık
          </AppText>
          <AppText tone="muted" align="center">
            Kulübe katılınca mesajları görebilir ve yazabilirsin.
          </AppText>
          <Button title="Kulübe dön" variant="secondary" onPress={onBack} />
        </View>
      )}

      <ActionSheet
        visible={content !== null}
        title={content?.title}
        message={content?.message}
        options={content?.options ?? []}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
}

function DaySeparator({ label }: { label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.day}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </View>
  );
}

function EmptyChat() {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <View style={styles.emptyIcon}>
        <Ionicons name="chatbubbles" size={26} color={colors.onAccent} />
      </View>
      <AppText variant="heading" align="center">
        Sohbeti sen başlat
      </AppText>
      <AppText tone="muted" align="center">
        Ne izlediğini, sıradaki filmi ya da aklından çıkmayan sahneyi yaz.
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  back: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: 40,
    borderRadius: radius.md,
  },
  headerText: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  list: {
    paddingVertical: spacing.md,
  },
  older: {
    marginVertical: spacing.md,
  },
  day: {
    alignSelf: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  notice: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xs,
  },
}));
