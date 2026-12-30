import { Stack } from "expo-router";
import { largeTitle } from "../../../ui/header";

export default function HomeStack() {
  return (
    <Stack screenOptions={largeTitle}>
      <Stack.Screen name="index" options={{ title: "At home" }} />
    </Stack>
  );
}
