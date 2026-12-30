import { NativeTabs } from "expo-router/native-tabs";
import { statusOf } from "../../data/home";
import { useStore } from "../../store";
import { color } from "../../ui/theme";

export default function Tabs() {
  const recalled = useStore(({ home }) => home.items.filter((item) => statusOf(item.matches) === "recalled").length);
  return (
    <NativeTabs tintColor={color.blue} indicatorColor="#dce5fd">
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
        <NativeTabs.Trigger.Label>At home</NativeTabs.Trigger.Label>
        {recalled > 0 && <NativeTabs.Trigger.Badge>{String(recalled)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="notices">
        <NativeTabs.Trigger.Icon sf={{ default: "doc.text", selected: "doc.text.fill" }} md="article" />
        <NativeTabs.Trigger.Label>Notices</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
