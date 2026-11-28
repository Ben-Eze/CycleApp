import { Alert } from 'react-native';

// Native alerts. On web, Alert is a no-op, so dialog.web.ts uses the browser's dialogs instead.

export function notify(title: string, message?: string): void {
  Alert.alert(title, message);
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
