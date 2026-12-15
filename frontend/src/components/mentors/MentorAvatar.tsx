import { useState } from 'react';
import { mentorPhotoUrl } from '../../lib/mentor-photos';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/**
 * Mentor photo, or their initials until one is added. Decorative: the name is
 * always shown next to it.
 */
export function MentorAvatar({
  slug,
  src,
  name,
  size = 'md',
}: {
  slug: string;
  src: string | null;
  name: string;
  size?: 'md' | 'lg';
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const photo = mentorPhotoUrl(slug, src);
  const box = size === 'lg' ? 'size-28 text-3xl' : 'size-16 text-xl';
  if (!photo || failedSrc === photo) {
    return (
      <div
        aria-hidden="true"
        className={`${box} flex shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-900`}
      >
        {initials(name)}
      </div>
    );
  }
  return (
    <img
      src={photo}
      alt=""
      onError={() => setFailedSrc(photo)}
      className={`${box} shrink-0 rounded-full object-cover`}
    />
  );
}
