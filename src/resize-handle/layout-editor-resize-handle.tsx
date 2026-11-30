"use client"

import { useRender } from "@base-ui/react/use-render"
import { mergeProps } from "@base-ui/react/merge-props"
import type { ReactElement } from "react"
import { RootContext, RowContext, usePart } from "../context.js"
import { boundaryPosition } from "../geometry.js"
import { maxHeight, minHeight, minSpan } from "../layout.js"

export type LayoutEditorResizeHandleState = {
  orientation: "horizontal" | "vertical"
  resizing: boolean
}

export interface LayoutEditorResizeHandleProps extends useRender.ComponentProps<
  "div",
  LayoutEditorResizeHandleState
> {
  /** Index of the item before a column boundary; omit to resize row height. */
  after?: number
}

export function LayoutEditorResizeHandle({
  after,
  render,
  ref,
  ...props
}: LayoutEditorResizeHandleProps): ReactElement | null {
  const {
    columnGap,
    editing,
    preview,
    pointerHandlers,
    resizeKey,
    startPointer,
  } = usePart(RootContext, "Root")
  const row = usePart(RowContext, "Row")
  const sizing = preview?.id === row.id ? preview : row
  const first = after === undefined ? undefined : sizing.items[after]
  const second = after === undefined ? undefined : sizing.items[after + 1]
  const line =
    after === undefined
      ? 0
      : sizing.items
          .slice(0, after + 1)
          .reduce((total, item) => total + item.span, 0)
  const orientation = after === undefined ? "horizontal" : "vertical"
  const operation = { row, index: after }
  const state = {
    orientation,
    resizing: preview?.id === row.id,
  } satisfies LayoutEditorResizeHandleState
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    state,
    enabled: editing && (after === undefined || Boolean(first && second)),
    props: mergeProps<"div">(
      {
        role: "separator",
        tabIndex: 0,
        ...{ "data-layout-editor-resize-handle": orientation },
        "aria-orientation": orientation,
        "aria-valuemin": first ? minSpan : minHeight,
        "aria-valuemax":
          first && second
            ? Math.round(first.span + second.span - minSpan)
            : maxHeight,
        "aria-valuenow": Math.round(first?.span ?? sizing.height),
        "aria-valuetext": first
          ? `${Math.round(first.span)} columns`
          : `${Math.round(sizing.height)} pixels`,
        style: {
          position: "absolute",
          touchAction: "none",
          ...(after === undefined
            ? { insetBlockStart: "100%", insetInline: 0 }
            : {
                insetInlineStart: boundaryPosition(line, columnGap),
                insetBlock: 0,
              }),
        },
        onPointerDown: (event) => startPointer(event, operation),
        onKeyDown: (event) => resizeKey(event, operation),
        ...pointerHandlers,
      },
      props
    ),
  })
}
