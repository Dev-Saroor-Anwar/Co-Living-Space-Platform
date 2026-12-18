// Demand level compares recent booking requests with the beds still free,
// so a city with many requests and few open beds shows up as high demand.
export function demandLevel(requests30d, openBeds) {
  if (requests30d === 0) return "low";
  if (openBeds === 0) return "high";
  const ratio = requests30d / openBeds;
  if (ratio >= 1) return "high";
  if (ratio >= 0.4) return "medium";
  return "low";
}
