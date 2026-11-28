export function notify(title: string, message?: string): void {
  window.alert(message ? `${title}\n\n${message}` : title);
}

export async function confirm(title: string, message: string, _action: string, _destructive = false): Promise<boolean> {
  return window.confirm(`${title}\n\n${message}`);
}
