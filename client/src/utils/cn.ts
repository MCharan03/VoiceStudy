export const cn = (...values: (string | false | null | undefined)[]): string =>
  values.filter(Boolean).join(' ');

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const titleCase = (value: string): string =>
  value.length === 0 ? value : value.charAt(0).toUpperCase() + value.slice(1);
