import { Archivo_500Medium } from "@expo-google-fonts/archivo/500Medium";
import { Archivo_600SemiBold } from "@expo-google-fonts/archivo/600SemiBold";
import { Archivo_700Bold } from "@expo-google-fonts/archivo/700Bold";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { type Href, router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState } from "react-native";
import { Provider } from "react-redux";
import { checkIfOld, load } from "../store";
import { store } from "../store/live";
import { headerColor } from "../ui/header";
import { color, font } from "../ui/theme";

SplashScreen.preventAutoHideAsync();

export const unstable_settings = { anchor: "(tabs)" };

export default function Root() {
  const [drawn, failed] = useFonts({ Archivo_500Medium, Archivo_600SemiBold, Archivo_700Bold });
  const ready = drawn || !!failed;

  useEffect(() => {
    // The list from the phone first. The network may take its time after that.
    store.dispatch(load()).then(() => store.dispatch(checkIfOld()));
    const back = AppState.addEventListener("change", (state) => {
      if (state === "active") store.dispatch(load()).then(() => store.dispatch(checkIfOld()));
    });
    return () => back.remove();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== "string") return;
      Notifications.clearLastNotificationResponse();
      router.push(url as Href);
    };
    // The tap that started the app, then the ones while it runs.
    open(Notifications.getLastNotificationResponse());
    const taps = Notifications.addNotificationResponseReceivedListener(open);
    return () => taps.remove();
  }, [ready]);

  if (!ready) return null;
  return (
    <Provider store={store}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          ...headerColor,
          headerTintColor: color.blue,
          headerTitleStyle: { fontFamily: font.semi, color: color.ink },
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: color.page },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add" options={{ presentation: "modal", title: "Add a thing" }} />
        <Stack.Screen name="scan" options={{ presentation: "fullScreenModal", headerShown: false }} />
        <Stack.Screen name="item/[id]" options={{ title: "" }} />
        <Stack.Screen name="notice/[id]" options={{ title: "Recall notice" }} />
      </Stack>
    </Provider>
  );
}
