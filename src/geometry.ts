import { columns, type LayoutEditorRow } from "./layout.js"

export const columnPitch = (width: number, gap: number) =>
  (width + gap) / columns

export function itemSlot(row: LayoutEditorRow, id: string) {
  const index = row.items.findIndex((item) => item.id === id)
  const item = row.items[index]
  if (!item) return
  const start = row.items
    .slice(0, index)
    .reduce((sum, item) => sum + item.span, 0)
  return { start, span: item.span }
}

function trackPosition(track: number, gap: number, adjustment = 0) {
  const fraction = track / columns
  return `calc(${fraction * 100}% + ${fraction * gap - adjustment}px)`
}

export function itemPosition(
  slot: { start: number; span: number },
  gap: number
) {
  return {
    insetInlineStart: trackPosition(slot.start, gap),
    inlineSize: trackPosition(slot.span, gap, gap),
  }
}

export function boundaryPosition(track: number, gap: number) {
  return trackPosition(track, gap, gap / 2)
}

export function gridTracks(row: LayoutEditorRow, gap: number) {
  return row.items
    .map(({ span }) => `minmax(0, ${trackPosition(span, gap, gap)})`)
    .join(" ")
}
