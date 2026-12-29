<div align="center">

# JJ Record Pins

### Pin records to any image - every spot you mark on a photo or floor plan becomes its own Dataverse row.

[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f.svg)](LICENSE)
[![Power Platform](https://img.shields.io/badge/Power%20Platform-PCF%20control-742774.svg)](https://learn.microsoft.com/power-apps/developer/component-framework/overview)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Made by Jeroen Jonckheer](https://img.shields.io/badge/made%20by-Jeroen%20Jonckheer-14b8a6.svg)](https://www.platformpower.nl)

![JJ Record Pins in action](media/demo.gif)

*Tap the crack, type what you see, save. The pin stays exactly on its spot, at any zoom and on any screen.*

A **dataset PCF control** for model-driven apps in Microsoft Dynamics 365 / Dataverse. Put it on a subgrid and the form gets a photo you can work on: add pins, zoom, drag them, close them. Because each pin is a normal row, you can filter, count, report and automate on it.

</div>

> **Status: 0.4.** Tested in desktop Chrome on a real model-driven form. Real phones and tablets, the Power Apps mobile app, Edge and Safari have not been tested yet. It needs a connection: there is no offline mode.

## What you can build

Anything where the *place* matters as much as the text:

- 🔧 **Inspections and field service** - a crack, a leak or a missing bolt on the photo of a machine.
- 🏢 **Facility management** - faults and tasks on a floor plan.
- 🪑 **Workplaces and assets** - desks, extinguishers or access points per floor.
- ✅ **Quality control** - deviations on a product photo.
- 🏗️ **Snag lists** - open points per room at a handover.
- 🚗 **Damage intake** - scratches and dents on a vehicle.

## Features

- **Several images per record** - thumbnails above the image, each image with its own pins.
- **Quick create and edit** - note, status, priority and responsible in a panel next to the image. *Me* assigns the pin to you, and one button closes it.
- **Movable pins** - drag with the mouse, or hold a pin and drag on a touch screen. *Undo* is offered for six seconds.
- **Made for touch** - pinch to zoom, and a fixed crosshair so your finger never covers the spot.
- **Large phone photos** - tested with a 48 megapixel photo of 9.8 MB; EXIF rotation is handled.
- **Careful with typed text** - it survives a failed save, a lost connection and leaving the form while the app stays open.
- **Safe with colleagues** - saving sends only the fields you changed.
- **Security roles decide** - people without rights see no buttons for it.
- **Colours from your own choices** - status and priority labels and colours come from Dataverse, with a letter for people who do not see colour.
- **English and Dutch.** No external server, no telemetry.

## Install

### Option A - import the ready-made solution (no build)

1. Download `JJRecordPins_managed.zip` from the [latest release](../../releases/latest).
2. Import it: **make.powerapps.com → Solutions → Import solution**, or:
   ```bash
   pac auth create --environment https://YOURORG.crm.dynamics.com
   pac solution import --path JJRecordPins_managed.zip --publish-changes
   ```
3. Follow [Configure on a form](#configure-on-a-form).

An unmanaged zip (`JJRecordPins_unmanaged.zip`) is published next to the managed one for sandbox / customization scenarios.

### Option B - build from source

Requires [Node.js](https://nodejs.org), the [.NET SDK](https://dotnet.microsoft.com) and the [Power Platform CLI](https://aka.ms/PowerPlatformCLI) (`pac`).

```bash
npm install
dotnet build Solution/Solution.cdsproj -c Release
pac solution import --path Solution/bin/Release/Solution_managed.zip --publish-changes
```

The control uses the host-provided **React** and **Fluent UI 9** platform libraries.

## Configure on a form

Images and pins belong to the record whose form holds the control. The solution brings two tables, **Pin** and **Pin image**; you connect them to your own table:

1. In the **Pin** table, add a lookup column to your table.
2. In the **Pin image** table, add a lookup column to your table too. Set its delete behaviour to *Cascade* if images should disappear with the record.
3. On the form, add a subgrid that shows the related **Pins**.
4. Select the subgrid, open **Components**, add **Record Pins** and choose it for Web, Phone and Tablet.
5. Save & publish, and give your security roles rights on both tables.

That is all: every property is optional. Colours, sizes, visible fields and what users may do can be set in the designer, see [Configuration](../../wiki/Configuration).

## Customization & commercial support

JJ Record Pins is free and open source (MIT) - use it, ship it, learn from it. 💚

**Need it tailored to your organisation?** Extra fields on a pin, a link to work orders or assets, photos as proof of repair, your own look and feel, or a managed-deployment pipeline - I take on paid customization and support for companies with specific requirements.

**Jeroen Jonckheer** · [platformpower.nl](https://www.platformpower.nl) · [LinkedIn](https://www.linkedin.com/in/jeroen-jonckheer/) · jeroen.jonckheer@platformpower.nl

## Documentation

Full docs live in the [**Wiki**](../../wiki):

- [Installation & Deployment](../../wiki/Installation-and-Deployment)
- [Configuration](../../wiki/Configuration)
- [Using Record Pins](../../wiki/Using-Record-Pins)
- [Architecture](../../wiki/Architecture)
- [Development & Testing](../../wiki/Development-and-Testing)
- [Troubleshooting](../../wiki/Troubleshooting)
- [Naming Convention](../../wiki/Naming-Convention)

Changes per version are in the [changelog](CHANGELOG.md).

## Contributing

Issues and pull requests are welcome - see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 Jeroen Jonckheer
