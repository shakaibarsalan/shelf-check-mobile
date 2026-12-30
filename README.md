# Shelf Check for the phone

US agencies recalled 582 products up to 17 December this year: car seats, blenders, saw blades. Most people never hear that something in their own kitchen was one of them. With this app you scan the barcode of a thing at home, or type in its brand and model number. It tells you at once whether a recall notice fits, keeps the thing on a list, and sends a message when a later notice names it.

![Four screens from the iPhone simulator: the list at home with a message about a saw blade, a barcode that is in a notice, the notice about the saw blade, and the list of all notices](docs/screens.png)

It is the home version of [shelf-check](https://github.com/shakaibarsalan/shelf-check), which does the same for the stock of a second-hand shop. The comparison is the same code. Everything around it is new.

## What it does

- All 10,397 notices are on the phone, so adding a thing, searching and reading a notice work without internet. Only the photos come from the network.
- A listed barcode or model number counts as recalled. A notice about something similar from the same brand is shown with a question, and you say "Yes, this one" or "Something else".
- Twice a day at most, the app asks the two agencies (CPSC, and NHTSA for child car seats) what is new and compares it with your list. You can also pull the list down.
- Your list stays on the phone. There is no account and no server of mine.

## Run it

You need Node 24 or newer, and Xcode for iOS or Android Studio for Android.

```sh
npm ci
npm run notices        # builds the notices file from the copy in the shelf-check repository
npm run ios            # or: npm run android
```

On an Android phone you can install the file from the [latest release](https://github.com/shakaibarsalan/shelf-check-mobile/releases/latest) instead. It is signed with a debug key, so Android will warn you.

To watch a message come in, start the app once as above, add anything and turn on messages. Then build it again as it would have been in November:

```sh
npm run notices -- --until 2026-12-01
npm run ios
```

Add "Saw blade", brand "DeWalt", model "DWA11060", and pull the list down. The app fetches the December notices from the agencies, and one of them names that blade.

## What I measured

The 100 listings come from shelf-check: 60 recalled products and 40 harmless ones, written the way a price sticker would. I ran them through the phone's own engine and database, in a release build on the iPhone 17e simulator.

| | With the model number, if there is one | Brand and name only |
| --- | --- | --- |
| Recalled things found | 53 of 60 | 47 of 60 |
| Harmless things called recalled | 0 of 40 | 0 of 40 |
| Harmless things with a "look at this" | 8 of 40 | 8 of 40 |

That is the same result as on the server with MongoDB. Two causes of misses were fixed after a first run with these listings (48 and 44 of 60), so expect a little less for things nobody has tried. "No notice fits" is not a promise, and the app says so.

Comparing one thing with all 10,397 notices took 0.3 ms in the middle and 1.2 ms at 95%. A search took 0.2 to 0.4 ms, and a page near the end of the list as long as the first one, 0.3 ms. These times are from a simulator on an M1 Pro. A phone will be slower.

You can repeat it: build with `EXPO_PUBLIC_MEASURE=1` and open `shelfcheck:///measure`.

## How it is built

React Native 0.88 with Expo 58 and TypeScript. Expo Router for the screens, Redux Toolkit for the state, SQLite for the data, FlashList for the long list.

**Two database files.** The notices ship with the app as a finished SQLite file, and an app update replaces it. What you typed lives in a second file that no update touches. After an update everything at home is compared once with the new notices. ([schema.ts](src/data/schema.ts), [open.ts](src/data/open.ts))

**One query instead of 10,397 comparisons.** A full-text index picks the notices that could fit, and `compare()` decides about those. When new notices arrive it runs the other way round, against everything at home. ([lookup.ts](src/matching/lookup.ts), [home.ts](src/data/home.ts))

**A phone can stop an app at any moment.** If that happens after new notices were saved and before they were compared, a recall would be lost without anyone noticing. So a trigger writes each new notice on a waiting list in the same step, and it leaves that list only after the comparison. ([refresh.ts](src/data/refresh.ts))

**Pages by position, not by number.** The list of notices asks for "the next 40 after this row". The last page is as quick as the first, and a notice that arrives while you scroll does not shift the rows. ([notices.ts](src/data/notices.ts))

**The files are the truth.** The store holds a copy for the screens and reads it again after every change. The first screen therefore needs no network. ([store](src/store/index.ts))

**Half an answer is not a full check.** If one agency does not answer, the notices of the other one still count, but the app does not write down that it checked today. It tries again at the next start.

## Tests

```sh
npm test
npm run eval
```

67 tests. They run the app's SQL on a real SQLite, with notices that were saved from the two agencies. The screen tests go through the real router and store, and replace only what belongs to the phone itself: the camera, the messages, the vibration, the background task and the network.

I also broke 14 important lines on purpose, one at a time. The first round missed six. Five of those have a test now. The sixth changes nothing, because the index already gives that order.

On every push, GitHub also builds the Android release, installs it on an emulator, finds a recalled barcode there, and opens a notice with the network switched off ([android.sh](.github/scripts/android.sh)).

## What is not done

- It is not in the App Store or on Google Play.
- I have used it in the iPhone simulator and on an Android emulator, not on a real phone. A simulator has no camera, so the scanner is only tested with a stand-in for it.
- The background check has the same gap: iOS does not run such tasks in the simulator. The check itself is the one behind "pull down", which I did run against both agencies.
- It knows US recalls only, and no food, medicine or cars.
- Production dates and serial numbers are not compared. A notice may cover only some of the units with your model number, so the last question goes to you.

The notices are the agencies' own text, from the [CPSC recall API](https://www.cpsc.gov/Recalls/CPSC-Recalls-Application-Program-Interface-API-Information) and [NHTSA's recall data](https://data.transportation.gov/resource/6axg-epim). This project is not connected with either agency. The code is under the MIT license.

Made by [Shakaib Arsalan](https://shakaib.dev).
