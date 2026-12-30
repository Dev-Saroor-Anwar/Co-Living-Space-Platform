export function calculateCompatibility(prefA, prefB) {
  if (!prefA || !prefB) {
    return { score: 50, highlights: ["Complete preferences for a closer match"] };
  }

  let points = 0;
  let maxPoints = 0;
  const highlights = [];

  // City match (20 pts)
  maxPoints += 20;
  if (
    prefA.preferred_city &&
    prefB.preferred_city &&
    prefA.preferred_city.trim().toLowerCase() ===
      prefB.preferred_city.trim().toLowerCase()
  ) {
    points += 20;
    highlights.push(`Same preferred city (${prefA.preferred_city})`);
  }

  // Budget overlap (20 pts)
  maxPoints += 20;
  const minOverlap = Math.max(prefA.budget_min || 0, prefB.budget_min || 0);
  const maxOverlap = Math.min(prefA.budget_max || 0, prefB.budget_max || 0);
  if (minOverlap <= maxOverlap && maxOverlap > 0) {
    points += 20;
    highlights.push("Aligned monthly budget range");
  } else {
    points += 5;
  }

  // Sleep schedule (15 pts)
  maxPoints += 15;
  if (
    prefA.sleep_schedule === prefB.sleep_schedule ||
    prefA.sleep_schedule === "flexible" ||
    prefB.sleep_schedule === "flexible"
  ) {
    points += 15;
    highlights.push("Compatible sleep schedule");
  }

  // Cleanliness level (15 pts)
  maxPoints += 15;
  const diff = Math.abs(
    Number(prefA.cleanliness_level || 3) - Number(prefB.cleanliness_level || 3)
  );
  if (diff === 0) {
    points += 15;
    highlights.push("Identical cleanliness standard");
  } else if (diff === 1) {
    points += 11;
    highlights.push("Similar cleanliness standard");
  } else if (diff === 2) {
    points += 6;
  }

  // Smoking preference (10 pts)
  maxPoints += 10;
  if (Boolean(prefA.smoking) === Boolean(prefB.smoking)) {
    points += 10;
    highlights.push(prefA.smoking ? "Smoking friendly" : "Smoke-free match");
  }

  // Pets preference (10 pts)
  maxPoints += 10;
  if (Boolean(prefA.pets) === Boolean(prefB.pets)) {
    points += 10;
  }

  // Work from home & guest policy (10 pts)
  maxPoints += 10;
  if (Boolean(prefA.work_from_home) === Boolean(prefB.work_from_home)) {
    points += 5;
  }
  if (prefA.guests_policy === prefB.guests_policy) {
    points += 5;
    highlights.push("Matching visitor policy");
  }

  // Gender preference (10 pts). Counts only when one of the two has a
  // preference and the other person's gender is known.
  const checks = [
    [prefA.gender_preference, prefB.gender],
    [prefB.gender_preference, prefA.gender]
  ].filter(([wanted, gender]) => wanted && wanted !== "any" && gender);
  if (checks.length > 0) {
    maxPoints += 10;
    if (checks.every(([wanted, gender]) => wanted === gender)) {
      points += 10;
    } else {
      highlights.unshift("Outside a gender preference");
    }
  }

  const score = Math.round((points / maxPoints) * 100);
  return { score, highlights: highlights.slice(0, 3) };
}
