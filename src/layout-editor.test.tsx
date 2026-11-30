import { expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import {
  LayoutEditor,
  type LayoutEditorLayout,
  type LayoutEditorRootProps,
} from "./index.js"

const initial: LayoutEditorLayout = [
  {
    id: "first",
    height: 240,
    items: [
      { id: "A", span: 12 },
      { id: "B", span: 12 },
    ],
  },
  { id: "second", height: 240, items: [{ id: "C", span: 24 }] },
]

function Fixture({
  catalog,
  ...props
}: Partial<LayoutEditorRootProps> & { catalog?: boolean }) {
  return (
    <LayoutEditor.Root
      editing
      defaultValue={initial}
      style={{
        display: "grid",
        gap: 32,
        paddingBlock: 24,
        width: "min(960px, 100%)",
      }}
      {...props}
    >
      {(rows) => (
        <>
          {catalog && (
            <LayoutEditor.DragHandle catalogId="D">
              Catalog D
            </LayoutEditor.DragHandle>
          )}
          {rows.map((row) => (
            <LayoutEditor.Row
              id={row.id}
              key={row.id}
              data-testid={`row-${row.id}`}
            >
              {row.items.map(({ id }) => (
                <LayoutEditor.Item key={id} id={id} data-testid={`item-${id}`}>
                  <LayoutEditor.DragHandle aria-label={`Move ${id}`}>
                    {id}
                  </LayoutEditor.DragHandle>
                </LayoutEditor.Item>
              ))}
              {row.items.slice(1).map(({ id }, index) => (
                <LayoutEditor.ResizeHandle
                  key={id}
                  after={index}
                  aria-label={`Width of ${row.id}`}
                  style={{ width: 10, transform: "translateX(-50%)" }}
                />
              ))}
              <LayoutEditor.ResizeHandle
                aria-label={`Height of ${row.id}`}
                style={{ height: 10 }}
              />
            </LayoutEditor.Row>
          ))}
          <LayoutEditor.Announcement style={{ position: "absolute" }} />
        </>
      )}
    </LayoutEditor.Root>
  )
}

test.each([
  {
    name: "inserts a catalog card between two cards",
    dir: "ltr",
    ids: ["A", "B"],
    itemId: "D",
    boundary: 1,
    expected: ["A", "D", "B"],
  },
  {
    name: "inserts a catalog card at the logical boundary in RTL",
    dir: "rtl",
    ids: ["A", "B"],
    itemId: "D",
    boundary: 1,
    expected: ["A", "D", "B"],
  },
  {
    name: "adjusts the boundary when the source was before it",
    dir: "ltr",
    ids: ["A", "B", "C"],
    itemId: "A",
    boundary: 2,
    expected: ["B", "A", "C"],
  },
  {
    name: "keeps the boundary when the source was after it",
    dir: "rtl",
    ids: ["A", "B", "C"],
    itemId: "C",
    boundary: 1,
    expected: ["A", "C", "B"],
  },
  {
    name: "does not move the source card when the gutter is beside it",
    dir: "ltr",
    ids: ["A", "B", "C"],
    itemId: "A",
    boundary: 1,
    expected: ["A", "B", "C"],
  },
])(
  "dropping in a column gutter $name",
  async ({ dir, ids, itemId, boundary, expected }) => {
    const change = vi.fn<NonNullable<LayoutEditorRootProps["onValueChange"]>>()
    const catalog = !ids.includes(itemId)
    const changed = expected.some((id, index) => id !== ids[index])
    let preview: string | null | undefined
    let announcement: string | null | undefined
    await render(
      <Fixture
        catalog={catalog}
        dir={dir}
        columnGap={16}
        onValueChange={change}
        onPointerUpCapture={(event) => {
          preview = event.currentTarget
            .querySelector("[data-layout-editor-row]")
            ?.getAttribute("data-drop-status")
          announcement =
            event.currentTarget.querySelector("[role=status]")?.textContent
        }}
        defaultValue={[
          {
            id: "first",
            height: 240,
            items: ids.map((id) => ({ id, span: 24 / ids.length })),
          },
        ]}
      />
    )

    const row = page.getByTestId("row-first")
    const rowRect = row.element().getBoundingClientRect()
    const offset = (boundary * (rowRect.width + 16)) / ids.length - 8
    const source = `${catalog ? "Catalog" : "Move"} ${itemId}`
    await userEvent.dragAndDrop(
      page.getByRole("button", { name: source }),
      row,
      {
        targetPosition: {
          x: dir === "rtl" ? rowRect.width - offset : offset,
          y: rowRect.height / 2,
        },
      }
    )

    expect(announcement).toBe(
      `Row 1, position ${expected.indexOf(itemId) + 1}.`
    )
    expect(preview).toBe(changed ? "allowed" : null)
    expect(change).toHaveBeenCalledTimes(Number(changed))
    const committed = change.mock.calls[0]?.[0][0]?.items.map(({ id }) => id)
    expect(committed).toEqual(changed ? expected : undefined)
  }
)

test.each([
  { action: "leading control", leading: "enabled", expected: "Agregar" },
  { action: "move fallback", leading: "missing", expected: "Mover" },
  { action: "move fallback", leading: "disabled", expected: "Mover" },
])(
  "enters at the $action on first forward Tab (leading control $leading)",
  async ({ leading, expected }) => {
    await render(
      <LayoutEditor.Root editing defaultValue={initial}>
        <LayoutEditor.Row id="first">
          <LayoutEditor.Item id="A" tabEntry>
            {leading !== "missing" && (
              <button
                data-layout-editor-tab-entry=""
                disabled={leading === "disabled"}
              >
                Agregar
              </button>
            )}
            <div>Card surface</div>
            <LayoutEditor.DragHandle>Mover</LayoutEditor.DragHandle>
            <button>Remove</button>
          </LayoutEditor.Item>
        </LayoutEditor.Row>
      </LayoutEditor.Root>
    )

    const entry = page.getByRole("button", { name: expected })
    await page.getByText("Card surface").click()
    await expect.element(entry).not.toHaveFocus()
    await userEvent.keyboard("[Tab]")
    await expect.element(entry).toHaveFocus()
    await userEvent.keyboard("[Tab]")
    await expect
      .element(
        page.getByRole("button", {
          name: leading === "enabled" ? "Mover" : "Remove",
        })
      )
      .toHaveFocus()
  }
)

test("moving focus after a card click keeps Tab on its native path", async () => {
  await render(
    <>
      <button>Outside first</button>
      <button>Outside next</button>
      <LayoutEditor.Root editing defaultValue={initial}>
        <LayoutEditor.Row id="first">
          <LayoutEditor.Item id="A" tabEntry>
            <button data-layout-editor-tab-entry="">Add</button>
            <div>Card surface</div>
            <a href="#details">Details</a>
            <LayoutEditor.DragHandle>Move</LayoutEditor.DragHandle>
          </LayoutEditor.Item>
        </LayoutEditor.Row>
      </LayoutEditor.Root>
    </>
  )

  await page.getByText("Card surface").click()
  page.getByRole("button", { name: "Outside first" }).element().focus()
  await userEvent.keyboard("[Tab]")
  await expect
    .element(page.getByRole("button", { name: "Outside next" }))
    .toHaveFocus()

  await page.getByText("Card surface").click()
  await userEvent.keyboard("{Shift>}[Tab]{/Shift}")
  await expect.element(page.getByRole("button", { name: "Add" })).toHaveFocus()
  await userEvent.keyboard("[Tab]")
  await expect
    .element(page.getByRole("link", { name: "Details" }))
    .toHaveFocus()
})

test("clicking interactive card content preserves its native tab order", async () => {
  await render(
    <LayoutEditor.Root editing defaultValue={initial}>
      <LayoutEditor.Row id="first">
        <LayoutEditor.Item id="A" tabEntry>
          <button data-layout-editor-tab-entry="">Add</button>
          <button>
            <span>Details</span>
          </button>
          <LayoutEditor.DragHandle>Move</LayoutEditor.DragHandle>
        </LayoutEditor.Item>
      </LayoutEditor.Row>
    </LayoutEditor.Root>
  )

  await page.getByText("Details").click()
  await userEvent.keyboard("[Tab]")
  await expect.element(page.getByRole("button", { name: "Move" })).toHaveFocus()
})

test.each(["Escape", "Tab"])(
  "%s only cancels a pickup in the editor that owns the key event",
  async (key) => {
    await render(
      <LayoutEditor.Root editing defaultValue={initial}>
        <LayoutEditor.Row id="first">
          <LayoutEditor.Item id="A">
            <Fixture />
            <LayoutEditor.DragHandle>Move outer card</LayoutEditor.DragHandle>
          </LayoutEditor.Item>
        </LayoutEditor.Row>
      </LayoutEditor.Root>
    )
    const outer = page.getByRole("button", { name: "Move outer card" })
    const inner = page.getByRole("button", { name: "Move A" })

    outer.element().focus()
    await userEvent.keyboard("[Space]")
    await expect.element(outer).toHaveAttribute("aria-pressed", "true")
    inner.element().focus()
    await userEvent.keyboard(`[${key}]`)
    await expect.element(outer).toHaveAttribute("aria-pressed", "true")
    if (key === "Tab") {
      await expect
        .element(page.getByRole("button", { name: "Move B" }))
        .toHaveFocus()
    }

    outer.element().focus()
    await userEvent.keyboard(`[${key}]`)
    await expect.element(outer).toHaveAttribute("aria-pressed", "false")
    await expect.element(outer).toHaveFocus()
  }
)

test("Tab cancels pickup and preserves the move handle focus", async () => {
  await render(<Fixture />)
  const handle = page.getByRole("button", { name: "Move A" })

  handle.element().focus()
  await userEvent.keyboard("[Space]")
  await expect.element(handle).toHaveAttribute("aria-pressed", "true")
  await userEvent.keyboard("[Tab]")

  await expect.element(handle).toHaveAttribute("aria-pressed", "false")
  await expect.element(handle).toHaveFocus()
})

test("supports assistive-technology click pickup and drop", async () => {
  await render(<Fixture />)
  const handle = page.getByRole("button", { name: "Move A" })

  const handleElement = handle.element() as HTMLElement
  handleElement.focus()
  handleElement.click()
  await expect.element(handle).toHaveAttribute("aria-pressed", "true")
  await userEvent.keyboard("[ArrowDown][ArrowDown]")
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Row 2, position 1.")
  handleElement.click()

  await expect.element(handle).toHaveAttribute("aria-pressed", "false")
  await expect
    .poll(() =>
      page.getByTestId("row-second").element().contains(handle.element())
    )
    .toBe(true)
})

test("moves across rows by keyboard and restores the moved handle's focus", async () => {
  await render(<Fixture />)
  const handle = page.getByRole("button", { name: "Move A" })
  expect(page.getByTestId("row-first").element()).toContainElement(
    handle.element()
  )
  await handle.click()
  await userEvent.keyboard("[Space][ArrowDown][ArrowDown]")
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Row 2, position 1.")
  await userEvent.keyboard("[Space]")
  expect(page.getByTestId("row-second").element()).toContainElement(
    handle.element()
  )
  await expect.element(handle).toHaveFocus()
})

test.each([
  { name: "restores handle focus", leaveEditor: false },
  {
    name: "does not reclaim focus after it leaves the editor",
    leaveEditor: true,
  },
])("$name when a controlled move is applied later", async ({ leaveEditor }) => {
  const change = vi.fn<NonNullable<LayoutEditorRootProps["onValueChange"]>>()
  const editor = (value: LayoutEditorLayout) => (
    <>
      <Fixture value={value} onValueChange={change} />
      <button>Outside editor</button>
    </>
  )
  const screen = await render(editor(initial))
  const handle = page.getByRole("button", { name: "Move A" })
  const outside = page.getByRole("button", { name: "Outside editor" })

  await handle.click()
  await userEvent.keyboard("[Space][ArrowDown][ArrowDown][Space]")
  expect(change).toHaveBeenCalledTimes(1)
  await expect.element(handle).toHaveAttribute("aria-pressed", "false")
  expect(page.getByTestId("row-first").element()).toContainElement(
    handle.element()
  )
  await expect.element(handle).toHaveFocus()
  if (leaveEditor) {
    await outside.click()
    await expect.element(outside).toHaveFocus()
    outside.element().blur()
  }

  await screen.rerender(editor(change.mock.calls[0]![0]))
  expect(page.getByTestId("row-second").element()).toContainElement(
    handle.element()
  )
  if (leaveEditor) {
    expect(handle.element().ownerDocument.activeElement).toBe(
      handle.element().ownerDocument.body
    )
  } else {
    await expect.element(handle).toHaveFocus()
  }
})

test("does not restore focus after the source handle is intentionally blurred", async () => {
  const change = vi.fn<NonNullable<LayoutEditorRootProps["onValueChange"]>>()
  const editor = (value: LayoutEditorLayout) => (
    <Fixture value={value} onValueChange={change} />
  )
  const screen = await render(editor(initial))
  const handle = page.getByRole("button", { name: "Move A" })

  await handle.click()
  await userEvent.keyboard("[Space][ArrowDown][ArrowDown][Space]")
  handle.element().blur()
  await screen.rerender(editor(change.mock.calls[0]![0]))

  expect(handle.element().ownerDocument.activeElement).toBe(
    handle.element().ownerDocument.body
  )
})

test.each([
  {
    name: "merging into the next row",
    keys: "[ArrowDown]",
    destination: "Row 1, position 1.",
  },
  {
    name: "moving a single-item row to the end",
    keys: "[ArrowDown][ArrowDown]",
    destination: "Row 2, position 1.",
  },
])(
  "announces the final location after $name",
  async ({ keys, destination }) => {
    const layout: LayoutEditorLayout = [
      { id: "first", height: 240, items: [{ id: "A", span: 24 }] },
      initial[1]!,
    ]
    await render(<Fixture defaultValue={layout} />)

    await page.getByRole("button", { name: "Move A" }).click()
    await userEvent.keyboard(`[Space]${keys}[Space]`)

    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(`Moved. ${destination}`)
  }
)

test("Escape discards the keyboard destination; dropping at a gap creates a row", async () => {
  const change = vi.fn()
  await render(<Fixture onValueChange={change} />)
  const handle = page.getByRole("button", { name: "Move A" })
  await handle.click()
  await userEvent.keyboard("[Space][ArrowDown]")
  await expect.element(page.getByRole("status")).toHaveTextContent("New row 2.")
  await userEvent.keyboard("[Escape]")
  await expect.element(handle).toHaveAttribute("aria-pressed", "false")
  expect(change).not.toHaveBeenCalled()
  await userEvent.keyboard("[Space][ArrowDown][Space]")
  await expect.element(page.getByTestId("row-row:A")).toBeInTheDocument()
  expect(change.mock.calls[0]?.[1].reason).toBe("move")
})

test.each([
  { key: "ArrowUp", row: "first", indicator: "before", position: 0 },
  { key: "ArrowDown", row: "last", indicator: "after", position: 2 },
])(
  "skips unchanged row gaps with $key",
  async ({ key, row, indicator, position }) => {
    const fullRow = (id: string) => ({
      id,
      height: 240,
      items: Array.from({ length: 4 }, (_, index) => ({
        id: `${id}-${index}`,
        span: 6,
      })),
    })
    const layout = [fullRow("first"), initial[1]!, fullRow("last")]
    const change = vi.fn<NonNullable<LayoutEditorRootProps["onValueChange"]>>()
    await render(<Fixture defaultValue={layout} onValueChange={change} />)
    const handle = page.getByRole("button", { name: "Move C", exact: true })
    await handle.click()
    await userEvent.keyboard(`[Space][${key}]`)
    await expect
      .element(page.getByTestId(`row-${row}`))
      .toHaveAttribute("data-drop", indicator)
    await userEvent.keyboard("[Space]")
    expect(change).toHaveBeenCalledTimes(1)
    expect(change.mock.calls[0]?.[0][position]).toBe(layout[1])
    await expect.element(handle).toHaveFocus()
  }
)

test("row height keyboard resizing respects cancellation and the configured limits", async () => {
  const change = vi.fn<NonNullable<LayoutEditorRootProps["onValueChange"]>>()
  change.mockImplementationOnce((_value, details) => details.cancel())
  await render(<Fixture onValueChange={change} />)
  const handle = page.getByRole("separator", { name: "Height of first" })
  await handle.click()
  await userEvent.keyboard("[ArrowDown]")
  expect(change.mock.calls[0]?.[0][0]?.height).toBe(256)
  await expect.element(handle).toHaveAttribute("aria-valuenow", "240")
  await userEvent.keyboard("[Home]")
  await expect.element(handle).toHaveAttribute("aria-valuenow", "160")
  await userEvent.keyboard("[End]")
  await expect.element(handle).toHaveAttribute("aria-valuenow", "960")
})

test("controlled values only change when the consumer supplies a new layout", async () => {
  const change = vi.fn()
  const screen = await render(
    <Fixture value={initial} onValueChange={change} />
  )
  const handle = page.getByRole("separator", { name: "Width of first" })
  await handle.click()
  await userEvent.keyboard("[ArrowRight]")
  expect(change).toHaveBeenCalledTimes(1)
  await expect.element(handle).toHaveAttribute("aria-valuenow", "12")
  await screen.rerender(
    <Fixture value={change.mock.calls[0]?.[0]} onValueChange={change} />
  )
  await expect.element(handle).toHaveAttribute("aria-valuenow", "13")
})

test("column resizing mirrors arrows in RTL but keeps Home and End as limits", async () => {
  await render(<Fixture dir="rtl" />)
  const handle = page.getByRole("separator", { name: "Width of first" })
  handle.element().focus()

  await userEvent.keyboard("{Shift>}[ArrowRight]{/Shift}")
  await expect.element(handle).toHaveAttribute("aria-valuenow", "9")
  await userEvent.keyboard("[ArrowLeft]")
  await expect.element(handle).toHaveAttribute("aria-valuenow", "10")
  await userEvent.keyboard("[ArrowUp]")
  await expect.element(handle).toHaveAttribute("aria-valuenow", "10")
  await userEvent.keyboard("[Home]")
  await expect.element(handle).toHaveAttribute("aria-valuenow", "4")
  await userEvent.keyboard("[End]")
  await expect.element(handle).toHaveAttribute("aria-valuenow", "20")
})

test("narrow viewports stack items and remove editing controls", async () => {
  await render(<Fixture />)
  const handle = page.getByRole("button", { name: "Move A" })
  await expect.element(handle).toBeVisible()
  await page.viewport(600, 800)
  await expect.element(handle).not.toBeInTheDocument()
  const first = page.getByTestId("item-A").element().getBoundingClientRect()
  const second = page.getByTestId("item-B").element().getBoundingClientRect()
  expect(first.width).toBe(second.width)
  expect(first.bottom).toBeLessThanOrEqual(second.top)
})
