"use client"

import * as React from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { RootContext } from "../context.js"
import {
  useInteraction,
  type LayoutEditorChangeDetails,
} from "../interaction.js"
import type { LayoutEditorLayout } from "../layout.js"
import { slots } from "../placement.js"

const emptyLayout: LayoutEditorLayout = []
const compactQuery = "(width < 48rem)"
const isCompact = () => window.matchMedia(compactQuery).matches
const desktop = () => false

function subscribe(notify: () => void) {
  const query = window.matchMedia(compactQuery)
  query.addEventListener("change", notify)
  return () => query.removeEventListener("change", notify)
}

export type LayoutEditorRootState = {
  editing: boolean
  compact: boolean
  dragging: boolean
}

export interface LayoutEditorRootProps extends Omit<
  useRender.ComponentProps<"div", LayoutEditorRootState>,
  "children" | "defaultValue"
> {
  /** Current layout. Provide this to control layout changes. */
  value?: LayoutEditorLayout
  defaultValue?: LayoutEditorLayout
  onValueChange?: (
    value: LayoutEditorLayout,
    details: LayoutEditorChangeDetails
  ) => void
  /** Enable editing at viewport widths of 48rem and up. */
  editing?: boolean
  /** Space in pixels between adjacent items. */
  columnGap?: number
  children?:
    | React.ReactNode
    | ((
        value: LayoutEditorLayout,
        state: LayoutEditorRootState
      ) => React.ReactNode)
}

export function LayoutEditorRoot({
  value: controlled,
  defaultValue = emptyLayout,
  onValueChange,
  editing: edit = false,
  columnGap = 0,
  children,
  render,
  ref,
  ...props
}: LayoutEditorRootProps) {
  const [uncontrolled, setValue] = React.useState(defaultValue)
  const value = controlled ?? uncontrolled
  const compact = React.useSyncExternalStore(subscribe, isCompact, desktop)
  const editing = edit && !compact
  const root = React.useRef<HTMLDivElement>(null)
  const interaction = useInteraction(
    value,
    editing,
    root,
    (next, reason, event) => {
      let canceled = false
      onValueChange?.(next, {
        reason,
        event,
        cancel() {
          canceled = true
        },
        get isCanceled() {
          return canceled
        },
      })
      if (!canceled && controlled === undefined) setValue(next)
      return !canceled
    },
    columnGap
  )
  const state = { editing, compact, dragging: interaction.active !== null }
  const element = useRender({
    defaultTagName: "div",
    render,
    ref: [ref ?? null, root],
    state,
    props: mergeProps(
      {
        "data-layout-editor-root": "",
        "data-editing": editing ? "" : undefined,
        "data-compact": compact ? "" : undefined,
        "data-dragging": state.dragging ? "" : undefined,
        onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
          const Element = event.currentTarget.ownerDocument.defaultView?.Element
          if (
            !event.defaultPrevented &&
            Element &&
            event.target instanceof Element &&
            event.target.closest(slots.root) === event.currentTarget
          ) {
            interaction.cancel(event)
          }
        },
        children:
          typeof children === "function" ? children(value, state) : children,
      },
      props
    ),
  })
  return (
    <RootContext.Provider
      value={{ value, editing, compact, columnGap, ...interaction }}
    >
      {element}
    </RootContext.Provider>
  )
}
