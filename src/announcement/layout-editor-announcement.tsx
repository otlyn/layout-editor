"use client"

import { useRender } from "@base-ui/react/use-render"
import { mergeProps } from "@base-ui/react/merge-props"
import type { ReactElement } from "react"
import { RootContext, usePart } from "../context.js"

export type LayoutEditorAnnouncementProps = useRender.ComponentProps<"div">

export function LayoutEditorAnnouncement({
  render,
  ref,
  ...props
}: LayoutEditorAnnouncementProps): ReactElement {
  const { message } = usePart(RootContext, "Root")
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    props: mergeProps(
      { role: "status", "aria-atomic": true, children: message },
      props
    ),
  })
}
