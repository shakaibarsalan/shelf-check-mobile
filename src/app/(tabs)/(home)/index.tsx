import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Linking, RefreshControl, StyleSheet, Text, View } from "react-native";
import about from "../../../../assets/data/about.json";
import { checkInBackground } from "../../../background";
import { type Item, statusOf } from "../../../data/home";
import { check, inOrder, useSend, useStore } from "../../../store";
import { type Allowed, askToTell, mayTell } from "../../../tell";
import { Body, Button, Card, Go, Hole, Icon, Small, Title } from "../../../ui/parts";
import { color, font, look } from "../../../ui/theme";
import { dayOf, statusLine, summary, whenOf } from "../../../ui/words";

export default function AtHome() {
  const { ready, items } = useStore((s) => s.home);
  // Only for a pull. The check at the start says so in words at the bottom, without a wheel over the buttons.
  const [pulled, setPulled] = useState(false);
  const send = useSend();
  const sorted = useMemo(() => inOrder(items), [items]);
  if (!ready) return null;

  const pull = async () => {
    setPulled(true);
    await send(check());
    setPulled(false);
  };

  return (
    <FlashList
      data={sorted}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <Row item={item} />}
      ItemSeparatorComponent={Gap}
      contentInsetAdjustmentBehavior="automatic"
      // A new thing goes on top and must be seen. The default would keep the old rows still and hide it.
      maintainVisibleContentPosition={{ disabled: true }}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={pulled} onRefresh={pull} tintColor={color.blue} />}
      ListHeaderComponent={
        <View style={styles.head}>
          {items.length > 0 && <Body style={{ color: color.soft }}>{summary(items)}</Body>}
          <View style={styles.actions}>
            <Button
              label="Scan a barcode"
              icon={{ ios: "barcode.viewfinder", android: "barcode_scanner" }}
              onPress={() => router.push("/scan")}
              style={{ flex: 3 }}
            />
            <Button label="Type it in" kind="quiet" onPress={() => router.push("/add")} style={{ flex: 2 }} />
          </View>
          {items.length > 0 && <Reminder />}
        </View>
      }
      ListEmptyComponent={<Empty />}
      ListFooterComponent={<State />}
    />
  );
}

const Gap = () => <View style={{ height: 10 }} />;

function Row({ item }: { item: Item }) {
  const status = statusOf(item.matches);
  const detail = [item.brand, item.model].filter(Boolean).join(" ");
  return (
    <Go
      to={{ pathname: "/item/[id]", params: { id: item.id } }}
      says={[item.title, item.brand, item.model, statusLine(item)].filter(Boolean).join(", ")}
      style={styles.row}
    >
      <Hole status={status} />
      <View style={styles.rowText}>
        <Text style={styles.name} numberOfLines={2}>
          {item.title}
        </Text>
        {detail !== "" && <Small>{detail}</Small>}
        <Text style={[styles.status, { color: look[status].text }]}>{statusLine(item)}</Text>
      </View>
      <Icon name={{ ios: "chevron.right", android: "chevron_right" }} tint="#94a1ae" size={14} />
    </Go>
  );
}

function Empty() {
  return (
    <Card style={{ gap: 8 }}>
      <Title>Nothing on the list yet</Title>
      <Body>
        Add the things you would want to hear about: a car seat, a heater, a bicycle, a cot. The app compares them with{" "}
        {about.count.toLocaleString("en-US")} US recall notices. That works without internet too.
      </Body>
    </Card>
  );
}

/** Asks only once there is something to tell about, and says first what the question is for. */
function Reminder() {
  const [allowed, setAllowed] = useState<Allowed | null>(null);
  useEffect(() => {
    mayTell().then(setAllowed);
  }, []);
  useEffect(() => {
    if (allowed === "yes") checkInBackground();
  }, [allowed]);
  if (allowed === null || allowed === "yes") return null;
  return (
    <Card style={{ gap: 12 }}>
      <Body>
        {allowed === "no"
          ? "Messages are switched off for this app, so a new notice only shows up here."
          : "Get a message when a new notice fits something on this list."}
      </Body>
      <Button
        kind="quiet"
        label={allowed === "no" ? "Open the settings" : "Turn on messages"}
        onPress={async () => (allowed === "no" ? Linking.openSettings() : setAllowed(await askToTell()))}
      />
    </Card>
  );
}

function State() {
  const { checking, problem, checkedAt, newest } = useStore((s) => s.home);
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      {problem && !checking && <Small style={{ color: color.stop }}>{problem}. Pull down to try again.</Small>}
      <Small>
        {checking ? "Asking for new notices" : checkedAt ? `Checked ${whenOf(checkedAt)}` : "Not checked online yet"}
        {newest && `. Newest notice on this phone: ${dayOf(newest)}.`}
      </Small>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 40 },
  head: { gap: 14, marginBottom: 16 },
  actions: { flexDirection: "row", gap: 10 },
  row: {
    backgroundColor: color.card,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  rowText: { flex: 1, gap: 1 },
  name: { fontFamily: font.semi, fontSize: 17, lineHeight: 22, color: color.ink },
  status: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  state: { marginTop: 18, gap: 4, paddingHorizontal: 4 },
});
