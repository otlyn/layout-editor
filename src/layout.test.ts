import { expect, test } from "vitest"
import {
  insertItem,
  moveItem,
  removeItem,
  resizeHeight,
  resizeWidth,
  type LayoutEditorLayout,
} from "./layout.js"

const layout: LayoutEditorLayout = [
  {
    id: "one",
    height: 240,
    items: [
      { id: "a", span: 8 },
      { id: "b", span: 16 },
    ],
  },
  { id: "two", height: 320, items: [{ id: "c", span: 24 }] },
]

test("reorders in place without changing item widths or mutating input", () => {
  const next = moveItem(layout, "a", { rowId: "one", index: 1 })
  expect(next[0]?.items).toEqual([
    { id: "b", span: 16 },
    { id: "a", span: 8 },
  ])
  expect(layout[0]?.items.map((item) => item.id)).toEqual(["a", "b"])
  expect(next[1]).toBe(layout[1])
})

test("redistributes widths across rows and removes a row emptied by a move", () => {
  const next = moveItem(layout, "c", { rowId: "one", index: 1 })
  expect(next).toEqual([
    {
      id: "one",
      height: 240,
      items: [
        { id: "a", span: 8 },
        { id: "c", span: 8 },
        { id: "b", span: 8 },
      ],
    },
  ])
})

test("rejects a move into a full row without removing the source", () => {
  const full = insertItem(
    insertItem(layout, "d", { rowId: "one", index: 2 }),
    "e",
    { rowId: "one", index: 3 }
  )
  expect(full[0]?.items.map((item) => item.span)).toEqual([6, 6, 6, 6])
  expect(moveItem(full, "c", { rowId: "one", index: 0 })).toBe(full)
})

test("creates a row for a split and preserves a lone item's existing row when moving it", () => {
  const split = moveItem(layout, "a", { newRowAt: 1 })
  expect(split.map((row) => row.items.map((item) => item.id))).toEqual([
    ["b"],
    ["a"],
    ["c"],
  ])
  expect(moveItem(layout, "c", { newRowAt: 0 })[0]).toBe(layout[1])
  expect(removeItem(split, "a").map((row) => row.id)).toEqual(["one", "two"])
})

test("clamps fractional width previews to adjacent items and constrains row height", () => {
  const row = layout[0]!
  expect(resizeWidth(row, 0, 10.5).items.map((item) => item.span)).toEqual([
    10.5, 13.5,
  ])
  expect(resizeWidth(row, 0, 40).items.map((item) => item.span)).toEqual([
    20, 4,
  ])
  expect(resizeWidth(row, 0, -4).items.map((item) => item.span)).toEqual([
    4, 20,
  ])
  expect(resizeHeight(row, 100).height).toBe(160)
  expect(resizeHeight(row, 1000).height).toBe(960)
})
