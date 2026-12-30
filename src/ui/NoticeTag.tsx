import { Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Status } from "../data/home";
import type { NoticeRow } from "../data/notices";
import type { Level } from "../matching/compare";
import { Hole, Small } from "./parts";
import { color, font, look } from "./theme";
import { dayOf, headline, levelWords } from "./words";

interface Props {
  notice: NoticeRow;
  level: Level;
  status: Status;
  children?: ReactNode;
}

/** One notice, tied to a thing at home like a price tag. */
export function NoticeTag({ notice, level, status, children }: Props) {
  const tone = look[status];
  return (
    <View style={styles.tag}>
      <View style={[styles.top, { backgroundColor: tone.wash }]}>
        <Hole status={status} size={26} />
        <Text style={[styles.level, { color: tone.text }]}>{levelWords[level]}</Text>
      </View>
      <Link href={{ pathname: "/notice/[id]", params: { id: notice.id } }} asChild>
        <Pressable accessibilityRole="link" style={({ pressed }) => [styles.body, pressed && { opacity: 0.6 }]}>
          <Text style={styles.title}>{headline(notice.title)}</Text>
          <Small>
            {dayOf(notice.date)}, {notice.agency}
          </Small>
          <Text style={styles.read}>Read the notice</Text>
        </Pressable>
      </Link>
      {children && <View style={styles.foot}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { backgroundColor: color.card, borderRadius: 18, overflow: "hidden" },
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 11 },
  level: { fontFamily: font.semi, fontSize: 15, flexShrink: 1 },
  body: { padding: 16, gap: 5 },
  title: { fontFamily: font.semi, fontSize: 17, lineHeight: 22, color: color.ink },
  read: { fontFamily: font.semi, fontSize: 15, color: color.blue, marginTop: 4 },
  foot: { borderTopWidth: 1, borderTopColor: color.line, padding: 14, gap: 10 },
});
