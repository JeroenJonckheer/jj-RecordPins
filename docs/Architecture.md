# Architecture

```
┌───────────────────────────────────────────────────────────────┐
│ index.ts                    PCF lifecycle, settings, dataset    │
└───────────────▲───────────────────────────────────────────────┘
                │ props (pins, settings, record, service)
┌───────────────┴───────────────────────────────────────────────┐
│ components/                 React UI                            │
│  RecordPinsApp              state and actions                   │
│  useGallery                 images of the record, active image  │
│  Viewport                   zoom, pan, dragging, crosshair      │
│  PinLayer · PinPanel · Gallery · Legend                         │
└───────▲───────────────────────────────────────▲───────────────┘
        │ pure functions                          │ IDataService
┌───────┴─────────────────┐   ┌──────────────────┴───────────────┐
│ geometry/coords.ts      │   │ services/                          │
│  screen <-> percentage  │   │  DataverseDataService  Web API     │
│                         │   │  MetadataResolver      names, colours│
│                         │   │  ImageLoader, exif     photos      │
│                         │   │  MockDataService       sample data │
└─────────────────────────┘   └────────────────────────────────────┘
```

## Data model

| Table | Columns that matter |
|---|---|
| Pin (`jj_pin`) | `jj_x`, `jj_y` (0 to 100), `jj_note`, `jj_status`, `jj_priority`, `jj_responsible`, `jj_picture`, `jj_imageref` |
| Pin image (`jj_pinpicture`) | `jj_name`, `jj_image`, `jj_order` |

A position is a **percentage of the image as shown**, after EXIF rotation. That is why a pin is on the same spot on every screen.

`jj_imageref` holds the version of the image. If the image is replaced later, its pins get a **!** until somebody moves them.

Deleting runs from record to image to pin. Dataverse allows one parental relationship per table, so the lookup from Pin to your own table cannot cascade as well.

## Design decisions

- **Nothing to configure that can be found.** Lookup columns, navigation names, entity set names, choices and colours come from the metadata.
- **The full image** comes from `/$value?size=full`, because `context.webAPI` cannot fetch binary content. If the host blocks that route, the control falls back to the block download messages. A thumbnail is only used when Dataverse has no full image; pins cannot be placed on it, because it is cropped.
- **A working copy of at most 4096 pixels / 16 megapixels** stays below the canvas limit of iOS and saves memory. Two copies are cached per session.
- **EXIF rotation is measured once**, with a tiny test photo, because browsers differ in who applies it.
- **Zoom and pan write one CSS transform.** React does not render while the user moves. On a desktop, 300 pins zoom at 53 to 60 frames per second.
- **Dragging depends on the pointer.** A mouse drags a pin at once. A finger has to hold it first, unless the pin is selected, so a swipe never moves a pin by accident.
- **Rights are read from the server**, because the client keeps an old list right after an import.
- **Only changed fields are sent**, so two people can work on different fields of one pin. On the same field, the last one wins.
- **Unsaved text is kept in memory per record.** A PCF control cannot stop a user from leaving a form. Nothing is written to browser storage.

## Undocumented parts

- The record of the form comes from `context.mode.contextInfo`, which is not in the reference. The fallback is `Xrm.Utility.getPageContext()`. If both fail, adding pins is blocked, so a pin never exists without a record.
- `Xrm` is only used after checking that it exists.
