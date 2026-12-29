# Configuration

The control sits on a **subgrid**, not on a column. The subgrid supplies the pins; the control finds the images itself. Pins and images belong to the record whose form holds the control.

## Connect it to your table

1. In the **Pin** table, add a lookup column to your own table.
2. In the **Pin image** table, add a lookup column to your own table as well. Set the delete behaviour of this one to **Cascade** if images should disappear with the record. Deleting an image always deletes its pins.
3. Open the form in the **modern form designer** and add a subgrid that shows the related **Pins**.
4. Select the subgrid, open **Components**, add **Record Pins** and choose it for **Web**, **Phone** and **Tablet**.
5. **Save & Publish**.

You can repeat this for several tables: each gets its own lookup column.

### Security roles

Users need rights on both tables. Create, Read, Write, Delete, Append and Append To cover everything; leave out what a role should not do. Adding pins also needs *Append To* on your own table.

### One image per record, without the Pin image table

Skip step 2 and use an image column on your own table. Switch on **Can store full images** and set the maximum size to **30720 KB**; the default of 10 MB is too small for many phone photos. Put the column on the form, because users upload there. If your table has more than one image column (Account and Contact have `entityimage`), fill in **Image column**. You can use both ways together: the image of the column then comes first.

## Settings

All settings are optional.

| Setting | Property | Default | Effect |
|---|---|---|---|
| Image column | `imageColumn` | empty | Logical name of an image column on your table |
| Parent lookup | `parentLookup` | empty | Only needed when **Pin** has more than one lookup to your table |
| Colour pins by | `colorBy` | Status | Status or Priority: sets colour, letter and legend |
| Pin size | `pinSize` | Medium | Small, Medium or Large |
| Show pin titles | `pinLabels` | No | Title next to each pin |
| Show priority | `showPriority` | Yes | Field in the panel |
| Show responsible | `showResponsible` | Yes | Field in the panel |
| Show dates | `showDates` | Yes | Created and last changed, in the panel |
| Show legend | `showLegend` | Yes | Below the image, with counts |
| Allow adding and deleting images | `allowImages` | Yes | Only for the Pin image table |
| Allow adding pins | `allowCreate` | Yes | |
| Allow editing pins | `allowEdit` | Yes | |
| Allow moving pins | `allowMove` | Yes | |
| Allow deleting pins | `allowDelete` | Yes | |
| Zoom with the mouse wheel | `wheelZoom` | Yes | No: the wheel scrolls the form, Ctrl + wheel zooms |
| Height in pixels | `height` | empty | Empty follows the height of the window |
| Closing status | `doneStatus` | empty | Number of the status that gets its own button. Empty takes the last status in the list |
| Show debug switch | `showDebug` | No | Technical details for testing |

The *Allow* settings only take options away. Security roles always have the last word.

## Your own statuses, priorities and colours

Change the choices **Status** and **Priority** in the Pin table. The control reads labels and colours from there. If you add a status after *Resolved*, fill in **Closing status**, otherwise the button closes a pin with the new last one.

## The view of the subgrid

The control shows the pins that the view returns. A view with *Status = Open* shows only open pins, and a pin then disappears from the image when it is closed. The columns of the view do not matter: the control asks for what it needs.
