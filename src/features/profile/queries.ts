import { queryOptions, skipToken, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';
import { clubKeys } from '@/features/clubs/queries';

import { fetchProfile, removeAvatar, updateProfile, uploadAvatar } from './api';
import { pickAvatarImage } from './avatarImage';
import type { ProfileFormValues } from './schema';

export const profileKeys = {
  all: ['profile'] as const,
  detail: (userId: string) => ['profile', userId] as const,
};

export function profileQueryOptions(userId: string) {
  return queryOptions({
    queryKey: profileKeys.detail(userId),
    queryFn: () => fetchProfile(userId),
  });
}

export function useMyProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: profileKeys.detail(userId ?? ''),
    queryFn: userId ? () => fetchProfile(userId) : skipToken,
  });
}

export function useUpdateProfile() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: ProfileFormValues) => {
      if (!userId) throw new Error('NOT_AUTHENTICATED');
      return updateProfile(userId, values);
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKeys.detail(profile.id), profile);
    },
  });
}

/** Fotoğraf profilin yanında kulüplerin üye listelerinde de görünür */
function refreshAvatar(queryClient: QueryClient, userId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: profileKeys.all }),
    queryClient.invalidateQueries({ queryKey: clubKeys.all(userId) }),
  ]);
}

/** Galeriden fotoğraf seçtirip profil fotoğrafı yapar; kişi vazgeçerse `false` döner */
export function useChangeAvatar() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('NOT_AUTHENTICATED');
      const fileUri = await pickAvatarImage();
      if (!fileUri) return false;
      await uploadAvatar(userId, fileUri);
      return true;
    },
    onSuccess: (changed) => (changed && userId ? refreshAvatar(queryClient, userId) : undefined),
  });
}

export function useRemoveAvatar() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeAvatar,
    onSuccess: () => (userId ? refreshAvatar(queryClient, userId) : undefined),
  });
}
