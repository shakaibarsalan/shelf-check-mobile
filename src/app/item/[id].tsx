import { router, Stack, useLocalSearchParams } from "expo-router";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { type ItemMatch, statusOf } from "../../data/home";
import { remove, say, useSend, useStore } from "../../store";
import { NoticeTag } from "../../ui/NoticeTag";
import { Body, Button, Card, Hole, Small, Title } from "../../ui/parts";
import { color, look } from "../../ui/theme";
import { statusLine } from "../../ui/words";

export default function ItemPage() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { ready, items } = useStore((s) => s.home);
  const send = useSend();
  const item = items.find((i) => i.id === id);
  if (!item) return ready ? <Body style={{ padding: 20 }}>This is not on the list any more.</Body> : null;

  const status = statusOf(item.matches);
  const facts = [
    ["Brand", item.brand],
    ["Model", item.model],
    ["Barcode", item.barcode],
  ].filter(([, value]) => value);

  const confirm = () =>
    Alert.alert(`Remove ${item.title}?`, "The app then no longer looks for notices about it.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await send(remove(item.id));
          router.back();
        },
      },
    ]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: "" }} />
      <Card style={{ gap: 12 }}>
        <View style={styles.head}>
          <Hole status={status} size={44} />
          <View style={{ flex: 1 }}>
            <Title>{item.title}</Title>
            <Body style={{ color: look[status].text }}>{statusLine(item)}</Body>
          </View>
        </View>
        {facts.length > 0 && (
          <View style={styles.facts}>
            {facts.map(([name, value]) => (
              <View key={name} style={styles.fact}>
                <Small>{name}</Small>
                <Body selectable>{value}</Body>
              </View>
            ))}
          </View>
        )}
      </Card>

      {item.matches.map((match) => (
        <Match
          key={match.notice.id}
          match={match}
          onSay={(said) => send(say({ itemId: item.id, noticeId: match.notice.id, said }))}
        />
      ))}

      {status !== "recalled" && (
        <Small style={{ paddingHorizontal: 4 }}>
          No fitting notice is not a promise. In a test with 60 recalled products the app found 53 when the model number
          was known, and 47 with only the brand and a name.
        </Small>
      )}
      <Button label="Remove from my list" kind="danger" onPress={confirm} />
    </ScrollView>
  );
}

function Match({ match, onSay }: { match: ItemMatch; onSay: (said: ItemMatch["answer"]) => void }) {
  return (
    <NoticeTag notice={match.notice} level={match.level} status={statusOf([match])}>
      {match.answer ? (
        <View style={styles.said}>
          <Body style={{ flex: 1 }}>
            {match.answer === "mine" ? "You said it is this one." : "You said it is something else."}
          </Body>
          <Button label="Undo" kind="quiet" onPress={() => onSay(null)} style={styles.undo} />
        </View>
      ) : (
        <>
          <Body>Is it the same thing? The notice says which dates and sizes it covers.</Body>
          <View style={styles.answers}>
            <Button label="Yes, this one" onPress={() => onSay("mine")} style={{ flex: 1 }} />
            <Button label="Something else" kind="quiet" onPress={() => onSay("other")} style={{ flex: 1 }} />
          </View>
        </>
      )}
    </NoticeTag>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 50 },
  head: { flexDirection: "row", gap: 14, alignItems: "center" },
  facts: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: 10, gap: 6 },
  fact: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 16 },
  answers: { flexDirection: "row", gap: 10 },
  said: { flexDirection: "row", alignItems: "center", gap: 10 },
  undo: { minHeight: 40, paddingVertical: 8 },
});
