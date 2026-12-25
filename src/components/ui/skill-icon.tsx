import type { ReactNode } from 'react';
import { ICON_SIZE, SKILL_ICONS_URL, getIconIndex } from '../../content/skill-icons';

export interface SkillIconProps {
  skill: string;
}

/** The small pixel drawing of a skill. It is only for show, so its name belongs beside it. */
export function SkillIcon({ skill }: SkillIconProps): ReactNode {
  return (
    <span
      aria-hidden="true"
      className="block shrink-0"
      style={{
        width: ICON_SIZE,
        height: ICON_SIZE,
        backgroundImage: `url(${SKILL_ICONS_URL})`,
        backgroundPositionX: -getIconIndex(skill) * ICON_SIZE,
        imageRendering: 'pixelated',
      }}
    />
  );
}
