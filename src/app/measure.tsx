import { Redirect, Stack } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";
import { at, report } from "../../evals/score";
import { page } from "../data/notices";
import { files } from "../store/live";
import { Body, Button } from "../ui/parts";

/**
 * Runs the accuracy check and a few timings on the phone's own engine and database.
 * Not part of the app that people use: build with EXPO_PUBLIC_MEASURE=1 and open shelfcheck:///measure.
 */
export default function Measure() {
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  if (process.env.EXPO_PUBLIC_MEASURE !== "1") return <Redirect href="/" />;

  const run = async () => {
    setBusy(true);
    const { notices } = await files();
    const out = await report(notices);
    const time = async (name: string, times: number, task: () => Promise<unknown>) => {
      const took: number[] = [];
      for (let i = 0; i < times; i++) {
        const start = performance.now();
        await task();
        took.push(performance.now() - start);
      }
      took.sort((a, b) => a - b);
      out.push(`${name}: ${at(took, 0.5)} ms in the middle, ${at(took, 0.95)} ms at 95%, ${times} runs`);
    };
    await time("First page of all notices", 50, () => page(notices, "", null));
    await time("A page near the end", 50, () => page(notices, "", { date: "1975-01-01", n: 99_999 }));
    for (const typed of ["fan", "dewalt saw bla", "e1a183f"])
      await time(`Search "${typed}"`, 50, () => page(notices, typed, null));
    setLines(out);
    for (const line of out) console.log(line);
    setBusy(false);
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Stack.Screen options={{ title: "Measurements" }} />
      <Button label="Measure" disabled={busy} onPress={run} />
      {lines.map((line) => (
        <Body key={line}>{line}</Body>
      ))}
    </ScrollView>
  );
}
