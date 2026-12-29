# Contributing to JJ Record Pins

Thanks for taking the time to contribute! Bug reports, ideas and pull requests are all welcome.

## Reporting bugs / requesting features

Please open an [issue](../../issues/new/choose) using one of the templates. For bugs, include the device and browser, the settings of the control, the size of the image and steps to reproduce.

## Development setup

Prerequisites: [Node.js](https://nodejs.org) 20+, the [.NET SDK](https://dotnet.microsoft.com), and the [Power Platform CLI](https://aka.ms/PowerPlatformCLI) (`pac`).

```bash
npm install
npm start          # test page with sample data, no Dataverse needed
npm run build      # compile & bundle the control
npm run lint       # ESLint
npm test           # Jest unit + render tests
```

To produce the importable solutions:

```bash
dotnet build Solution/Solution.cdsproj -c Release
# -> Solution/bin/Release/Solution.zip and Solution_managed.zip
```

## Pull requests

1. Fork the repo and create a topic branch (`feature/...` or `fix/...`).
2. Keep changes focused; match the existing TypeScript style (`npm run format`) and folder layout.
3. Calculations with positions belong in `RecordPins/geometry/coords.ts` (no React/DOM), and all access to Dataverse goes through `RecordPins/services/IDataService.ts`.
4. Put every text in both resx files.
5. Make sure `npm run build`, `npm run lint` and `npm test` all pass.
6. Describe the change and the use case in the PR (see the PR template).

## Code layout

```
RecordPins/
  ControlManifest.Input.xml   control, dataset and settings
  index.ts                    PCF entry point (Images.RecordPins)
  config.ts                   table and column names, limits
  components/                 React UI (Fluent UI v9)
  geometry/                   pure logic: screen <-> position on the image
  services/                   Dataverse access, metadata, image loading, sample data
  css/ · strings/             styling & texts (English, Dutch)
tests/                        Jest unit + render tests
Solution/                     Dataverse solution with the two tables (builds the importable zips)
harness/ · e2e-demo/          page and script for the README recording
```

## License

By contributing, you agree that your contributions are licensed under the project's [MIT License](LICENSE).
