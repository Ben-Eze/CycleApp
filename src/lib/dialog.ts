import { Alert } from 'react-native';

// Native alerts. On web, Alert is a no-op, so dialog.web.ts uses the browser's dialogs instead.

export function notify(title: string, message?: string): void {
  Alert.alert(title, message);
}

// Asks for one line of text; resolves null if cancelled.
export function promptText(title: string, message: string, initial: string): Promise<string | null> {
  return new Promise((resolve) =>
    Alert.prompt(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Save', onPress: (value?: string) => resolve(value ?? null) },
      ],
      'plain-text',
      initial,
    ),
  );
}

// Resolves true if the rider picks the action.
export function confirm(title: string, message: string, action: string, destructive = false): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]),
  );
}
