import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, Button } from '@/components/ui';
import { avatarUrl } from '@/lib/avatars';
import { toUserMessage } from '@/lib/errors';
import { hapticSelection } from '@/lib/haptics';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { QuestionMember } from '../api';
import { SIMILARITY_SCALE } from '../constants';
import { useAnswerAcquaintance, useAnswerSimilarity, useClubQuestion } from '../queries';

type ClubQuestionCardProps = {
  clubId: string;
};

/**
 * Kulüp sayfasında üyelere: saha araştırmasının iki kısa sorusundan sıradaki.
 * Kulübe katılınca önceden tanışıklık, ilk oturumdan sonra algılanan zevk benzerliği sorulur.
 */
export function ClubQuestionCard({ clubId }: ClubQuestionCardProps) {
  const question = useClubQuestion(clubId, true);
  if (!question.data) return null;
  return question.data.kind === 'acquaintance' ? (
    <AcquaintanceQuestion clubId={clubId} members={question.data.members} />
  ) : (
    <SimilarityQuestion clubId={clubId} />
  );
}

function AcquaintanceQuestion({ clubId, members }: { clubId: string; members: QuestionMember[] }) {
  const colors = useColors();
  const styles = useStyles();
  const [known, setKnown] = useState<string[]>([]);
  const answer = useAnswerAcquaintance(clubId);

  const toggle = (userId: string) => {
    hapticSelection();
    setKnown((current) => (current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId]));
  };

  return (
    <QuestionFrame title="Bu kulüpte önceden tanıdığın biri var mı?" hint="Tanıdıklarını işaretle; kimseyi tanımıyorsan boş bırak.">
      <View style={styles.members}>
        {members.map((member) => {
          const name = member.displayName ?? member.username ?? 'Kafadar';
          const selected = known.includes(member.userId);
          return (
            <Pressable
              key={member.userId}
              onPress={() => toggle(member.userId)}
              accessibilityRole="checkbox"
              accessibilityLabel={name}
              accessibilityState={{ checked: selected }}
              style={({ pressed }) => [styles.memberRow, selected && styles.memberSelected, pressed && styles.pressed]}>
              <Avatar name={name} seed={member.userId} uri={avatarUrl(member.avatarPath)} size={36} />
              <AppText variant="bodyStrong" numberOfLines={1} style={styles.memberName}>
                {name}
              </AppText>
              <Ionicons
                name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={selected ? colors.accentText : colors.textSubtle}
              />
            </Pressable>
          );
        })}
      </View>
      {answer.error ? <AppText tone="danger">{toUserMessage(answer.error)}</AppText> : null}
      <Button
        title={known.length === 0 ? 'Kimseyi tanımıyorum' : 'Kaydet'}
        variant="secondary"
        size="sm"
        loading={answer.isPending}
        onPress={() => answer.mutate(known)}
      />
    </QuestionFrame>
  );
}

function SimilarityQuestion({ clubId }: { clubId: string }) {
  const styles = useStyles();
  const [score, setScore] = useState<number | null>(null);
  const answer = useAnswerSimilarity(clubId);

  return (
    <QuestionFrame title="Bu kulüptekilerin film zevki benimkine ne kadar benziyor?">
      <View style={styles.scale}>
        {SIMILARITY_SCALE.map((value) => {
          const selected = score === value;
          return (
            <Pressable
              key={value}
              onPress={() => {
                hapticSelection();
                setScore(value);
              }}
              hitSlop={4}
              accessibilityRole="radio"
              accessibilityLabel={`${value} / ${SIMILARITY_SCALE.length}`}
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.point, selected && styles.pointSelected, pressed && styles.pressed]}>
              <AppText variant="bodyStrong" style={selected ? styles.pointLabelSelected : undefined}>
                {value}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.anchors}>
        <AppText variant="caption" tone="subtle">
          Hiç benzemiyor
        </AppText>
        <AppText variant="caption" tone="subtle">
          Çok benziyor
        </AppText>
      </View>
      {answer.error ? <AppText tone="danger">{toUserMessage(answer.error)}</AppText> : null}
      <Button
        title="Gönder"
        variant="secondary"
        size="sm"
        disabled={score === null}
        loading={answer.isPending}
        onPress={() => {
          if (score !== null) answer.mutate(score);
        }}
      />
    </QuestionFrame>
  );
}

function QuestionFrame({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Ionicons name="help" size={20} color={colors.accentText} />
        </View>
        <View style={styles.text}>
          <AppText variant="overline" tone="muted">
            Kısa bir soru
          </AppText>
          <AppText variant="bodyStrong">{title}</AppText>
          {hint ? (
            <AppText variant="caption" tone="muted">
              {hint}
            </AppText>
          ) : null}
        </View>
      </View>
      {children}
      <AppText variant="caption" tone="subtle">
        Yanıtını kulüptekiler görmez; yalnızca araştırma için kullanılır.
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  members: {
    gap: spacing.xs,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  memberSelected: {
    backgroundColor: colors.accentSoft,
  },
  memberName: {
    flex: 1,
  },
  scale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  point: {
    flex: 1,
    maxWidth: 44,
    aspectRatio: 1,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  pointSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  pointLabelSelected: {
    color: colors.onAccent,
  },
  anchors: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  pressed: {
    opacity: 0.7,
  },
}));
