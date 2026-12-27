/** Writes a letter to Scott that asks for these skills, or for any help without them. */
export function writeLetter(skills: string[]): string {
  const list = new Intl.ListFormat('en-US', { type: 'conjunction' }).format(skills);
  const person = list === '' ? 'a full-stack developer' : `someone who works with ${list}`;
  return `Hi Scott,\n\nI'm looking for ${person}. Do you have time to talk?`;
}
