'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

/** The skills that the visitor picked for the letter, and how to change them. */
export interface PickedSkills {
  picked: string[];
  toggle: (skill: string) => void;
  clear: () => void;
}

const PickedSkillsContext = createContext<PickedSkills | null>(null);

/** Gives the picked skills. It only works inside a PickedSkillsProvider. */
export function usePickedSkills(): PickedSkills {
  const skills = useContext(PickedSkillsContext);
  if (!skills) {
    throw new Error('usePickedSkills needs a PickedSkillsProvider around it.');
  }
  return skills;
}

export interface PickedSkillsProviderProps {
  children: ReactNode;
}

/** Remembers the picked skills for the skills section and the letter. */
export function PickedSkillsProvider({ children }: PickedSkillsProviderProps): ReactNode {
  const [picked, setPicked] = useState<string[]>([]);
  const value = useMemo(
    () => ({
      picked,
      toggle: (skill: string) => {
        setPicked((skills) =>
          skills.includes(skill) ? skills.filter((one) => one !== skill) : [...skills, skill],
        );
      },
      clear: () => {
        setPicked([]);
      },
    }),
    [picked],
  );
  return <PickedSkillsContext value={value}>{children}</PickedSkillsContext>;
}
