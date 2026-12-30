// The phone may start the app only for the background check, without any screen. The router would not load a
// single file then, so the task has to be known before it.
import "./src/background";
import "expo-router/entry";
