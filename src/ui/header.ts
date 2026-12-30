import type { NativeStackNavigationOptions } from "expo-router";
import { color, font } from "./theme";

/** The large title that shrinks into the bar on iOS. Android shows a plain bar. */
export const largeTitle: NativeStackNavigationOptions = {
  headerLargeTitle: true,
  headerShadowVisible: false,
  headerStyle: { backgroundColor: color.page },
  headerLargeStyle: { backgroundColor: color.page },
  headerTintColor: color.blue,
  headerTitleStyle: { fontFamily: font.semi, color: color.ink },
  headerLargeTitleStyle: { fontFamily: font.bold, color: color.ink },
  contentStyle: { backgroundColor: color.page },
};
