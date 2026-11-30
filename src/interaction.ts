import * as React from "react"
import { flushSync } from "react-dom"
import { columnPitch } from "./geometry.js"
import {
  findRow,
  resizeHeight,
  resizeWidth,
  type LayoutEditorLayout,
  type LayoutEditorRow,
  type LayoutEditorTarget,
} from "./layout.js"
import {
  describeTarget,
  keyboardTarget,
  ownedElements,
  pointerTarget,
  slots,
} from "./placement.js"
import { placeItem, projectDrop } from "./projection.js"

type Point = { x: number; y: number }
type ItemLocation = Extract<LayoutEditorTarget, { rowId: string }>
type FocusRequest = {
  itemId: string
  source: LayoutEditorLayout
  destination: ItemLocation
  focused: Element | null
  scrollIntoView: boolean
}

function itemLocation(
  layout: LayoutEditorLayout,
  itemId: string
): ItemLocation | undefined {
  const row = findRow(layout, itemId)
  return (
    row && {
      rowId: row.id,
      index: row.items.findIndex((item) => item.id === itemId),
    }
  )
}

type Floating = {
  document: Document
  x: number
  y: number
  width: number
  height: number
}
type Resize = {
  row: LayoutEditorRow
  index?: number
}
type Drag = {
  itemId: string
  target: LayoutEditorTarget | null
  layout: LayoutEditorLayout
  floating?: Floating
  pointerType?: string
}
type Settlement = {
  itemId: string
  from: Floating
  root: HTMLElement
  destination: LayoutEditorLayout
}
type Capture = {
  pointer: number
  element: HTMLElement
  start: Point
  layout: LayoutEditorLayout
}
type Session = Capture &
  (
    | { kind: "drag"; itemId: string; bounds: DOMRect }
    | ({
        kind: "resize"
        direction: number
        width: number
        gap: number
      } & Resize)
  )
type KeyEvent = React.KeyboardEvent<HTMLElement>
type PointerEvent = React.PointerEvent<HTMLElement>
type MouseEvent = React.MouseEvent<HTMLElement>
type ReactFocusEvent = React.FocusEvent<HTMLElement>

export type LayoutEditorChangeDetails = {
  reason: "move" | "resize" | "insert"
  event: Event
  cancel(): void
  readonly isCanceled: boolean
}

const point = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY })
const heightStep = 16

function floatingAt(
  bounds: DOMRect,
  start: Point,
  end: Point,
  document: Document
): Floating {
  return {
    document,
    x: bounds.left + end.x - start.x,
    y: bounds.top + end.y - start.y,
    width: bounds.width,
    height: bounds.height,
  }
}

function resizeFrom(
  session: Extract<Session, { kind: "resize" }>,
  position: Point,
  snap: boolean
) {
  const { row, index, start, width, direction, gap } = session
  if (index === undefined) {
    const delta = position.y - start.y
    return resizeHeight(
      row,
      row.height + (snap ? Math.round(delta / heightStep) * heightStep : delta)
    )
  }
  const step = columnPitch(width, gap)
  const delta = ((position.x - start.x) / step) * direction
  return resizeWidth(
    row,
    index,
    row.items[index]!.span + (snap ? Math.round(delta) : delta)
  )
}

function keyboardResizeSteps(key: string, vertical: boolean, shift: boolean) {
  if (key === "Home") return -Infinity
  if (key === "End") return Infinity
  const steps = shift ? 3 : 1
  if (key === (vertical ? "ArrowDown" : "ArrowRight")) return steps
  if (key === (vertical ? "ArrowUp" : "ArrowLeft")) return -steps
  return null
}

