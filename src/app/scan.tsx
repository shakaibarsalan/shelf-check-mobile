import { type BarcodeType, CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useRef } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { readBarcode } from "../matching/codes";
import { Button } from "../ui/parts";
import { font } from "../ui/theme";

/** The kinds that are printed on things in a shop. */
const KINDS: BarcodeType[] = ["ean13", "upc_a", "upc_e"];

const typeInstead = () => router.dismissTo("/add");

export default function Scan() {
  const [permission, ask] = useCameraPermissions();
  const { top, bottom } = useSafeAreaInsets();
  // The camera reports the same code many times a second until this screen is gone.
  const taken = useRef(false);

  const read = (raw: string) => {
    const barcode = readBarcode(raw);
    if (!barcode || taken.current) return;
    taken.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.dismissTo({ pathname: "/add", params: { barcode } });
  };

  if (!permission) return <View style={styles.page} />;
  const mayAsk = !permission.granted && permission.canAskAgain;
  return (
    <View style={styles.page}>
      {permission.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: KINDS }}
          onBarcodeScanned={({ data }) => read(data)}
        />
      ) : null}
      <View style={[styles.over, { paddingTop: top + 28, paddingBottom: bottom + 20 }]}>
        <Text style={styles.title}>
          {permission.granted
            ? "Hold the barcode inside the frame"
            : mayAsk
              ? "The camera reads the barcode, and nothing else"
              : "The camera is switched off for this app"}
        </Text>
        {permission.granted ? (
          <View style={styles.frame} />
        ) : (
          <Text style={styles.text}>
            {mayAsk
              ? "No picture is taken or sent anywhere. Only the number is kept."
              : "Switch it on in the settings, or type the number that is printed under the bars."}
          </Text>
        )}
        <View style={{ gap: 10 }}>
          {!permission.granted && (
            <Button
              label={mayAsk ? "Use the camera" : "Open the settings"}
              onPress={() => (mayAsk ? ask() : Linking.openSettings())}
            />
          )}
          <Button label="Type the number instead" kind="quiet" onPress={typeInstead} />
          <Button label="Close" kind="quiet" onPress={() => router.back()} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#0c1319" },
  over: { flex: 1, paddingHorizontal: 20, justifyContent: "space-between" },
  title: { fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: "#fff" },
  text: { fontSize: 17, lineHeight: 25, color: "#cfd8e0" },
  frame: { height: 170, borderRadius: 22, borderWidth: 3, borderColor: "#fff" },
});
