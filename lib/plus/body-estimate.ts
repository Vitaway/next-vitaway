/**
 * A starting guess for height and weight in the sign-up quiz, from age and sex only.
 * The member sees it filled in and corrects it. It is NOT a measurement: the quiz asks them to check it
 * before it is saved. Conditions are deliberately not used: a condition says nothing reliable about a person's size.
 * Adult values are rough averages for Rwanda (men 168 cm, women 158 cm, BMI about 22 rising to 24 with age).
 * The care team should confirm these numbers before relying on them.
 */

export type BodyEstimate = { height: number; weight: number };

const ADULT_HEIGHT = { M: 168, F: 158, other: 163 } as const;

/** Share of adult height reached at each age, [age, boys, girls]. */
const GROWTH: ReadonlyArray<readonly [number, number, number]> = [
  [2, 0.5, 0.53],
  [5, 0.63, 0.67],
  [8, 0.73, 0.78],
  [10, 0.79, 0.85],
  [12, 0.85, 0.93],
  [14, 0.93, 0.97],
  [16, 0.98, 0.99],
  [17, 1, 1],
];

/** Typical BMI by age for children and teens, [age, bmi]. */
const CHILD_BMI: ReadonlyArray<readonly [number, number]> = [
  [2, 16],
  [5, 15.5],
  [8, 15.8],
  [10, 16.5],
  [12, 17.5],
  [14, 19],
  [16, 20.5],
  [17, 21],
];

function between(table: ReadonlyArray<readonly number[]>, age: number, column: number): number {
  if (age <= table[0][0]) return table[0][column];
  for (let i = 1; i < table.length; i++) {
    const [a1] = table[i];
    if (age <= a1) {
      const [a0] = table[i - 1];
      const share = (age - a0) / (a1 - a0);
      return table[i - 1][column] + share * (table[i][column] - table[i - 1][column]);
    }
  }
  return table[table.length - 1][column];
}

/** sex is the quiz answer: "M", "F" or anything else ("Prefer Not to Say", empty). Under 2 years or out of range: no guess. */
export function estimateBody(age: number, sex: string): BodyEstimate | null {
  if (!Number.isFinite(age) || age < 2 || age > 110) return null;
  const key = sex === "M" ? "M" : sex === "F" ? "F" : "other";
  const adult = ADULT_HEIGHT[key];
  let height: number;
  let bmi: number;
  if (age < 18) {
    const share = between(GROWTH, age, key === "F" ? 2 : 1);
    height = adult * (key === "other" ? (between(GROWTH, age, 1) + between(GROWTH, age, 2)) / 2 : share);
    bmi = between(CHILD_BMI, age, 1);
  } else {
    height = adult - (age >= 80 ? 4 : age >= 60 ? 2 : 0);
    bmi = age >= 60 ? 24 : age >= 40 ? 23 : 22;
  }
  const h = Math.round(height);
  const m = h / 100;
  return { height: h, weight: Math.round(bmi * m * m) };
}
