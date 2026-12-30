import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { check } from "./store";
import { store } from "./store/live";

const TASK = "check-for-notices";

/** Must be defined while the file loads: the phone may start the app only for this, without any screen. */
TaskManager.defineTask(TASK, async () => {
  const result = await store.dispatch(check());
  return check.fulfilled.match(result)
    ? BackgroundTask.BackgroundTaskResult.Success
    : BackgroundTask.BackgroundTaskResult.Failed;
});

/** Twice a day at the most. The phone decides when, and may wait for wifi or a charger. */
export async function checkInBackground(): Promise<void> {
  if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return;
  if (!(await TaskManager.isTaskRegisteredAsync(TASK)))
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 12 * 60 });
}
