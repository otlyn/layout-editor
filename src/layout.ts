export const columns = 24
export const minSpan = 4
export const maxItems = 4
export const minHeight = 160
export const maxHeight = 960
export const defaultHeight = 240

export type LayoutEditorItem = Readonly<{ id: string; span: number }>
export type LayoutEditorRow = Readonly<{
  id: string
  height: number
  items: readonly LayoutEditorItem[]
}>
export type LayoutEditorLayout = readonly LayoutEditorRow[]
export type LayoutEditorTarget =
  Readonly<{ rowId: string; index: number }> | Readonly<{ newRowAt: number }>

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const insert = <T>(items: readonly T[], index: number, item: T) => [
  ...items.slice(0, index),
  item,
  ...items.slice(index),
]

const equalize = (items: readonly LayoutEditorItem[]) =>
  items.map((item, index) => ({
    ...item,
    span:
      Math.floor(columns / items.length) +
      Number(index < columns % items.length),
  }))

export const findRow = (layout: LayoutEditorLayout, itemId: string) =>
  layout.find((row) => row.items.some((item) => item.id === itemId))

export function isUnchangedRowGap(
  layout: LayoutEditorLayout,
  itemId: string,
  gap: number
) {
  return [layout[gap - 1], layout[gap]].some(
    (row) => row?.items.length === 1 && row.items[0]?.id === itemId
  )
}

export function insertItem(
  layout: LayoutEditorLayout,
  itemId: string,
  target: LayoutEditorTarget
): LayoutEditorLayout {
  if (findRow(layout, itemId)) return layout
  const item = { id: itemId, span: columns }
  if ("newRowAt" in target) {
    const rowId = `row:${itemId}`
    // A row's founding item can move away while the row remains.
    const suffixes = Array.from({ length: layout.length + 1 }, (_, index) =>
      index === 0 ? rowId : `${rowId}:${index}`
    )
    const id = suffixes.find((id) => !layout.some((row) => row.id === id))!
    return insert(layout, clamp(target.newRowAt, 0, layout.length), {
      id,
      height: defaultHeight,
      items: [item],
    })
  }
  const row = layout.find((candidate) => candidate.id === target.rowId)
  if (!row || row.items.length >= maxItems) return layout
  return layout.map((candidate) =>
    candidate === row
      ? {
          ...row,
          items: equalize(
            insert(row.items, clamp(target.index, 0, row.items.length), item)
          ),
        }
      : candidate
  )
}

export function removeItem(
  layout: LayoutEditorLayout,
  itemId: string
): LayoutEditorLayout {
  const row = findRow(layout, itemId)
  if (!row) return layout
  if (row.items.length === 1) return layout.filter((item) => item !== row)
  return layout.map((candidate) =>
    candidate === row
      ? {
          ...row,
          items: equalize(row.items.filter((item) => item.id !== itemId)),
        }
      : candidate
  )
}

export function moveItem(
  layout: LayoutEditorLayout,
  itemId: string,
  target: LayoutEditorTarget
): LayoutEditorLayout {
  const source = findRow(layout, itemId)
  if (!source) return layout
  const from = layout.indexOf(source)
  if ("newRowAt" in target) {
    const at = clamp(target.newRowAt, 0, layout.length)
    if (source.items.length === 1) {
      if (isUnchangedRowGap(layout, itemId, at)) return layout
      const index = at > from ? at - 1 : at
      return insert(
        layout.filter((row) => row !== source),
        index,
        source
      )
    }
    return insertItem(removeItem(layout, itemId), itemId, { newRowAt: at })
  }
  if (source.id === target.rowId) {
    const index = source.items.findIndex((item) => item.id === itemId)
    const at = clamp(target.index, 0, source.items.length - 1)
    if (index === at) return layout
    const items = source.items.filter((item) => item.id !== itemId)
    return layout.map((row) =>
      row === source
        ? { ...source, items: insert(items, at, source.items[index]!) }
        : row
    )
  }
  const destination = layout.find((row) => row.id === target.rowId)
  if (!destination || destination.items.length >= maxItems) return layout
  return insertItem(removeItem(layout, itemId), itemId, target)
}

export function resizeWidth(row: LayoutEditorRow, index: number, span: number) {
  const first = row.items[index]
  const second = row.items[index + 1]
  if (!first || !second) return row
  const next = clamp(span, minSpan, first.span + second.span - minSpan)
  if (next === first.span) return row
  return {
    ...row,
    items: row.items.map((item) => {
      if (item === first) return { ...item, span: next }
      if (item === second) {
        return { ...item, span: first.span + second.span - next }
      }
      return item
    }),
  }
}

export function resizeHeight(row: LayoutEditorRow, height: number) {
  const next = clamp(height, minHeight, maxHeight)
  return next === row.height ? row : { ...row, height: next }
}
