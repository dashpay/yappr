import { Image } from 'expo-image';
import { memo, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { cn } from '~/lib-allowlist';

import { slimDicebearSvg, useDefaultAvatarStyle, useDicebearSvg } from './avatar-svg';
import type { CardAvatar } from './post/types';
import { hitSlopFor, motion, tw } from './tokens';
import { useMediaUrlSource } from './use-media-source';

/** UX_SPEC §2.3. `profile` is the web's 128 scaled for phones. */
const AVATAR_SIZES = { xs: 24, sm: 32, md: 40, lg: 48, xl: 64, profile: 88 } as const;
export type AvatarSize = keyof typeof AVATAR_SIZES;

const SVG_DATA_URI = /^data:image\/svg\+xml(;[^,]*)?,([\s\S]*)$/i;

/**
 * The SVG markup inside a `data:image/svg+xml` URI, or null for anything
 * else. The engine renders DiceBear avatars to base64 data URIs
 * (lib/services/avatar-generator); they are drawn locally, never fetched.
 */
export function svgFromDataUri(uri: string): string | null {
  const match = SVG_DATA_URI.exec(uri);
  if (!match) return null;
  const [, params = '', data = ''] = match;
  try {
    if (!/;base64/i.test(params)) return decodeURIComponent(data);
    // atob yields one char per byte; percent-encode them to decode UTF-8.
    const binary = atob(data);
    return decodeURIComponent(
      binary.replace(/[\s\S]/g, (ch) => `%${ch.charCodeAt(0).toString(16).padStart(2, '0')}`),
    );
  } catch {
    return null;
  }
}

export interface AvatarProps {
  /** The engine's `AvatarDTO`: an image URI, or a DiceBear recipe drawn via `AvatarSvgProvider`. */
  avatar?: CardAvatar;
  /** Whose avatar: the engine renders a recipe per identity. */
  identityId?: string;
  /** An image URL, or a `data:image/svg+xml` URI. */
  uri?: string;
  /** Raw SVG markup, for a DiceBear avatar the engine handed over as a string. */
  svg?: string;
  size?: AvatarSize;
  /** The person's name; makes a tappable avatar read "{name}'s profile". */
  name?: string;
  onPress?: () => void;
  testID?: string;
  className?: string;
}

/** Markup from a prop or data URI, slimmed as recipe markup already is. */
function svgMarkup(source: string | undefined): string | null {
  if (!source) return null;
  const markup = source.trimStart().startsWith('<') ? source : svgFromDataUri(source);
  return markup === null ? null : slimDicebearSvg(markup);
}

/**
 * A round avatar (web `UserAvatar`): DiceBear SVG drawn with `SvgXml`, any
 * other URL through `expo-image`, a `bg.skeleton` circle while it loads and
 * when there is nothing to show. An image that fails to load gives way to the
 * identity's default DiceBear avatar.
 */
export const Avatar = memo(function Avatar({
  avatar,
  identityId,
  uri: uriProp,
  svg: svgProp,
  size = 'md',
  name,
  onPress,
  testID,
  className,
}: AvatarProps) {
  const defaultStyle = useDefaultAvatarStyle();
  const storedUri = avatar?.uri ?? uriProp ?? undefined;
  const diameter = AVATAR_SIZES[size];
  // The profile avatar's 4 pt ring sits inside its diameter; the picture fills the rest.
  const inner = size === 'profile' ? diameter - 8 : diameter;
  // Starts over with another URL, so a recycled cell showing someone else retries.
  const { uri, failed: exhausted, onLoad, onProgress, onError } = useMediaUrlSource(storedUri, 'avatar');
  const failed = storedUri !== undefined && exhausted;
  const recipe = avatar?.dicebear ?? (failed && identityId ? { style: defaultStyle, seed: identityId } : null);
  const recipeSvg = useDicebearSvg(identityId, recipe);
  const markup = useMemo(
    () => (svgProp === undefined && recipeSvg !== undefined ? recipeSvg : svgMarkup(svgProp ?? storedUri)),
    [svgProp, recipeSvg, storedUri],
  );

  let content = null;
  // DiceBear art is transparent: it gets a backdrop that keeps black line art visible in dark mode.
  let transparent = false;
  if (markup) {
    transparent = true;
    content = <SvgXml xml={markup} width={inner} height={inner} testID="avatar-svg" />;
  } else if (uri) {
    content = (
      <Image
        source={{ uri }}
        style={{ width: inner, height: inner }}
        contentFit="cover"
        transition={motion.fast}
        recyclingKey={uri}
        onLoad={onLoad}
        onProgress={onProgress}
        onError={onError}
        accessible={false}
        testID="avatar-image"
      />
    );
  } else if (recipe) {
    // A recipe still rendering waits on its backdrop, so a dark feed does not flash dark to light.
    transparent = true;
  }

  const circle = (
    <View
      testID={onPress ? undefined : testID}
      importantForAccessibility={onPress ? undefined : 'no-hide-descendants'}
      accessibilityElementsHidden={!onPress}
      className={cn(
        'overflow-hidden rounded-full',
        transparent ? tw.avatarBackdrop : tw.bgSkeleton,
        size === 'profile' && 'border-4 border-white dark:border-neutral-900',
        className,
      )}
      style={{ width: diameter, height: diameter }}
    >
      {content}
    </View>
  );

  if (!onPress) return circle;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name ? `${name}'s profile` : 'Profile'}
      hitSlop={hitSlopFor(diameter)}
      onPress={onPress}
      testID={testID}
      className="active:opacity-80"
    >
      {circle}
    </Pressable>
  );
});
