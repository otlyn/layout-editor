import { useEffect, useRef, type MouseEvent } from "react"
import { slots } from "../placement.js"

const entrySelector = "[data-layout-editor-tab-entry]"
const interactive =
  "button, :any-link, input, select, textarea, label, summary, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable='false']), [role='button'], [role='link']"

function isTabStop(element: HTMLElement) {
  return (
    element.tabIndex >= 0 &&
    !element.matches(":disabled, [aria-disabled='true']") &&
    !element.closest("[inert], [hidden]") &&
    element.getClientRects().length > 0 &&
    element.ownerDocument.defaultView?.getComputedStyle(element).visibility ===
      "visible"
  )
}

export function useTabEntry(enabled: boolean) {
  const pending = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      pending.current?.abort()
      pending.current = null
    }
  }, [enabled])

  return (event: MouseEvent<HTMLDivElement>) => {
    if (!enabled || event.defaultPrevented || event.detail === 0) return

    const item = event.currentTarget
    const document = item.ownerDocument
    const root = item.closest<HTMLElement>(slots.root)
    const view = document.defaultView
    const target = event.target
    if (
      !root ||
      !view ||
      !(target instanceof view.Element) ||
      target.closest(slots.item) !== item ||
      target.closest(slots.root) !== root
    )
      return

    const control = target.closest(interactive)
    if (control && control !== item && item.contains(control)) return

    pending.current?.abort()
    const request = new AbortController()
    pending.current = request
    const clear = () => {
      request.abort()
      pending.current = null
    }

    // A non-focusable click can leave the first Tab targeting the document body.
    document.addEventListener(
      "keydown",
      (key) => {
        if (key.key !== "Tab") return
        clear()
        if (
          key.defaultPrevented ||
          key.shiftKey ||
          key.altKey ||
          key.ctrlKey ||
          key.metaKey ||
          !item.isConnected ||
          item.closest(slots.root) !== root
        )
          return

        const findEntry = (selector: string) =>
          Array.from(item.querySelectorAll<HTMLElement>(selector)).find(
            (element) =>
              element.closest(slots.item) === item &&
              element.closest(slots.root) === root &&
              isTabStop(element)
          )
        const entry = findEntry(entrySelector) ?? findEntry(slots.handle)
        if (!entry) return
        entry.focus()
        if (entry.matches(":focus")) key.preventDefault()
      },
      { signal: request.signal }
    )
    document.addEventListener("pointerdown", clear, {
      capture: true,
      signal: request.signal,
    })
    document.addEventListener("focusin", clear, {
      capture: true,
      signal: request.signal,
    })
    view.addEventListener("blur", clear, {
      signal: request.signal,
    })
  }
}
