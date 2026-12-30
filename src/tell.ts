import * as Notifications from "expo-notifications";
import type { Found } from "./data/home";

const CHANNEL = "recalls";

/** Shows the message also while the app is open. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type Allowed = "yes" | "no" | "not asked";

const toAllowed = (p: { granted: boolean; canAskAgain: boolean }): Allowed =>
  p.granted ? "yes" : p.canAskAgain ? "not asked" : "no";

export async function mayTell(): Promise<Allowed> {
  return toAllowed(await Notifications.getPermissionsAsync());
}

export async function askToTell(): Promise<Allowed> {
  // Android shows the question only when there is a channel already.
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "Recalls of things at home",
    importance: Notifications.AndroidImportance.HIGH,
  });
  return toAllowed(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } }));
}

export function messageFor(found: Found[]): { title: string; body: string; url: string } | null {
  const [first] = found;
  if (!first) return null;
  const items = new Set(found.map((f) => f.itemId));
  const sure = first.level !== "name";
  if (items.size === 1)
    return {
      title: sure ? `Recalled: ${first.item}` : `Is it yours? ${first.item}`,
      body: sure
        ? "A new notice names this one. Open it to see what to do."
        : "A new notice is about something like it. Have a look.",
      url: `/item/${first.itemId}`,
    };
  return {
    title: `New notices for ${items.size} things at home`,
    body: [...new Set(found.map((f) => f.item))].slice(0, 4).join(", "),
    url: "/",
  };
}

export async function tell(found: Found[]): Promise<void> {
  const message = messageFor(found);
  if (!message || (await mayTell()) !== "yes") return;
  const { title, body, url } = message;
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { url } },
    trigger: { channelId: CHANNEL },
  });
}
