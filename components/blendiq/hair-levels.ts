/** Natural hair levels, from 1 (black) to 10 (lightest blonde). */
export const hairLevels = [
  "#17110f", "#2a1b15", "#3b251b", "#523323", "#6e4730",
  "#8c6040", "#ad7f52", "#c9a06b", "#dfc08d", "#f0ddb5",
].map((color, index) => ({ level: index + 1, color, text: index < 6 ? "#ffffff" : "#21140c" }));

const categories = [[1, 2, 3], [4, 5, 6], [7, 8, 9, 10]];

/**
 * How much of a low and a high level make the desired one. Keep this the same as
 * `LevelCalculatorService` in the app, which rounds each amount for display.
 */
export function mixLevels(low: number, desired: number, high: number, batch: number) {
  const [darks] = categories;
  const sameCategory = categories.some((levels) => levels.includes(low) && levels.includes(high));
  const consecutive = low === desired - 1 && high === desired + 1;
  const weighted = (high - desired) / (high - low);
  // The darkest levels carry more pigment, so they need a little less.
  const lowShare = sameCategory && consecutive ? 0.5 : darks.includes(low) ? weighted * 0.8 : weighted;

  return {
    lowGrams: Math.round(batch * lowShare),
    highGrams: Math.round(batch * (1 - lowShare)),
    lowPercent: Math.round(100 * lowShare),
    highPercent: Math.round(100 * (1 - lowShare)),
  };
}
