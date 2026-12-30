import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import about from "../../assets/data/about.json";
import { readBarcode } from "../matching/codes";
import { add, type Hint, look, useSend } from "../store";
import { NoticeTag } from "../ui/NoticeTag";
import { Icon, Small } from "../ui/parts";
import { color, font } from "../ui/theme";

const EMPTY = { title: "", brand: "", model: "", barcode: "" };

export default function Add() {
  const { barcode } = useLocalSearchParams<{ barcode?: string }>();
  const [typed, setTyped] = useState({ ...EMPTY, barcode: barcode ?? "" });
  const [hints, setHints] = useState<Hint[] | null>(null);
  const [saving, setSaving] = useState(false);
  const send = useSend();
  const set = (name: keyof typeof EMPTY) => (text: string) => setTyped((old) => ({ ...old, [name]: text }));

  // The scanner comes back to this screen with a number, and what was typed before it must still be here.
  useEffect(() => {
    if (barcode) setTyped((old) => ({ ...old, barcode }));
  }, [barcode]);

  const code = readBarcode(typed.barcode);
  const wrongCode = typed.barcode.trim() !== "" && !code;

  useEffect(() => {
    let old = false;
    const wait = setTimeout(async () => {
      if (!typed.title.trim() && !typed.brand.trim() && !typed.model.trim() && !code) return setHints(null);
      const found = await send(look({ ...typed, barcode: code ?? null })).unwrap();
      if (!old) setHints(found);
    }, 250);
    return () => {
      old = true;
      clearTimeout(wait);
    };
  }, [typed, code, send]);

  const save = async () => {
    setSaving(true);
    try {
      await send(add({ ...typed, barcode: code ?? null })).unwrap();
      router.dismissAll();
    } catch {
      setSaving(false);
      Alert.alert("Not saved", "The phone could not write it down. Is it out of space?");
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={60}>
      <Stack.Screen
        options={{
          headerLeft: () => <Corner label="Cancel" onPress={() => router.back()} />,
          headerRight: () => (
            <Corner label="Save" strong disabled={!typed.title.trim() || wrongCode || saving} onPress={save} />
          ),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.page}
      >
        <View style={styles.form}>
          <Field
            label="What is it?"
            value={typed.title}
            onChangeText={set("title")}
            placeholder="A car seat, a kettle"
            autoFocus={!barcode}
          />
          <Field
            label="Brand"
            value={typed.brand}
            onChangeText={set("brand")}
            placeholder="The name on the front"
            autoCorrect={false}
          />
          <Field
            label="Model number"
            value={typed.model}
            onChangeText={set("model")}
            placeholder="On a label underneath"
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Field
            label="Barcode"
            value={typed.barcode}
            onChangeText={set("barcode")}
            placeholder="The digits under the bars"
            keyboardType="number-pad"
            last
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan the barcode"
              onPress={() => router.push("/scan")}
              hitSlop={8}
              style={({ pressed }) => [styles.scan, pressed && { opacity: 0.6 }]}
            >
              <Icon name={{ ios: "barcode.viewfinder", android: "barcode_scanner" }} tint={color.blue} size={26} />
            </Pressable>
          </Field>
        </View>
        {wrongCode && <Small style={{ color: color.stop }}>These digits are not a complete barcode.</Small>}
        <View accessibilityLiveRegion="polite" style={{ gap: 12 }}>
          {hints?.map((hint) => (
            <NoticeTag
              key={hint.notice.id}
              notice={hint.notice}
              level={hint.level}
              status={hint.level === "name" ? "look" : "recalled"}
            />
          ))}
          {hints?.length === 0 && <Small>{nothingFits(!!code, typed)}</Small>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function nothingFits(code: boolean, typed: typeof EMPTY): string {
  const all = about.count.toLocaleString("en-US");
  if (code && !(typed.brand.trim() && typed.model.trim()))
    return `No notice lists this barcode, but only ${about.withBarcode} of ${all} list one at all. The brand and the model number say more.`;
  if (!typed.model.trim())
    return "No notice fits so far. The model number makes the answer surer. It is mostly on a label at the back or underneath.";
  return "No notice fits.";
}

function Field({ label, last, children, ...input }: TextInputProps & { label: string; last?: boolean }) {
  return (
    <View style={[styles.field, last && { borderBottomWidth: 0 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        <TextInput accessibilityLabel={label} placeholderTextColor="#75838f" style={styles.input} {...input} />
      </View>
      {children}
    </View>
  );
}

function Corner({
  label,
  strong,
  ...rest
}: {
  label: string;
  strong?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!rest.disabled }}
      hitSlop={10}
      style={styles.corner}
      {...rest}
    >
      <Text style={[styles.cornerText, strong && { fontFamily: font.bold }, rest.disabled && { color: "#8996a3" }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 60 },
  form: { backgroundColor: color.card, borderRadius: 18, paddingHorizontal: 16 },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    paddingTop: 11,
    paddingBottom: 9,
  },
  corner: { paddingHorizontal: 8 },
  cornerText: { fontFamily: font.medium, fontSize: 16, color: color.blue },
  scan: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: color.page,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontFamily: font.medium, fontSize: 13, color: color.soft },
  input: { fontSize: 18, color: color.ink, paddingVertical: 4, paddingHorizontal: 0 },
});
