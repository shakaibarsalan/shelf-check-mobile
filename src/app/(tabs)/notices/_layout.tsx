import { Stack } from "expo-router";
import { largeTitle } from "../../../ui/header";

export default function NoticesStack() {
  return (
    <Stack screenOptions={largeTitle}>
      <Stack.Screen name="index" options={{ title: "Notices" }} />
    </Stack>
  );
}
