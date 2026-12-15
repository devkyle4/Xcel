import { buildMentorPhotoMap, mentorPhotoUrl } from './mentor-photos';

describe('mentorPhotoUrl', () => {
  it('uses an image from the mentor folder, choosing the first alphabetically', () => {
    const map = buildMentorPhotoMap({
      '../assets/mentors/evans-kwasi/02-portrait.jpg': '/assets/portrait-2.jpg',
      '../assets/mentors/evans-kwasi/01-portrait.jpg': '/assets/portrait-1.jpg',
      '../assets/mentors/aaron-alan-cobbinah/aaron.webp': '/assets/aaron.webp',
    });
    expect(map).toEqual({
      'evans-kwasi': '/assets/portrait-1.jpg',
      'aaron-alan-cobbinah': '/assets/aaron.webp',
    });
  });

  it('ignores files outside the mentor folders', () => {
    const map = buildMentorPhotoMap({
      '../assets/logos/ashesi.webp': '/assets/ashesi.webp',
      '../assets/mentors/evans-kwasi/README.md': '/assets/readme.md',
    });
    expect(map).toEqual({});
  });

  it('prefers an https photo set in the admin area', () => {
    expect(mentorPhotoUrl('unknown-mentor', 'https://example.com/photo.jpg')).toBe(
      'https://example.com/photo.jpg',
    );
  });

  it('falls back to initials (null) when no photo is set or dropped in', () => {
    expect(mentorPhotoUrl('unknown-mentor', null)).toBeNull();
  });
});
