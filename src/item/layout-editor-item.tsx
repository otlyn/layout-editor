"use client"

import { useRender } from "@base-ui/react/use-render"
import { mergeProps } from "@base-ui/react/merge-props"
import type { ReactElement } from "react"
import { ItemContext, RootContext, RowContext, usePart } from "../context.js"
import type { LayoutEditorRow, LayoutEditorTarget } from "../layout.js"
import { itemPosition, itemSlot } from "../geometry.js"
import { displayedRow } from "../projection.js"
import { useTabEntry } from "./use-tab-entry.js"

export type LayoutEditorItemState = {
  dragging: boolean
  drop: "before" | "after" | undefined
}

export interface LayoutEditorItemProps extends useRender.ComponentProps<
  "div",
  LayoutEditorItemState
> {
  id: string
  /** Start forward Tab at the first designated control after a non-interactive click. */
  tabEntry?: boolean
}

function getDropMarker(
  row: LayoutEditorRow,
  id: string,
  drag: { itemId: string; target: LayoutEditorTarget | null }
): LayoutEditorItemState["drop"] {
  const { itemId, target } = drag
  if (!target || !("rowId" in target) || target.rowId !== row.id) return

  const candidates = row.items.filter((item) => item.id !== itemId)
  if (candidates[target.index]?.id === id) return "before"
  if (target.index === candidates.length && candidates.at(-1)?.id === id) {
    return "after"
  }
}

export function LayoutEditorItem({
  id,
  tabEntry = false,
  ref,
  render,
  ...props
}: LayoutEditorItemProps): ReactElement {
  const { active, editing, compact, columnGap, preview, projection, settling } =
    usePart(RootContext, "Root")
  const onClick = useTabEntry(tabEntry && editing && !active)
  const row = usePart(RowContext, "Row")
  const sizing = displayedRow(row, preview, projection)
  const index = sizing.items.findIndex((item) => item.id === id)
  const sourceSlot = active?.itemId === id ? itemSlot(row, id) : undefined
  const drop =
    active && projection?.status !== "blocked"
      ? getDropMarker(row, id, active)
      : undefined
  const state = {
    dragging: active?.itemId === id,
    drop,
  } satisfies LayoutEditorItemState
  const element = useRender({
    defaultTagName: "div",
    render,
    ref,
    state,
    props: mergeProps(
      {
        "data-layout-editor-item": id,
        "data-dragging": state.dragging ? "" : undefined,
        "data-floating": state.dragging && active?.floating ? "" : undefined,
        "data-settling": settling?.itemId === id ? "" : undefined,
        "data-drop": drop,
        onClick,
        style: {
          position: !compact && sourceSlot ? "absolute" : "relative",
          minInlineSize: 0,
          ...(compact
            ? {}
            : sourceSlot
              ? { ...itemPosition(sourceSlot, columnGap), insetBlock: 0 }
              : { gridColumn: index + 1, gridRow: 1 }),
        },
      },
      props
    ),
  })
  if (index < 0 && !sourceSlot)
    throw new Error(`LayoutEditor.Item "${id}" is missing from its row.`)
  return <ItemContext.Provider value={id}>{element}</ItemContext.Provider>
}
