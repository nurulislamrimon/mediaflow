/** Joins truthy class names. No merge logic: components avoid conflicting utilities instead. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}
