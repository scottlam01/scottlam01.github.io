import { useEffect, useState } from 'react';
import { SKILL_ICONS_URL } from '../../content/skill-icons';

/** Loads the drawings of the skills. They are an extra, so the page goes on without them. */
export function useSkillIcons(): HTMLImageElement | null {
  const [icons, setIcons] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const image = new Image();
    image.src = SKILL_ICONS_URL;
    image.decode().then(
      () => {
        setIcons(image);
      },
      (error: unknown) => {
        console.error('The skill icons could not load.', error);
      },
    );
  }, []);
  return icons;
}
