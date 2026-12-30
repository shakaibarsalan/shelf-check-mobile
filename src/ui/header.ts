import type { NativeStackNavigationOptions } from "expo-router";
import { Platform } from "react-native";
import { color, font } from "./theme";

/** On iOS a background of its own makes the large title disappear after a sheet closes. */
export const headerColor: NativeStackNavigationOptions =
  Platform.OS === "android" ? { headerStyle: { backgroundColor: color.page }, headerShadowVisible: false } : {};

/** The large title that shrinks into the bar on iOS. Android shows a plain bar. */
export const largeTitle: NativeStackNavigationOptions = {
  headerLargeTitle: true,
  ...headerColor,
  headerShadowVisible: false,
  headerTintColor: color.blue,
  headerTitleStyle: { fontFamily: font.semi, color: color.ink },
  headerLargeTitleStyle: { fontFamily: font.bold, color: color.ink },
  contentStyle: { backgroundColor: color.page },
};
