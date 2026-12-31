import { View } from 'react-native';
import { XMarkIcon } from 'react-native-heroicons/outline';
import { create } from 'zustand';

import { openInApp } from '~/features/settings/links';
import { cn, IMGUR_AVATAR_REASON, IMGUR_AVATAR_TITLE, isImgurImage } from '~/lib-allowlist';
import { syncStorage } from '~/state/storage';
import { Button } from '~/ui/Button';
import { IconButton } from '~/ui/IconButton';
import { Text } from '~/ui/Text';
import { tw } from '~/ui/tokens';

import { profileWebUrl } from './profile-format';

/** The Imgur address this account closed the card for: another one brings it back. */
const dismissedKey = (identityId: string) => `yappr.imgurAvatarCard.dismissed.${identityId}`;

/** Closed while the app runs, by account: closing the card in Settings also closes the one on the profile tab underneath. */
const useClosed = create<Record<string, string>>()(() => ({}));

/**
 * Asks the signed-in account, whose own avatar is on Imgur, to upload it
 * again. The app has no upload (PRD PROF-08), so the button opens yap.pr's
 * avatar editor. Closing it is remembered for the account and that picture.
 */
export function ImgurAvatarCard({
  identityId,
  avatarUri,
  className,
}: {
  identityId: string;
  avatarUri: string | null | undefined;
  className?: string;
}) {
  const closed = useClosed((s) => s[identityId]);
  if (!isImgurImage(avatarUri) || closed === avatarUri || syncStorage.getItem(dismissedKey(identityId)) === avatarUri) {
    return null;
  }
  const dismiss = () => {
    syncStorage.setItem(dismissedKey(identityId), avatarUri);
    useClosed.setState({ [identityId]: avatarUri });
  };
  return (
    <View className={cn('rounded-2xl border p-4', tw.border, tw.bgSelected, className)} testID="imgur-avatar-card">
      <View className="flex-row items-start gap-2">
        <View className="flex-1 gap-1">
          <Text variant="bodyStrong" tone="emphasis" accessibilityRole="header">
            {IMGUR_AVATAR_TITLE}
          </Text>
          <Text variant="subhead" tone="secondary">
            {IMGUR_AVATAR_REASON} To fix this, sign in on yap.pr and upload it again.
          </Text>
        </View>
        <IconButton
          icon={XMarkIcon}
          accessibilityLabel="Dismiss"
          onPress={dismiss}
          className="-mr-2 -mt-2"
          testID="imgur-avatar-card-dismiss"
        />
      </View>
      <Button
        label="Open yap.pr"
        size="sm"
        layoutStyle={{ alignSelf: 'flex-start', marginTop: 12 }}
        onPress={() => openInApp(`${profileWebUrl(identityId)}&edit=avatar`)}
        testID="imgur-avatar-card-open"
      />
    </View>
  );
}
