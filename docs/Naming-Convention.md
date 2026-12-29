# Naming Convention

This project follows the same naming scheme as [JJ Kanban](https://github.com/JeroenJonckheer/jj-kanban) and [JJ Read-only Subgrid](https://github.com/JeroenJonckheer/jj-readonlysubgrid).

## The scheme

| Part | Value here | Rule |
|---|---|---|
| Manifest `namespace` | `Images` | a **functional domain** word, *not* the author name |
| Manifest `constructor` | `RecordPins` | the clean feature name |
| **Control logical name** | `jj_Images.RecordPins` | `<prefix>_<namespace>.<constructor>` |
| Publisher unique name | `JeroenJonckheer` | |
| Publisher display name | `Jeroen Jonckheer` | |
| Customization prefix | `jj` | also used for tables, columns and CSS classes (`jj-record-pins-*`) |
| Tables | `jj_pin`, `jj_pinpicture` | `<prefix>_<name>`, singular |
| Solution unique name | `JJRecordPins` | `JJ<Name>`, PascalCase, no space |
| Solution display name | `JJ Record Pins` | `JJ <Name>`, with space |
| Author attribution | `Jeroen Jonckheer` | in code headers / comments / display strings |

## Compared to the other controls

| | JJ Kanban | JJ Read-only Subgrid | JJ Record Pins |
|---|---|---|---|
| namespace.constructor | `Boards.Kanban` | `Grids.ReadOnlySubgrid` | `Images.RecordPins` |
| logical name | `jj_Boards.Kanban` | `jj_Grids.ReadOnlySubgrid` | `jj_Images.RecordPins` |
| solution | `JJKanban` | `JJReadOnlySubgrid` | `JJRecordPins` |
