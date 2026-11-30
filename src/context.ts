import { createContext, useContext } from "react"
import type { useInteraction } from "./interaction.js"
import type { LayoutEditorLayout, LayoutEditorRow } from "./layout.js"

export const RootContext = createContext<
  | ({
      value: LayoutEditorLayout
      editing: boolean
      compact: boolean
      columnGap: number
    } & ReturnType<typeof useInteraction>)
  | null
>(null)

export const RowContext = createContext<LayoutEditorRow | null>(null)
export const ItemContext = createContext<string | null>(null)

export function usePart<T>(context: React.Context<T | null>, parent: string) {
  const value = useContext(context)
  if (value === null)
    throw new Error(`LayoutEditor part must be inside LayoutEditor.${parent}.`)
  return value
}
