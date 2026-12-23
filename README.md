# Hourglass Fitness

A workout log, workout plan and food diary I made for me and my friends. It's a hobby project, not a product, and it's free.

I used AI extensively to write the code. I say that so you know how it was made, and so you double-check anything here before relying on it.

App: https://siah2x.github.io/myworkout/

It used to be called MyWorkout. The address still says so, because phones keep each person's log under that address.

## Installing it

There's no App Store version. It's a web app that you add to your Home Screen.

On an iPhone or iPad:

1. Open the link above in Safari.
2. Tap Share, then Add to Home Screen. If you don't see Share, tap ··· first.
3. Leave "Open as Web App" on and tap Add.
4. Open Hourglass from the Home Screen and set it up there, not in Safari. The two keep separate logs.

On a Mac, use File > Add to Dock in Safari. On Android, use Install app in the Chrome menu.

After the first load it works without internet, apart from barcode lookups and online product search.

## What it does

The first question is whether you want a daily workout plan. You can change your mind later in Settings and keep your log.

With a plan, it:

- Makes a week of workouts from your goal, level, days, time, equipment and anything you need to avoid
- Guides you through animated exercises with voice, rep counting and rest timers
- Gets harder or easier depending on how each workout felt

With or without a plan, you can:

- Follow 21 guided workout types, such as Tabata, boxing rounds, kettlebell, resistance band, Pilates-style core, yoga flow and back stretches. Each says what you need and fits your level
- Look up 228 animated exercises, with form tips
- Log any workout: search almost 300 activities and exercises, or add your own
- Note sets, reps, weight, time, distance, effort and notes, as much or as little as you like
- Add a weighted vest, ankle weights, a backpack or other gear to each activity, in pounds or kilograms
- See roughly how many calories each activity burned
- Repeat, edit or delete past workouts
- Share any workout as a QR code or a link, and scan a friend's to add it to yours
- Build timed workouts, run them with the stopwatch and keep a high score list for each one
- Log food by photo, barcode, search or typing
- Follow a daily calorie target. You can change the deficit or type your own numbers
- Track your weight, and get short tips based on fixed rules

Calories burned are the activity's usual effort (MET) times your weight times the time it took. Weight you wear counts like body weight. Weight you hold or lift is only noted. You can type in your own number, for example from a watch. Burned calories are never added to your food target.

Timed workouts are the kind people do in CrossFit training: a list of movements done as fast as you can, or as many rounds as you can before the time runs out. Make your own or start from a well-known one like Fran, Cindy or Murph. The stopwatch goes by the time it started, so it's still right after your phone locks or the app reloads. You can correct the time before you post it. A posted score is also a normal workout in your log.

Food photos are recognized on your phone, and the app only suggests a dish name. You confirm the food and the portion, and the calories come from a table. It's often wrong on mixed plates. Don't use it to check for allergens.

To share a workout, open it and tap Share your workout. Your friend opens Hourglass, taps + and Scan a workout, and points the camera at your screen. They see what's in it before they add it. If they're not with you, send the link or a picture of the code instead. On an iPhone, the Camera app opens these codes in the browser, which can't add anything to the app on the Home Screen, so scan from inside the app or copy the link and paste it there. Timed workouts work the same way. Your scores aren't in the code.

All calorie numbers are estimates, and none of this is medical advice.

## Your data

There's no account and no server. Your log and photos stay on your device, so save a backup now and then in Settings. Deleting the app deletes the log.

I can't see anyone's log unless they send it to me. Settings > Send my log makes a file with the last 90 days of whatever you switch on: workouts, food, weight. High scores have their own switch, which adds your 10 best for each timed workout from any time. You choose how to send it. Your first name and goal are always in the file. Photos, age, height and sex never are.

To read logs people have sent you, open https://siah2x.github.io/myworkout/#friends or go to Settings > Friends' logs.

A workout's QR code or link contains only that workout. For a guided one, that's its name, exercises, reps, times and rests. For one you logged, it's the name, activities, sets, reps, times, distances, effort, gear and weights. You can switch the weights off. Your name, body weight, age, calories, dates and notes are never in it. If you type something personal as the workout's name or the name of your own activity, that is. The workout is in the link itself, after the `#`, which browsers don't send to the site. Anyone who has the code or link can read it.

Barcode numbers and product searches go to Open Food Facts when you use them.

## Working on it

`docs/` is the app: plain JavaScript, no build step and no dependencies. `tools/` has the scripts. Open `tools/poses.html` through the preview server to see every figure at several moments.

```
node tools/serve.mjs 8799      preview at http://localhost:8799/docs/
node tools/build-foods.mjs     rebuild the food table from tools/foods.txt
node tools/test-planner.mjs    check generated plans and the guided workout types
node tools/test-figures.mjs    check the drawn figures: joints, reach, sliding feet
node tools/test-log.mjs        check activities, gear and calories burned
node tools/test-food.mjs       check barcodes and food search
node tools/test-share.mjs      check workout codes, and making and reading QR codes
node tools/test-timed.mjs      check timed workouts, times and high scores
node tools/release.mjs         run before every push, or phones keep the old version
```

## Credits

- Food recognition: Google AIY food classifier V1, Apache 2.0, converted to a smaller format (`docs/model/LICENSE.txt`)
- Packaged products: [Open Food Facts](https://world.openfoodfacts.org), Open Database Licence
- Effort values: [2024 Compendium of Physical Activities](https://pacompendium.com). Activities it doesn't list use the nearest one
- Well-known timed workouts: checked against [crossfit.com](https://www.crossfit.com/essentials/crossfit-15-benchmarks). CrossFit is a trademark of CrossFit, LLC, which has nothing to do with this app
- Typeface: Barlow Condensed, SIL Open Font Licence (`docs/fonts/OFL.txt`)
