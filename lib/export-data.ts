export const DELETE_ALL_CONFIRMATION = "DELETE ALL";

export function matchesDeleteConfirmation(value: string): boolean {
  return value.trim() === DELETE_ALL_CONFIRMATION;
}

export function buildExportFilename(localDate: string): string {
  return `pulsr-export-${localDate}.json`;
}

export function countExportedRecords(payload: {
  profile: unknown | null;
  bodyWeights: ReadonlyArray<unknown>;
  waterEntries: ReadonlyArray<unknown>;
  dailyVitals: ReadonlyArray<unknown>;
  sleepNights: ReadonlyArray<unknown>;
  foods: ReadonlyArray<unknown>;
  recipes: ReadonlyArray<unknown>;
  mealEntries: ReadonlyArray<unknown>;
  workoutSessions: ReadonlyArray<unknown>;
  setLogs: ReadonlyArray<unknown>;
  cardioLogs: ReadonlyArray<unknown>;
  planPauses: ReadonlyArray<unknown>;
}): number {
  return (
    (payload.profile ? 1 : 0) +
    payload.bodyWeights.length +
    payload.waterEntries.length +
    payload.dailyVitals.length +
    payload.sleepNights.length +
    payload.foods.length +
    payload.recipes.length +
    payload.mealEntries.length +
    payload.workoutSessions.length +
    payload.setLogs.length +
    payload.cardioLogs.length +
    payload.planPauses.length
  );
}
