"use client"

import { useRender } from "@base-ui/react/use-render"
import { mergeProps } from "@base-ui/react/merge-props"
import { useContext } from "react"
import type { ReactElement } from "react"
import { ItemContext, RootContext, RowContext, usePart } from "../context.js"

const instructions =
  "Press Space or Enter to pick up or drop. Use arrow keys to choose a position, or Escape to cancel."

export type LayoutEditorDragHandleState = { dragging: boolean }

export interface LayoutEditorDragHandleProps extends useRender.ComponentProps<
  "button",
  LayoutEditorDragHandleState
> {
  /** The unique ID of an item not yet in the layout. */
  catalogId?: string
}

export function LayoutEditorDragHandle({
  render,
  ref,
  catalogId,
  ...props
}: LayoutEditorDragHandleProps): ReactElement | null {
  const {
    active,
    editing,
    startPointer,
    pointerHandlers,
    dragKey,
    dragClick,
    dragBlur,
  } = usePart(RootContext, "Root")
  const row = useContext(RowContext)
  const itemId = useContext(ItemContext)
  const id = catalogId ?? itemId
  const origin = catalogId === undefined ? row : null
  if (id === null || (catalogId === undefined && !origin))
    throw new Error("LayoutEditor.DragHandle requires an Item or a catalogId.")
  const state = { dragging: active?.itemId === id }
  return useRender({
    defaultTagName: "button",
    render,
    ref,
    state,
    enabled: editing,
    props: mergeProps<"button">(
      {
        type: "button",
        ...{
          "data-layout-editor-drag-handle":
            catalogId === undefined ? id : undefined,
        },
        "aria-description": instructions,
        "aria-pressed": state.dragging,
        style: { touchAction: "none" },
        onPointerDown: (event) =>
          startPointer(event, { itemId: id, catalog: catalogId !== undefined }),
        onKeyDown: (event) => dragKey(event, id, origin),
        onClick: (event) => dragClick(event, id, origin),
        onBlur: (event) => dragBlur(event, id),
        ...pointerHandlers,
      },
      props
    ),
  })
}
