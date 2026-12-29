# Development & Testing

## Scripts

```bash
npm install         # install deps
npm start           # PCF test harness with sample data; no Dataverse needed
npm run build       # bundle the control
npm run lint        # eslint
npm run format      # prettier
npm test            # jest unit + render tests
npm run demo        # record media/demo.gif and media/screenshot.png
```

Add `#300` to the address of the test harness to load 300 extra pins.

`npm run demo` needs Python with Pillow, and once `npx playwright install chromium`.

## Test suite

Tests live under `tests/`, outside `RecordPins/`, so they never end up in the bundle.

- **`coords.test.ts`**: zoom, pan, fit and the conversion between screen and position.
- **`exif.test.ts`**: reading and writing EXIF orientation, and the eight rotation matrices.
- **`MetadataResolver.test.ts`**: choosing lookups and image columns, and the messages when that is not clear.
- **`types.test.ts`**: titles, numbering and the closing status.
- **`RecordPinsApp.test.tsx`**: the behaviour that must not break: typed text is never lost silently, trying again after a failure, sending only changed fields, and moving pins with mouse and touch.

## Project layout

```
RecordPins/             control source (bundled)
tests/                  Jest tests (NOT bundled)
Solution/               Dataverse solution with the two tables
harness/ e2e-demo/      demo page and recording script
media/                  recording, screenshot and sample images
```

## Conventions

- **Dataverse only through `IDataService`**, so everything also runs on sample data.
- **Positions only through `coords.ts`**, without React or DOM.
- **Texts in both resx files**, never in a component.
- **Names in `config.ts`**: the publisher prefix appears nowhere else in the TypeScript.
- **Branding.** Author = *Jeroen Jonckheer*; prefix `jj`; see [Naming Convention](Naming-Convention.md).

## Build without VS Build Tools

`Directory.Build.props` sets `DependsOnNETStandard=false` to avoid `NETSDK1050` on machines without Visual Studio Build Tools.
