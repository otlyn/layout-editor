import {
  maxItems,
  findRow,
  insertItem,
  moveItem,
  type LayoutEditorLayout,
  type LayoutEditorRow,
  type LayoutEditorTarget,
} from "./layout.js"

export function placeItem(
  layout: LayoutEditorLayout,
  itemId: string,
  target: LayoutEditorTarget
) {
  return findRow(layout, itemId)
    ? moveItem(layout, itemId, target)
    : insertItem(layout, itemId, target)
}

export function displayedRow(
  row: LayoutEditorRow,
  resize: LayoutEditorRow | null,
  drop: ReturnType<typeof projectDrop>
) {
  if (resize?.id === row.id) return resize
  return (
    (drop?.status === "allowed"
      ? drop.layout.find((candidate) => candidate.id === row.id)
      : undefined) ?? row
  )
}

export function projectDrop(
  layout: LayoutEditorLayout,
  itemId: string,
  target: LayoutEditorTarget | null
) {
  if (!target || !("rowId" in target)) return null
  const row = layout.find((row) => row.id === target.rowId)
  if (!row) return null
  if (
    row.items.length >= maxItems &&
    !row.items.some((item) => item.id === itemId)
  ) {
    return { status: "blocked", row } as const
  }
  const next = placeItem(layout, itemId, target)
  const destination = next.find((row) => row.id === target.rowId)
  return destination && destination !== row
    ? ({ status: "allowed", row: destination, layout: next } as const)
    : null
}
