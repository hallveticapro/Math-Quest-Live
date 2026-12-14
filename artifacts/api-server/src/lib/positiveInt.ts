export function readPositiveInt(value: string | undefined, fallback: number) {
  const parsed = Math.floor(Number(value));
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}
