import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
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
import { Button, Small } from "../ui/parts";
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
    await send(add({ ...typed, barcode: code ?? null })).unwrap();
    router.dismissAll();
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={60}>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={10} style={styles.cancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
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
            placeholder="Car seat"
            autoFocus={!barcode}
          />
          <Field
            label="Brand"
            value={typed.brand}
            onChangeText={set("brand")}
            placeholder="Britax"
            autoCorrect={false}
          />
          <Field
            label="Model number"
            value={typed.model}
            onChangeText={set("model")}
            placeholder="E1A183F"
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
          />
        </View>
        {wrongCode && <Small style={{ color: color.stop }}>These digits are not a complete barcode.</Small>}
        <Button
          label="Scan the barcode"
          kind="quiet"
          icon={{ ios: "barcode.viewfinder", android: "barcode_scanner" }}
          onPress={() => router.push("/scan")}
        />
        <Button label="Keep it on my list" disabled={!typed.title.trim() || wrongCode || saving} onPress={save} />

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

function Field({ label, last, ...input }: TextInputProps & { label: string; last?: boolean }) {
  return (
    <View style={[styles.field, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#94a1ae" style={styles.input} {...input} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 60 },
  form: { backgroundColor: color.card, borderRadius: 18, paddingHorizontal: 16 },
  field: { borderBottomWidth: 1, borderBottomColor: color.line, paddingTop: 11, paddingBottom: 9 },
  cancel: { paddingHorizontal: 8 },
  cancelText: { fontFamily: font.medium, fontSize: 16, color: color.blue },
  label: { fontFamily: font.medium, fontSize: 13, color: color.soft },
  input: { fontSize: 18, color: color.ink, paddingVertical: 4 },
});
