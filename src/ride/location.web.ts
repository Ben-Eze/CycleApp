// Web preview: route recording uses the iOS background location task, so it is off here.
export async function startTracking(): Promise<string | null> {
  return 'route recording runs in the iOS app only';
}

export async function stopTracking(): Promise<void> {}
