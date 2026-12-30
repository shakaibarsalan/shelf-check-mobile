import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { type NoticeDetail, notice } from "../../data/notices";
import { files } from "../../store/live";
import { Body, Button, Small, Title } from "../../ui/parts";
import { color, font } from "../../ui/theme";
import { dayOf, headline } from "../../ui/words";

const AGENCY = {
  CPSC: "US Consumer Product Safety Commission",
  NHTSA: "US National Highway Traffic Safety Administration",
};

export default function NoticePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [found, setFound] = useState<NoticeDetail | null | undefined>();
  useEffect(() => {
    files()
      .then(({ notices }) => notice(notices, id))
      .then(setFound);
  }, [id]);

  if (found === undefined) return null;
  if (!found) return <Body style={{ padding: 20 }}>This notice is not on this phone.</Body>;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      {found.photo && (
        <View style={styles.photoBox}>
          <Image
            source={found.photo}
            style={styles.photo}
            contentFit="contain"
            accessibilityLabel="The recalled product"
          />
        </View>
      )}
      <View style={{ gap: 6 }}>
        <Title>{headline(found.title)}</Title>
        <Small>
          {dayOf(found.date)}, {AGENCY[found.agency]}, number {found.number}
        </Small>
      </View>
      <Part title="What is wrong" text={found.hazard} strong />
      <Part title="What to do" text={found.remedy} />
      <Part title="What it covers" text={found.about} />
      <Part title="Where it was sold" text={found.soldAt} />
      <Part title="How many" text={found.units} />
      <Button label="Open the official notice" kind="quiet" onPress={() => Linking.openURL(found.url)} />
    </ScrollView>
  );
}

function Part({ title, text, strong }: { title: string; text: string; strong?: boolean }) {
  if (!text) return null;
  return (
    <View style={[styles.part, strong && styles.strong]}>
      <Text style={[styles.partTitle, strong && { color: color.stop }]}>{title}</Text>
      <Body selectable>{text}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 16, paddingBottom: 50 },
  photoBox: { backgroundColor: color.card, borderRadius: 18, overflow: "hidden" },
  photo: { width: "100%", height: 230 },
  part: { gap: 4 },
  strong: { backgroundColor: color.stopWash, borderRadius: 18, padding: 14 },
  partTitle: { fontFamily: font.semi, fontSize: 16, color: color.ink },
});
