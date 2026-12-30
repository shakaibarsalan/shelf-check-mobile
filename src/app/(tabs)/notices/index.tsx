import { FlashList } from "@shopify/flash-list";
import { Image } from "expo-image";
import { Stack } from "expo-router";
import { memo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { NoticeRow } from "../../../data/notices";
import { useStore } from "../../../store";
import { files } from "../../../store/live";
import { Body, Go, Small } from "../../../ui/parts";
import { color, font } from "../../../ui/theme";
import { useNotices } from "../../../ui/useNotices";
import { dayOf, headline } from "../../../ui/words";

export default function Notices() {
  const [typed, setTyped] = useState("");
  const checkedAt = useStore((s) => s.home.checkedAt);
  const { rows, done, more } = useNotices(files, typed, checkedAt);
  return (
    <>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: "Brand, product or model number",
            hideWhenScrolling: false,
            autoCapitalize: "none",
            onChangeText: (event) => setTyped(event.nativeEvent.text),
            onCancelButtonPress: () => setTyped(""),
          },
        }}
      />
      <FlashList
        testID="notices"
        data={rows}
        keyExtractor={(row) => row.id}
        renderItem={({ item }) => <Row row={item} />}
        ItemSeparatorComponent={Line}
        contentInsetAdjustmentBehavior="automatic"
        maintainVisibleContentPosition={{ disabled: true }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 40 }}
        onEndReached={more}
        onEndReachedThreshold={1.5}
        ListEmptyComponent={
          done ? <Body style={styles.none}>No notice has all of these words. Try only the brand.</Body> : null
        }
      />
    </>
  );
}

const Line = () => <View style={styles.line} />;

const Row = memo(function Row({ row }: { row: NoticeRow }) {
  return (
    <Go to={{ pathname: "/notice/[id]", params: { id: row.id } }} style={styles.row}>
      <Image
        source={row.photo}
        recyclingKey={row.id}
        style={styles.photo}
        contentFit="cover"
        transition={120}
        accessible={false}
      />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.title} numberOfLines={3}>
          {headline(row.title)}
        </Text>
        <Small>
          {dayOf(row.date)}, {row.agency}
        </Small>
      </View>
    </Go>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 14, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center" },
  photo: { width: 64, height: 64, borderRadius: 12, backgroundColor: "#dfe6ec" },
  title: { fontFamily: font.semi, fontSize: 16, lineHeight: 21, color: color.ink },
  line: { height: 1, backgroundColor: color.line, marginLeft: 94 },
  none: { padding: 20, color: color.soft },
});
