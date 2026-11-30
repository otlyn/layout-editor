# Layout Editor

A headless React editor for arranging dashboard cards or other content in
resizable rows. Users can move and resize items with a pointer or keyboard.
The editor handles layout and interactions; your app supplies the content,
visual styles, and persistence.

## Install

```sh
npm install @otlyn/layout-editor
```

The package ships as ES modules with TypeScript declarations. React and
React DOM `^19.2.0` are peer dependencies.

## Quick start

Render the current layout from `Root`'s render function so the UI updates after
each edit. Give every row and item a stable ID and every handle an accessible
name. Include `Announcement` to report changes to screen readers.

```tsx
import { LayoutEditor, type LayoutEditorLayout } from "@otlyn/layout-editor"

const initialLayout: LayoutEditorLayout = [
  {
    id: "overview",
    height: 240,
    items: [
      { id: "Revenue", span: 12 },
      { id: "Orders", span: 12 },
    ],
  },
]

export default function DashboardEditor() {
  return (
    <LayoutEditor.Root editing defaultValue={initialLayout} columnGap={12}>
      {(rows) => (
        <>
          {rows.map((row) => (
            <LayoutEditor.Row
              key={row.id}
              id={row.id}
              style={{ marginBlockEnd: 16 }}
            >
              {row.items.map(({ id }) => (
                <LayoutEditor.Item key={id} id={id}>
                  <LayoutEditor.DragHandle aria-label={`Move ${id}`}>
                    Move
                  </LayoutEditor.DragHandle>
                  <p>{id}</p>
                </LayoutEditor.Item>
              ))}
              <LayoutEditor.ResizeHandle
                aria-label={`Resize ${row.id} row height`}
                style={{ height: 8, background: "currentColor" }}
              />
            </LayoutEditor.Row>
          ))}
          <LayoutEditor.Announcement />
        </>
      )}
    </LayoutEditor.Root>
  )
}
```

Set `editing` to enable the handles. Below `48rem`, items stack within each row
and edit handles are hidden. Add a `ResizeHandle` with `after={index}` to resize
the columns on either side of the zero-based item index. Omit `after` to
resize the row height.

## Manage layout state

- **Uncontrolled:** Pass `defaultValue` to let the editor manage the layout.
- **Controlled:** Pass `value` and update it from `onValueChange` to save or
  otherwise manage the layout in your app.

`onValueChange(nextLayout, details)` fires when the user commits a move, resize,
or catalog insertion, not during a preview. Call `details.cancel()` in the
callback to reject the change. Keep item data and any state that must survive
a move between rows outside the item subtree.

## Keyboard controls

| Handle | Keys           | Action                                                                       |
| ------ | -------------- | ---------------------------------------------------------------------------- |
| Move   | Space or Enter | Pick up or drop the item.                                                    |
| Move   | Arrow keys     | Choose a position. Up and Down also step through eligible gaps between rows. |
| Move   | Escape or Tab  | Cancel the pickup in the current editor.                                     |
| Resize | Arrow keys     | Resize by one step. Hold Shift to resize by three.                           |
| Resize | Home or End    | Resize to the minimum or maximum.                                            |

After a committed keyboard move, focus follows the moved handle unless the
user has already focused something else. To let users enter an item's controls
after clicking non-interactive content in edit mode, set `tabEntry` on `Item`
and mark the first control with `data-layout-editor-tab-entry`. The next
forward Tab focuses that control, or the drag handle if it is unavailable.

## Add catalog items and previews

- **Catalog items:** Render a `DragHandle` inside `Root` but outside any
  `Item`, and give it a `catalogId` not already in the layout. A successful
  drop emits an `insert` change.
- **Previews:** Use `DragPreview` for a visual that follows the pointer, and
  `DropPreview` inside a row to show the proposed slot. Preview renderers
  receive the item's ID or its catalog ID. `DragPreview` exposes
  `data-pointer-type` during the active pointer drag; its landing animation
  is skipped when reduced motion is enabled.
- **Drop styles:** Use a row's `data-drop-status` (`allowed` or `blocked`) to
  style the proposed destination. `data-drop` marks an eligible row gap.
  Drop into a column gutter to insert between adjacent items. Set
  `columnGap` on `Root` to change the gutter in pixels; it defaults to `0`.
- **Resize styles:** Use `data-resizing` on the row to disable geometry
  transitions during pointer resizing. On release, the unsnapped preview
  becomes the starting point for the transition to the snapped size.
  Respect reduced-motion preferences when adding your own transitions.

## Layout model

| Property   | Limit                                        |
| ---------- | -------------------------------------------- |
| Grid       | 24 columns per row, up to 4 items per row    |
| Item width | At least 4 columns; resizes in whole columns |
| Row height | 160 to 960 pixels; resizes in 16-pixel steps |

Use `insertItem` and `removeItem` to update a layout without mutating it.
Import these helpers and the grid constants from `@otlyn/layout-editor/layout`.

## License

[MIT](./LICENSE) © Otlyn Black.
