"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { useRender } from "@base-ui/react/use-render"
import { mergeProps } from "@base-ui/react/merge-props"
import { RootContext, usePart } from "../context.js"
import { ownedElements, slots } from "../placement.js"
import { columnPitch, itemSlot } from "../geometry.js"
import { findRow } from "../layout.js"

export type LayoutEditorDragPreviewState = {
  itemId: string | null
  pointerType: string | null
}

export interface LayoutEditorDragPreviewProps extends Omit<
  useRender.ComponentProps<"div", LayoutEditorDragPreviewState>,
  "children"
> {
  /** Render a visual representation of the item, without interactive controls. */
  children: (itemId: string) => React.ReactNode
}

export function LayoutEditorDragPreview({
  children,
  ref,
  render,
  ...props
}: LayoutEditorDragPreviewProps) {
  const { active, columnGap, settling, finishSettling } = usePart(
    RootContext,
    "Root"
  )
  const node = React.useRef<HTMLDivElement>(null)
  const floating = active?.floating ?? settling?.from
  const itemId = active?.itemId ?? settling?.itemId ?? null
  const pointerType = active?.pointerType ?? null
  React.useLayoutEffect(() => {
    if (!settling) return
    const destination = ownedElements(settling.root, slots.item).find(
      (element) => element.dataset.layoutEditorItem === settling.itemId
    )
    if (!destination || !node.current) {
      finishSettling()
      return
    }
    const bounds = destination.getBoundingClientRect()
    // Measure the final inline geometry even when items normally transition.
    const row = destination.closest(slots.row)
    const rowBounds = row?.getBoundingClientRect()
    const finalRow = findRow(settling.destination, settling.itemId)
    const slot = finalRow && itemSlot(finalRow, settling.itemId)
    if (!row || !rowBounds || !slot) {
      finishSettling()
      return
    }
    const pitch = columnPitch(rowBounds.width, columnGap)
    const width = slot.span * pitch - columnGap
    const inset = slot.start * pitch
    const rtl =
      row.ownerDocument.defaultView?.getComputedStyle(row).direction === "rtl"
    const left = rtl ? rowBounds.right - inset - width : rowBounds.left + inset
    const animation = node.current.animate(
      [
        {
          transform: `translate3d(${left}px, ${bounds.top}px, 0)`,
          width: `${width}px`,
          height: `${bounds.height}px`,
        },
      ],
      { duration: 200, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "forwards" }
    )
    animation.onfinish = finishSettling
    return () => animation.cancel()
  }, [settling, finishSettling, columnGap])
  const element = useRender({
    defaultTagName: "div",
    render,
    ref: [ref ?? null, node],
    state: { itemId, pointerType },
    enabled: floating !== undefined,
    props: mergeProps(
      {
        "data-layout-editor-drag-preview": "",
        "data-pointer-type": pointerType ?? undefined,
        "data-settling": settling ? "" : undefined,
        "aria-hidden": true,
        inert: true,
        style: {
          position: "fixed",
          pointerEvents: "none",
          top: 0,
          left: 0,
          transform: floating
            ? `translate3d(${floating.x}px, ${floating.y}px, 0)`
            : undefined,
          width: floating?.width,
          height: floating?.height,
        },
        children: itemId !== null ? children(itemId) : null,
      },
      props
    ),
  })
  return floating ? createPortal(element, floating.document.body) : null
}
