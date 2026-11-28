export function notify(title: string, message?: string): void {
  window.alert(message ? `${title}\n\n${message}` : title);
}

export async function promptText(title: string, message: string, initial: string): Promise<string | null> {
  return window.prompt(`${title}\n\n${message}`, initial);
}

export async function confirm(title: string, message: string, _action: string, _destructive = false): Promise<boolean> {
  return window.confirm(`${title}\n\n${message}`);
}
