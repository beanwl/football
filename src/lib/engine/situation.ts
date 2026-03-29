/** Pre-snap down / distance / field (yards to goal line for offense, 1–99). */
export type PreSnapSituation = {
  down: number;
  fieldPosition: number;
  yardsToGo: number;
};

export function formatDownDistance(s: PreSnapSituation): string {
  const ord = ["1st", "2nd", "3rd", "4th"][Math.min(4, Math.max(1, s.down)) - 1] ?? `${s.down}th`;
  const goalToGo = s.fieldPosition + s.yardsToGo >= 100;
  const dist = goalToGo ? "goal" : String(s.yardsToGo);
  return `${ord} & ${dist}`;
}
