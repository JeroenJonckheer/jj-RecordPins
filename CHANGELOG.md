# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/), and this project adheres to
[Semantic Versioning](https://semver.org/).

## [0.4.0] - 2026-12-29

First public release.

### Added
- Dataset PCF control (`jj_Images.RecordPins`) that shows related pins on the images of a record.
- Several images per record, with thumbnails, upload and delete.
- Panel for note, status, priority and responsible, with buttons to assign a pin to yourself and to close it.
- Moving pins: drag with the mouse, hold and drag on touch, or place again with a crosshair. With undo.
- Unsaved text is kept after a failed save, a lost connection or leaving the form while the app stays open.
- Saving sends only the changed fields.
- Eighteen optional settings, colours from the choice metadata, a legend, English and Dutch.
- Tables Pin (`jj_pin`) and Pin image (`jj_pinpicture`).

### Known limitations
- Not tested yet on real phones and tablets, in the Power Apps mobile app, Edge or Safari.
- Needs a connection; there is no offline mode.
