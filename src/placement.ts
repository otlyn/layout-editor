import {
  isUnchangedRowGap,
  maxItems,
  type LayoutEditorLayout,
  type LayoutEditorTarget,
} from "./layout.js"
import { columnPitch } from "./geometry.js"

export const slots = {
  root: "[data-layout-editor-root]",
  row: "[data-layout-editor-row]",
  item: "[data-layout-editor-item]",
  handle: "[data-layout-editor-drag-handle]",
}

export function ownedElements(root: HTMLElement, selector: string) {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (element) => element.closest(slots.root) === root
  )
}

function rowGapTarget(layout: LayoutEditorLayout, itemId: string, gap: number) {
  return isUnchangedRowGap(layout, itemId, gap) ? null : { newRowAt: gap }
}

export function pointerTarget(
  root: HTMLElement,
  itemId: string,
  layout: LayoutEditorLayout,
  x: number,
  y: number,
  gap: number
): LayoutEditorTarget | null {
  const bounds = root.getBoundingClientRect()
  if (
    x < bounds.left ||
    x > bounds.right ||
    y < bounds.top ||
    y > bounds.bottom
  ) {
    return null
  }
  const rows = ownedElements(root, slots.row)
  const position = rows.findIndex(
    (row) => y <= row.getBoundingClientRect().bottom
  )
  if (position === -1) return rowGapTarget(layout, itemId, layout.length)
  const element = rows[position]!
  const rowId = element.dataset.layoutEditorRow
  const row = layout.find((row) => row.id === rowId)
  if (!row) return null
  const rect = element.getBoundingClientRect()
  if (x < rect.left || x > rect.right) return null
  if (y < rect.top) return rowGapTarget(layout, itemId, layout.indexOf(row))
  const rtl = getComputedStyle(element).direction === "rtl"
  const pitch = columnPitch(rect.width, gap)
  const offset = rtl ? rect.right - x : x - rect.left
  const sourceIndex = row.items.findIndex((item) => item.id === itemId)
  // Measure committed slots, not the cards reflowing underneath the pointer.
  const hit = row.items.reduce<{ start: number; index: number | null }>(
    ({ start, index: match }, item, index) => {
      const end = start + item.span * pitch
      const cardEnd = end - gap
      if (match !== null) return { start: end, index: match }
      if (offset >= start && offset <= cardEnd) {
        const after = offset > (start + cardEnd) / 2
        return { start: end, index: index + Number(sourceIndex < 0 && after) }
      }
      if (index < row.items.length - 1 && offset > cardEnd && offset < end) {
        // Same-row moves insert after removing the source card.
        const boundary = index + 1
        const sourceBefore = sourceIndex >= 0 && sourceIndex < boundary
        return { start: end, index: boundary - Number(sourceBefore) }
      }
      return { start: end, index: null }
    },
    { start: 0, index: null }
  ).index
  return { rowId: row.id, index: hit ?? row.items.length }
}

export function keyboardTarget(
  layout: LayoutEditorLayout,
  itemId: string,
  target: LayoutEditorTarget,
  key: string,
  rtl: boolean
): LayoutEditorTarget {
  if (key === "ArrowLeft" || key === "ArrowRight") {
    if ("newRowAt" in target) return target
    const count =
      layout
        .find((row) => row.id === target.rowId)
        ?.items.filter((item) => item.id !== itemId).length ?? 0
    const delta = (key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1)
    return {
      ...target,
      index: Math.max(0, Math.min(count, target.index + delta)),
    }
  }
  if (key !== "ArrowUp" && key !== "ArrowDown") return target
  const down = key === "ArrowDown"
  const next = verticalTarget(layout, itemId, target, down)
  if ("rowId" in next || !isUnchangedRowGap(layout, itemId, next.newRowAt)) {
    return next
  }
  const skipped = verticalTarget(layout, itemId, next, down)
  return skipped === next ? target : skipped
}

function verticalTarget(
  layout: LayoutEditorLayout,
  itemId: string,
  target: LayoutEditorTarget,
  down: boolean
): LayoutEditorTarget {
  if ("rowId" in target) {
    const index = layout.findIndex((row) => row.id === target.rowId)
    return { newRowAt: index + Number(down) }
  }
  const index = target.newRowAt + (down ? 0 : -1)
  const row = layout[index]
  if (!row) return target
  const items = row.items.filter((item) => item.id !== itemId)
  if (items.length >= maxItems) return { newRowAt: index + Number(down) }
  return { rowId: row.id, index: down ? 0 : items.length }
}

export function describeTarget(
  layout: LayoutEditorLayout,
  target: LayoutEditorTarget | null
) {
  if (!target) return "No drop target."
  if ("newRowAt" in target) return `New row ${target.newRowAt + 1}.`
  const row = layout.findIndex((row) => row.id === target.rowId)
  return `Row ${row + 1}, position ${target.index + 1}.`
}
