import { act, fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import type { Files } from "../src/data/db";
import { addItem, allItems } from "../src/data/home";
import december from "./cpsc-december.json";
import { shippedFiles } from "./sqlite";

/** The real screens, store and SQL. Only the phone itself is replaced: its camera, its messages, its network. */
const phone = {
  files: null as Files | null,
  permission: { granted: true, canAskAgain: true },
  scan: null as null | ((result: { data: string }) => void),
  told: [] as { content: { title: string; data: { url: string } } }[],
  online: true,
};

jest.mock("../src/data/open", () => ({ openFiles: async () => phone.files }));
jest.mock("expo-camera", () => ({
  CameraView: (props: { onBarcodeScanned: typeof phone.scan }) => {
    phone.scan = props.onBarcodeScanned;
    return null;
  },
  useCameraPermissions: () => [phone.permission, jest.fn()],
}));
jest.mock("expo-haptics", () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: {} }));
jest.mock("expo-background-task", () => ({
  getStatusAsync: async () => 1,
  BackgroundTaskStatus: { Available: 2 },
  BackgroundTaskResult: { Success: 1, Failed: 2 },
}));
jest.mock("expo-task-manager", () => ({ defineTask: jest.fn(), isTaskRegisteredAsync: async () => true }));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  getLastNotificationResponse: () => null,
  addNotificationResponseReceivedListener: () => ({ remove: jest.fn() }),
  scheduleNotificationAsync: async (message: (typeof phone.told)[number]) => phone.told.push(message),
}));

const open = async (url: string) => {
  await renderRouter("./src/app", { initialUrl: url });
};

beforeEach(async () => {
  // The store opens its files once and keeps them, so each test clears the same home.
  phone.files ??= await shippedFiles();
  await phone.files.home.execAsync("DELETE FROM items; DELETE FROM settings;");
  phone.permission = { granted: true, canAskAgain: true };
  phone.scan = null;
  phone.told = [];
  phone.online = true;
  global.fetch = (async (url: string) => {
    if (!phone.online) throw new TypeError("Network request failed");
    return { ok: true, status: 200, json: async () => (url.includes("saferproducts") ? december : []) };
  }) as unknown as typeof fetch;
});

test("an empty home says what the app is for", async () => {
  await open("/");
  expect(await screen.findByText("Nothing on the list yet")).toBeOnTheScreen();
  expect(screen.getByText(/10,397 US recall notices/)).toBeOnTheScreen();
});

test("typing a thing in shows the notice before it is saved, and the list shows it after", async () => {
  await open("/");
  await fireEvent.press(await screen.findByRole("button", { name: "Type it in" }));
  await fireEvent.changeText(await screen.findByLabelText("What is it?"), "Saw blade");
  await fireEvent.changeText(screen.getByLabelText("Brand"), "DeWalt");
  await fireEvent.changeText(screen.getByLabelText("Model number"), "dwa-11060");
  expect(await screen.findByText("The notice lists this model")).toBeOnTheScreen();
  expect(await allItems(phone.files as Files)).toHaveLength(0);

  await fireEvent.press(screen.getByRole("button", { name: "Keep it on my list" }));
  expect(await screen.findByText("Recalled, the model is listed")).toBeOnTheScreen();
  expect(screen.getByText("1 thing, 1 recalled")).toBeOnTheScreen();
});

test("a scanned barcode lands in the form, next to what was typed before", async () => {
  await open("/");
  await fireEvent.press(await screen.findByRole("button", { name: "Type it in" }));
  await fireEvent.changeText(await screen.findByLabelText("What is it?"), "Ceiling fan");
  await fireEvent.press(screen.getByRole("button", { name: "Scan the barcode" }));
  await waitFor(() => expect(phone.scan).not.toBeNull());

  // One bad read, then the same good one several times, as a camera does.
  await act(async () => {
    for (const data of ["0840059614923", "0840059614922", "0840059614922", "0840059614922"]) phone.scan?.({ data });
  });
  await waitFor(() => expect(screen).toHavePathname("/add"));
  expect(screen.getByLabelText("Barcode").props.value).toBe("840059614922");
  expect(screen.getByLabelText("What is it?").props.value).toBe("Ceiling fan");
  expect(await screen.findByText("The notice lists this barcode")).toBeOnTheScreen();
});

test("without the camera the app says why it asks, and typing still works", async () => {
  phone.permission = { granted: false, canAskAgain: true };
  await open("/scan");
  expect(await screen.findByRole("button", { name: "Use the camera" })).toBeOnTheScreen();
  expect(phone.scan).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Type the number instead" }));
  await waitFor(() => expect(screen).toHavePathname("/add"));
});

test("a camera that was refused for good leads to the settings", async () => {
  phone.permission = { granted: false, canAskAgain: false };
  await open("/scan");
  expect(await screen.findByRole("button", { name: "Open the settings" })).toBeOnTheScreen();
});

test("an incomplete barcode cannot be saved", async () => {
  await open("/add");
  await fireEvent.changeText(await screen.findByLabelText("What is it?"), "Fan");
  await fireEvent.changeText(screen.getByLabelText("Barcode"), "8400596149");
  expect(screen.getByText("These digits are not a complete barcode.")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Keep it on my list" })).toBeDisabled();
});

test("the answer on a notice changes how the thing stands, and can be taken back", async () => {
  const id = await addItem(phone.files as Files, { title: "Blender", brand: "Nutribullet" });
  await open(`/item/${id}`);
  expect(await screen.findByText("1 notice to look at")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Something else" }));
  expect(await screen.findByText("No notice fits")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Yes, this one" }));
  expect(await screen.findByText("Recalled, you said it is this one")).toBeOnTheScreen();
});

test("a notice that came in overnight sends one message, and the message opens the thing", async () => {
  const files = phone.files as Files;
  // The phone as it was before the notice: the item is there, the notice is not.
  await files.notices.runAsync("UPDATE notices SET models = '[]', words = '[]', companies = '[]' WHERE id = ?", [
    "cpsc-27141",
  ]);
  const id = await addItem(files, { title: "Saw blade", brand: "DeWalt", model: "DWA11060" });
  await open("/");
  await waitFor(() => expect(phone.told).toHaveLength(1));
  expect(phone.told[0]?.content).toMatchObject({ title: "Recalled: Saw blade", data: { url: `/item/${id}` } });
  expect(await screen.findByText("Recalled, the model is listed")).toBeOnTheScreen();
});

test("without internet the list is there and says how old the notices are", async () => {
  phone.online = false;
  jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask", "nextTick", "performance"] });
  try {
    await addItem(phone.files as Files, { title: "Saw blade", brand: "DeWalt", model: "DWA11060" });
    await open("/");
    expect(await screen.findByText("Recalled, the model is listed")).toBeOnTheScreen();
    for (let i = 0; i < 6; i++) await act(async () => jest.advanceTimersByTimeAsync(2000));
    expect(await screen.findByText(/Could not reach the agencies/)).toBeOnTheScreen();
    expect(screen.getByText(/Newest notice on this phone: 17 Dec 2026/)).toBeOnTheScreen();
  } finally {
    jest.useRealTimers();
  }
});

test("the notices can be searched and opened", async () => {
  await open("/notice/cpsc-27122");
  expect(await screen.findByText(/Capital Brands Recalls About 31.5 Million/)).toBeOnTheScreen();
  expect(screen.getByText("What to do")).toBeOnTheScreen();
  expect(screen.getByText("What is wrong")).toBeOnTheScreen();
});