export function useInteraction(
  layout: LayoutEditorLayout,
  enabled: boolean,
  root: React.RefObject<HTMLElement | null>,
  commit: (
    value: LayoutEditorLayout,
    reason: LayoutEditorChangeDetails["reason"],
    event: Event
  ) => boolean,
  columnGap: number
) {
  const [drag, setDrag] = React.useState<Drag | null>(null)
  const [landing, setLanding] = React.useState<Settlement | null>(null)
  const finishSettling = React.useCallback(() => setLanding(null), [])
  const [preview, setPreview] = React.useState<{
    row: LayoutEditorRow
    layout: LayoutEditorLayout
  } | null>(null)
  const [message, setMessage] = React.useState("")
  const session = React.useRef<Session | null>(null)
  const restoreFocus = React.useRef<FocusRequest | null>(null)

  const active = enabled && drag?.layout === layout ? drag : null
  const settling = enabled && landing?.destination === layout ? landing : null
  React.useEffect(() => {
    if (!landing) return
    const timer = setTimeout(finishSettling, 250)
    return () => clearTimeout(timer)
  }, [landing, finishSettling])
  const projection = active
    ? projectDrop(layout, active.itemId, active.target)
    : null
  const visiblePreview =
    enabled && preview?.layout === layout ? preview.row : null

  const clear = React.useCallback(() => {
    const capture = session.current
    session.current = null
    if (capture?.element.hasPointerCapture(capture.pointer)) {
      capture.element.releasePointerCapture(capture.pointer)
    }
    setDrag(null)
    setPreview(null)
  }, [])

  React.useEffect(() => {
    return clear
  }, [clear, enabled, layout])

  React.useLayoutEffect(() => {
    const request = restoreFocus.current
    const element = root.current
    if (!request) return
    if (!enabled || !element) {
      restoreFocus.current = null
      return
    }

    const { ownerDocument } = element
    const { activeElement } = ownerDocument
    if (layout === request.source && activeElement === request.focused) {
      const discard = (event: FocusEvent) => {
        if (
          restoreFocus.current === request &&
          event.target !== request.focused
        )
          restoreFocus.current = null
      }
      ownerDocument.addEventListener("focusin", discard)
      return () => ownerDocument.removeEventListener("focusin", discard)
    }

    restoreFocus.current = null
    const location = itemLocation(layout, request.itemId)
    if (
      layout === request.source ||
      location?.rowId !== request.destination.rowId ||
      location.index !== request.destination.index ||
      (activeElement !== request.focused &&
        !(
          activeElement === ownerDocument.body && !request.focused?.isConnected
        ))
    )
      return

    ownedElements(element, slots.handle)
      .find(
        (handle) => handle.dataset.layoutEditorDragHandle === request.itemId
      )
      ?.focus(request.scrollIntoView ? undefined : { preventScroll: true })
  })

  function finishMove(
    itemId: string,
    target: LayoutEditorTarget | null,
    event: Event,
    from?: Floating
  ) {
    const inserting = !findRow(layout, itemId)
    const next = target ? placeItem(layout, itemId, target) : layout
    const destination = next !== layout ? itemLocation(next, itemId) : undefined
    if (destination) {
      const element = root.current
      restoreFocus.current = element && {
        itemId,
        source: layout,
        destination,
        focused: element.ownerDocument.activeElement,
        scrollIntoView:
          event.type === "keydown" ||
          event.type === "click" ||
          event.type === "keyup",
      }
      if (commit(next, inserting ? "insert" : "move", event)) {
        if (
          from &&
          element &&
          !from.document.defaultView?.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches
        ) {
          setLanding({ itemId, from, root: element, destination: next })
        }
        setMessage(
          `${inserting ? "Added" : "Moved"}. ${describeTarget(next, destination)}`
        )
        return
      }
      restoreFocus.current = null
    }
    setMessage("Move canceled.")
  }

  function startPointer(
    event: PointerEvent,
    operation: { itemId: string; catalog?: boolean } | Resize
  ) {
    if (
      !enabled ||
      event.button !== 0 ||
      !event.isPrimary ||
      session.current ||
      active ||
      !root.current
    )
      return
    const element = event.currentTarget
    restoreFocus.current = null
    setLanding(null)
    const capture = {
      pointer: event.pointerId,
      element,
      start: point(event),
      layout,
    }
    if ("itemId" in operation) {
      if (operation.catalog && findRow(layout, operation.itemId)) return
      const item = operation.catalog ? element : element.closest(slots.item)
      if (!item) return
      session.current = {
        ...capture,
        kind: "drag",
        ...operation,
        bounds: item.getBoundingClientRect(),
      }
    } else {
      const row = element.closest(slots.row)
      if (!row) return
      const width = row.getBoundingClientRect().width
      if (!width) return
      session.current = {
        ...capture,
        kind: "resize",
        ...operation,
        width,
        gap: columnGap,
        direction: getComputedStyle(row).direction === "rtl" ? -1 : 1,
      }
      setPreview({ row: operation.row, layout })
    }
    element.setPointerCapture(event.pointerId)
  }

  function getSession(event: PointerEvent) {
    const current = session.current
    return current?.pointer === event.pointerId &&
      current.element === event.currentTarget
      ? current
      : null
  }

  function moved(current: Session, event: PointerEvent) {
    return (
      Math.hypot(
        event.clientX - current.start.x,
        event.clientY - current.start.y
      ) >= 5
    )
  }

  function updatePointer(event: PointerEvent) {
    const current = getSession(event)
    if (!current || !enabled || !root.current || current.layout !== layout)
      return
    if (current.kind === "resize") {
      setPreview({ row: resizeFrom(current, point(event), false), layout })
    } else if (active || moved(current, event)) {
      const target = pointerTarget(
        root.current,
        current.itemId,
        layout,
        event.clientX,
        event.clientY,
        columnGap
      )
      const { bounds, element, start } = current
      setDrag({
        itemId: current.itemId,
        target,
        layout,
        pointerType: event.pointerType,
        floating: floatingAt(
          bounds,
          start,
          point(event),
          element.ownerDocument
        ),
      })
      setMessage(
        projectDrop(layout, current.itemId, target)?.status === "blocked"
          ? "This row is full."
          : describeTarget(layout, target)
      )
    }
  }

  function updateRow(
    row: LayoutEditorRow,
    next: LayoutEditorRow,
    event: Event
  ) {
    if (next !== row) {
      commit(
        layout.map((candidate) => (candidate === row ? next : candidate)),
        "resize",
        event
      )
    }
  }

  function finishPointer(event: PointerEvent) {
    const current = getSession(event)
    if (!current) return
    if (!enabled || !root.current || current.layout !== layout) {
      clear()
      return
    }

    const position = point(event)
    if (current.kind === "resize") {
      // Establish the last unsnapped geometry before restoring CSS transitions.
      flushSync(() => {
        setPreview({ row: resizeFrom(current, position, false), layout })
      })
      current.element.closest(slots.row)?.getBoundingClientRect()
      clear()
      updateRow(
        current.row,
        resizeFrom(current, position, true),
        event.nativeEvent
      )
      return
    }

    clear()
    if (active || moved(current, event)) {
      finishMove(
        current.itemId,
        pointerTarget(
          root.current,
          current.itemId,
          layout,
          event.clientX,
          event.clientY,
          columnGap
        ),
        event.nativeEvent,
        floatingAt(
          current.bounds,
          current.start,
          position,
          current.element.ownerDocument
        )
      )
    }
  }

  function cancelPointer(event: PointerEvent) {
    if (!getSession(event)) return
    clear()
    setMessage("Layout change canceled.")
  }

  function cancel(event: KeyEvent) {
    if (event.key === "Escape") {
      if (!active && !session.current) return false
      event.preventDefault()
      event.stopPropagation()
      clear()
      setMessage("Layout change canceled.")
      return true
    }
    if (event.key === "Tab" && active) {
      event.preventDefault()
      event.stopPropagation()
      const handle =
        root.current &&
        ownedElements(root.current, slots.handle).find(
          (element) => element.dataset.layoutEditorDragHandle === active.itemId
        )
      handle?.focus({ preventScroll: true })
      clear()
      setMessage("Move canceled.")
      return true
    }
    return false
  }

  function pickUp(itemId: string, row: LayoutEditorRow | null) {
    if (!row && findRow(layout, itemId)) return
    restoreFocus.current = null
    const target = row
      ? {
          rowId: row.id,
          index: row.items.findIndex((item) => item.id === itemId),
        }
      : { newRowAt: layout.length }
    setDrag({ itemId, target, layout })
    setMessage(`Picked up. ${describeTarget(layout, target)}`)
  }

  function dragKey(
    event: KeyEvent,
    itemId: string,
    row: LayoutEditorRow | null
  ) {
    if (!enabled || cancel(event) || session.current) return
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      if (event.repeat) return
      if (active?.itemId === itemId) {
        clear()
        finishMove(itemId, active.target, event.nativeEvent)
      } else {
        pickUp(itemId, row)
      }
      return
    }
    if (
      !event.key.startsWith("Arrow") ||
      active?.itemId !== itemId ||
      !active.target
    )
      return
    event.preventDefault()
    const target = keyboardTarget(
      layout,
      itemId,
      active.target,
      event.key,
      getComputedStyle(event.currentTarget).direction === "rtl"
    )
    setDrag({ itemId, target, layout })
    setMessage(describeTarget(layout, target))
  }

  function dragBlur(event: ReactFocusEvent, itemId: string) {
    const request = restoreFocus.current
    if (
      request?.itemId === itemId &&
      request.focused === event.currentTarget &&
      event.currentTarget.isConnected
    ) {
      restoreFocus.current = null
    }
  }

  function dragClick(
    event: MouseEvent,
    itemId: string,
    row: LayoutEditorRow | null
  ) {
    if (!enabled || event.detail !== 0 || session.current) return
    if (active?.itemId === itemId) {
      clear()
      finishMove(itemId, active.target, event.nativeEvent)
      return
    }
    pickUp(itemId, row)
  }

  function resizeKey(event: KeyEvent, { row, index }: Resize) {
    if (!enabled || cancel(event) || session.current || active) return
    const steps = keyboardResizeSteps(
      event.key,
      index === undefined,
      event.shiftKey
    )
    if (steps === null) return
    restoreFocus.current = null
    const atLimit = !Number.isFinite(steps)
    if (index === undefined) {
      const height = atLimit ? steps : row.height + heightStep * steps
      event.preventDefault()
      updateRow(row, resizeHeight(row, height), event.nativeEvent)
      return
    }
    const rtl =
      !atLimit && getComputedStyle(event.currentTarget).direction === "rtl"
    const span = atLimit
      ? steps
      : row.items[index]!.span + (rtl ? -steps : steps)
    event.preventDefault()
    updateRow(row, resizeWidth(row, index, span), event.nativeEvent)
  }

  return {
    active,
    projection,
    settling,
    finishSettling,
    preview: visiblePreview,
    message,
    startPointer,
    dragKey,
    dragClick,
    dragBlur,
    resizeKey,
    cancel,
    pointerHandlers: {
      onPointerMove: updatePointer,
      onPointerUp: finishPointer,
      onPointerCancel: cancelPointer,
      onLostPointerCapture: cancelPointer,
    },
  }
}
