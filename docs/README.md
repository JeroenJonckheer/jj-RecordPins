# JJ Record Pins documentation

**Pin records to any image.** The control turns a photo or floor plan on a model-driven form into a work surface. Every pin is its own Dataverse row with a note, a status and a fixed place on the image.

> **Logical name:** `jj_Images.RecordPins` &nbsp;·&nbsp; **Publisher prefix:** `jj` &nbsp;·&nbsp; **Author:** Jeroen Jonckheer

![JJ Record Pins in action](../media/demo.gif)

## Pages

- **[Installation & Deployment](Installation-and-Deployment.md)**: import the solution, or build it yourself.
- **[Configuration](Configuration.md)**: connect it to your table, and all settings.
- **[Using Record Pins](Using-Record-Pins.md)**: for the people who place the pins.
- **[Architecture](Architecture.md)**: how the control is built, and why.
- **[Development & Testing](Development-and-Testing.md)**: local build, tests, conventions.
- **[Troubleshooting](Troubleshooting.md)**: messages and what to do.
- **[Naming Convention](Naming-Convention.md)**: the `jj_<Domain>.<Feature>` scheme.

## At a glance

| | |
|---|---|
| Framework | Power Apps Component Framework (virtual / React control) |
| UI | Fluent UI v9 |
| Control type | dataset, on a subgrid |
| Tables | Pin (`jj_pin`) and Pin image (`jj_pinpicture`) |
| Images | any number per record, up to 30 MB each |
| Languages | English, Dutch |
| Works in | model-driven apps, with a connection |

## Tested, and not tested yet

Tested in desktop Chrome on a real model-driven form: upload of a 48 megapixel photo, 300 pins on one image, adding, editing, moving and deleting.

Not tested yet: real phones and tablets, the Power Apps mobile app, Edge, Safari, users with limited rights, and more than 5000 pins on one record. Reports are welcome in the [issues](https://github.com/JeroenJonckheer/jj-RecordPins/issues).
