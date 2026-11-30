# Layout Editor

Import `LayoutEditor` from `@otlyn/layout-editor` to compose a headless editor
for arranging content into rows.

- Pass `defaultValue` for an uncontrolled layout, or `value` and
  `onValueChange` for a controlled layout. The change callback fires when the
  user commits a move, resize, or catalog insertion, not during the preview. Call `details.cancel()`
  to reject the change. The consumer owns persistence and item data.
- Render one `Row` per layout row and one `Item` per item. Use stable row and
  item IDs. Store any item state that must survive a move across rows outside
  the item subtree.
- Set `tabEntry` on `Item` to start keyboard navigation there after clicking
  non-interactive content in edit mode. Clicking does not focus a control.
  Mark the leading control with `data-layout-editor-tab-entry`. The next
  forward Tab focuses that control, or `DragHandle` if the marked control
  is missing or unavailable. Subsequent tabs follow DOM order.
- Set `columnGap` on `Root` to control the pixel gutter between grid items
  (default `0`). The grid, drop previews, resize boundaries, and drag landing
  all use that gutter. Dropping in an internal gutter inserts at the boundary
  between its adjacent items. A full-span item has no outer gutter.
- Use a `DragHandle` with a `catalogId` outside an `Item` to make a catalog
  entry draggable by pointer or keyboard. Supply an ID not already present
  in the layout. The same preview renderers receive the catalog ID, and a
  successful drop emits an `insert` change.
- Set `editing` to show the handles. Below `48rem`, items stack and the handles
  are hidden. Give every handle an accessible label, and include `Announcement`
  for screen reader feedback. Use `DragPreview` for an optional visual preview
  that follows the pointer and settles into the committed slot. The preview
  exposes `data-pointer-type` during an active pointer drag, not during
  settlement. Use `DropPreview` inside a row to render the proposed slot. Rows expose
  `data-drop-status="allowed"` or `"blocked"` during a drag, and `data-drop`
  marks a row gap only when dropping there changes the layout. The settlement
  animation is skipped when reduced motion is enabled.
- On a drag handle, press Space or Enter to pick up or drop, or the arrow keys
  to choose a position. Escape or Tab cancels a pickup in the current editor,
  without canceling a pickup in a containing editor. Vertical arrows step
  through rows and the gaps between them, skipping the gaps before and after a
  single-item row when moving that item. The move announcement reports the
  item's final row and position. If a controlled layout applies a keyboard
  move later, focus follows the moved handle unless the user has already moved
  focus elsewhere.
- On a resize handle, use the arrow keys to resize by one grid step, hold Shift
  for three steps, or press Home or End to reach the limits. The example
  highlights the focused resize bar and animates keyboard changes unless
  reduced motion is enabled.
- Rows expose `data-resizing` from pointer press through release or cancellation.
  Disable geometry transitions during that state so the preview follows the
  pointer. On release, the final unsnapped preview becomes the starting point
  for the transition to the snapped size. Respect reduced motion when styling
  resize transitions.
- Row height snaps in 16-pixel steps. Column widths snap to whole columns.
- Each row holds up to four items and spans 24 columns, with a minimum of four
  columns per item. Heights are limited to 160–960 pixels. The exported
  `insertItem` and `removeItem` helpers update the layout without mutating it.
  Import the full set of model helpers and limits from
  `@otlyn/layout-editor/layout`.
