// Alerts before a deal starts. They're set on the phone itself; no push
// server, no tokens. Turned on in onboarding or on the Profile tab.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import type { Reminder } from './reminders';

const KEY = 'alerts:v1';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** On in the app AND still allowed in the phone's settings. */
export async function alertsOn() {
  if ((await AsyncStorage.getItem(KEY)) !== 'on') return false;
  return (await Notifications.getPermissionsAsync()).granted;
}

/** False once the phone has asked, whatever the answer was. */
export async function canAskForAlerts() {
  return (await Notifications.getPermissionsAsync()).status === 'undetermined';
}

/** Asks the phone the first time. False = not allowed. */
export async function turnAlertsOn() {
  await Notifications.setNotificationChannelAsync('deals', {
    name: 'Deals about to start',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  const { granted } = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } });
  if (granted) await AsyncStorage.setItem(KEY, 'on');
  return granted;
}

export async function turnAlertsOff() {
  await AsyncStorage.setItem(KEY, 'off');
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Replaces every alert that's set with these. */
export async function setReminders(list: Reminder[]) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of list) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { bar: r.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: 'deals' },
    });
  }
}

/** Calls `open` with the bar's id when an alert is tapped, or was tapped to start the app. */
export function onAlertTapped(open: (barId: string) => void) {
  const handle = (r: Notifications.NotificationResponse | null) => {
    const id = r?.notification.request.content.data?.bar;
    if (typeof id !== 'string') return;
    Notifications.clearLastNotificationResponse();
    open(id);
  };
  handle(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
