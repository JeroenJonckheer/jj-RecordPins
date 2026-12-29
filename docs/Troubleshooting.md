# Troubleshooting

## "Save the record first"
Pins and images need a saved record. Save the form and try again.

## "The lookup from pin to this table is not clear"
**Pin** has no lookup to this table, or more than one. Add one, or fill in the setting **Parent lookup** with one of the names in the message.

## "The image column is not clear"
**Pin image** has no lookup to this table, so the control looks for an image column on the table itself. Add the lookup, or fill in **Image column**. See [Configuration](Configuration.md).

## "Only a thumbnail is available"
The image column does not store full images. Switch on **Can store full images** and upload the image again.

## There is no "Add pin" button
Check in this order: the setting **Allow adding pins**, a read-only or inactive record, and the security role (*Create* and *Append* on Pin, *Append To* on Pin image and on your own table). After a lost connection, choose **Refresh**.

## Some pins are marked with "!"
The image was replaced after those pins were placed. Move a pin to confirm its spot.

## "… pin(s) belong to an image that is not available here"
The image is inactive, was not uploaded completely, or you have no rights on it.

## A pin disappears after it is closed
The view of the subgrid filters on status. Choose a view that shows all pins.

## The form still shows the old situation after a change
Power Apps keeps forms in a cache. Reload the page once or twice.

## The bundle is much larger than expected
MSBuild reused a development build. Empty the `out` folder and build again.

## The build cannot remove a folder
The project is in a OneDrive folder that holds a lock. Pause OneDrive or move the project.
