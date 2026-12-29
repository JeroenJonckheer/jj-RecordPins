# Installation & Deployment

## Recommended: import the managed solution

You do **not** need Node, the PCF SDK or any build tooling for this route.

1. Go to the [latest release](https://github.com/JeroenJonckheer/jj-RecordPins/releases/latest) and download **`JJRecordPins_managed.zip`**.
2. In Power Apps → **Solutions** → **Import solution** → select the zip → Next → Import.
3. Wait for the import to finish, then publish all customizations.
4. Connect it to your table: see [Configuration](Configuration.md).

The control appears in Dataverse as **`jj_Images.RecordPins`**. The solution also brings the tables **Pin** (`jj_pin`) and **Pin image** (`jj_pinpicture`).

> An unmanaged version (`JJRecordPins_unmanaged.zip`) is published next to the managed one for sandbox / customization scenarios.

## Build the solution zips from source

Prerequisites: [Node.js](https://nodejs.org/) 20 or newer, the [.NET SDK](https://dotnet.microsoft.com) and the [Power Platform CLI (`pac`)](https://learn.microsoft.com/power-platform/developer/cli/introduction).

```bash
git clone https://github.com/JeroenJonckheer/jj-RecordPins.git
cd jj-RecordPins
npm install
dotnet build Solution/Solution.cdsproj -c Release
# -> Solution/bin/Release/Solution.zip (unmanaged) and Solution_managed.zip
pac auth create --environment https://<your-org>.crm.dynamics.com
pac solution import --path Solution/bin/Release/Solution_managed.zip --publish-changes
```

`pac pcf push` only sends the control, not the two tables. Use it to update the control in an environment where the solution is already there.

> Empty the `out` folder before a release build. MSBuild reuses what `npm run build` left there, and that is a larger development bundle.

## Updating

Import the new zip; the control is updated in place. Raise the version in `RecordPins/ControlManifest.Input.xml` and `Solution/src/Other/Solution.xml` for every build you import, otherwise browsers keep the old bundle. An open form may need one or two reloads before it shows a change.

## Removing

1. Remove the control from every form and publish.
2. Remove the lookup columns you added to **Pin** and **Pin image**.
3. Delete the managed solution. **This deletes both tables, with all pins and images.**
