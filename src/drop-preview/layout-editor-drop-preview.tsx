"use client"

import * as React from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { RootContext, RowContext, usePart } from "../context.js"
import { itemPosition, itemSlot } from "../geometry.js"

export type LayoutEditorDropPreviewState = { itemId: string | null }

export interface LayoutEditorDropPreviewProps extends Omit<
  useRender.ComponentProps<"div", LayoutEditorDropPreviewState>,
  "children"
> {
  /** Render the proposed slot for the active item in this row. */
  children?: (itemId: string) => React.ReactNode
}

export function LayoutEditorDropPreview({
  children,
  ref,
  render,
  ...props
}: LayoutEditorDropPreviewProps) {
  const { active, columnGap, projection } = usePart(RootContext, "Root")
  const row = usePart(RowContext, "Row")
  const itemId =
    projection?.status === "allowed" && projection.row.id === row.id
      ? (active?.itemId ?? null)
      : null
  const slot =
    projection && itemId ? itemSlot(projection.row, itemId) : undefined
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    state: { itemId },
    enabled: Boolean(slot),
    props: mergeProps(
      {
        "data-layout-editor-drop-preview": "",
        "aria-hidden": true,
        inert: true,
        style: {
          position: "absolute",
          pointerEvents: "none",
          insetBlock: 0,
          ...(slot && itemPosition(slot, columnGap)),
        },
        children: itemId ? children?.(itemId) : null,
      },
      props
    ),
  })
}
