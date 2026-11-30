"use client"

import { useRender } from "@base-ui/react/use-render"
import { mergeProps } from "@base-ui/react/merge-props"
import type { ReactElement } from "react"
import { RootContext, RowContext, usePart } from "../context.js"
import { gridTracks } from "../geometry.js"
import { displayedRow } from "../projection.js"

export type LayoutEditorRowState = {
  resizing: boolean
  drop: "before" | "after" | undefined
  dropStatus?: "allowed" | "blocked"
}
export interface LayoutEditorRowProps extends useRender.ComponentProps<
  "div",
  LayoutEditorRowState
> {
  id: string
}

export function LayoutEditorRow({
  id,
  ref,
  render,
  ...props
}: LayoutEditorRowProps): ReactElement {
  const { value, compact, columnGap, active, preview, projection } = usePart(
    RootContext,
    "Root"
  )
  const index = value.findIndex((row) => row.id === id)
  const row = value[index]
  const sizing = row && displayedRow(row, preview, projection)
  const target = active?.target
  const gap = target && "newRowAt" in target ? target.newRowAt : -1
  const drop =
    gap === index
      ? "before"
      : gap === value.length && index === gap - 1
        ? "after"
        : undefined
  const dropStatus = projection?.row.id === id ? projection.status : undefined
  const state = {
    resizing: preview?.id === id,
    drop,
    dropStatus,
  } satisfies LayoutEditorRowState
  const element = useRender({
    defaultTagName: "div",
    render,
    ref,
    state,
    props: mergeProps(
      {
        "data-layout-editor-row": id,
        "data-resizing": state.resizing ? "" : undefined,
        "data-drop": drop,
        "data-drop-status": dropStatus,
        style: {
          position: "relative",
          ...(compact
            ? { display: "flex", flexDirection: "column" }
            : {
                display: "grid",
                columnGap,
                gridTemplateColumns: sizing && gridTracks(sizing, columnGap),
                gridTemplateRows: "minmax(0, 1fr)",
              }),
          blockSize: compact ? undefined : sizing?.height,
        },
      },
      props
    ),
  })
  if (!row)
    throw new Error(`LayoutEditor.Row "${id}" is missing from the layout.`)
  return <RowContext.Provider value={row}>{element}</RowContext.Provider>
}
