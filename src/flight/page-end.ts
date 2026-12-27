/**
 * How far down the window something is, as a part of the window's height, once the page has scrolled
 * to its end. It can't get higher than that.
 *
 * @param top Where it is in the window now, in CSS pixels.
 */
export function getHeightAtPageEnd(top: number): number {
  const wayLeft = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
  return (top - wayLeft) / window.innerHeight;
}
