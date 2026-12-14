import { expect, test, type Page } from "@playwright/test";

async function openWrapSettings(page: Page) {
  if (page.viewportSize()!.width <= 900) {
    await page.getByRole("button", { name: "ワークスペースを表示", exact: true }).click();
  }
  await page.getByRole("button", { name: "設定", exact: true }).click();
  return page.getByRole("radiogroup", { name: "折り返し", exact: true });
}

async function screenshot(page: Page, name: string) {
  const directory = process.env.AONOTE_PREVIEW_WRAP_SCREENSHOT_DIR;
  if (!directory) return;
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date()).replace(/-/g, "");
  await page.screenshot({ path: `${directory}/${date}-preview-wrap-${name}.png`, animations: "disabled" });
}

test("プレビューの折り返し3方式と幅を切り替えて保存できる", async ({ page, request }) => {
  const consoleIssues: string[] = [];
  page.on("pageerror", (error) => consoleIssues.push(error.message));
  page.on("console", (message) => {
    if (["warning", "error"].includes(message.type())) consoleIssues.push(message.text());
  });
  const filename = `Wrap-${crypto.randomUUID().slice(0, 8)}.md`;
  const paragraphText = "ノート本文の折り返しと右側の余白を確認します。".repeat(12);
  const body = `# 折り返しの検証\n\n${paragraphText}\n\n${"x".repeat(300)}\n\n改行の前  \n改行の後\n`;
  const response = await request.post("/api/notes", { data: { filename, content: body } });
  expect(response.ok()).toBeTruthy();
  const { id } = await response.json();
  await page.addInitScript((noteId) => {
    if (sessionStorage.getItem("aonote:workspace-session:v1") === null) {
      sessionStorage.setItem("aonote:workspace-session:v1", JSON.stringify({ noteId, view: "preview", updatedAt: Date.now() }));
    }
  }, id);
  await page.setViewportSize({ width: 1674, height: 900 });
  await page.goto("/");
  await expect(page).toHaveURL("http://127.0.0.1:8765/");
  await expect(page).toHaveTitle("aonote");
  await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  const preview = page.getByLabel("Markdownプレビュー");
  const paragraph = preview.locator("p").first();
  const back = page.getByRole("button", { name: "ノートに戻る", exact: true });
  const width = page.getByRole("spinbutton", { name: "最大幅（px）", exact: true });
  const dimensions = () => preview.evaluate((pane) => {
    const paragraph = pane.querySelector("p")!;
    const style = getComputedStyle(pane);
    return {
      available: pane.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      width: paragraph.getBoundingClientRect().width,
      height: paragraph.getBoundingClientRect().height,
      lineHeight: parseFloat(getComputedStyle(paragraph).lineHeight),
      overflow: pane.scrollWidth - pane.clientWidth,
    };
  });

  await expect(paragraph).toHaveText(paragraphText);
  await expect(paragraph).toHaveCSS("max-width", "800px");
  expect((await dimensions()).width).toBe(800);
  const wrap = await openWrapSettings(page);
  await expect(wrap.getByRole("radio", { name: "指定pxで折り返し", exact: true })).toBeChecked();
  await expect(width).toHaveValue("800");
  await width.fill("600");
  await width.fill("0");
  await width.blur();
  await expect(width).toHaveValue("600");
  await screenshot(page, "settings-desktop");
  await back.click();
  await expect(paragraph).toHaveCSS("max-width", "600px");
  expect((await dimensions()).width).toBe(600);

  await openWrapSettings(page);
  await wrap.getByRole("radio", { name: "右端で折り返し", exact: true }).check();
  await expect(width).toHaveCount(0);
  await back.click();
  await expect(preview).toHaveAttribute("data-wrap", "edge");
  const edge = await dimensions();
  expect(edge.width).toBeGreaterThan(800);
  expect(Math.abs(edge.width - edge.available)).toBeLessThan(2);
  expect(edge.overflow).toBeLessThanOrEqual(1);
  await screenshot(page, "edge-desktop");

  await page.reload();
  await expect(preview).toHaveAttribute("data-wrap", "edge");
  await page.locator('.view-switch button[title="分割"]').click();
  const split = await dimensions();
  expect(split.width).toBeLessThan(edge.width);
  expect(Math.abs(split.width - split.available)).toBeLessThan(2);
  await expect(page.getByLabel("Markdown本文")).toHaveValue(body);

  await openWrapSettings(page);
  await wrap.getByRole("radio", { name: "折り返さない", exact: true }).check();
  await back.click();
  await expect(preview).toHaveAttribute("data-wrap", "none");
  const noWrap = await dimensions();
  expect(noWrap.overflow).toBeGreaterThan(100);
  expect(Math.abs(noWrap.height - noWrap.lineHeight)).toBeLessThan(1);
  await expect(preview.locator("p").last().locator("br")).toHaveCount(1);
  await preview.evaluate((pane) => { pane.scrollLeft = pane.scrollWidth; });
  expect(await preview.evaluate((pane) => pane.scrollLeft)).toBeGreaterThan(100);
  await page.locator('.view-switch button[title="プレビュー"]').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(preview).toHaveAttribute("data-wrap", "none");
  expect((await dimensions()).overflow).toBeGreaterThan(100);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await screenshot(page, "no-wrap-mobile");

  await openWrapSettings(page);
  await wrap.getByRole("radio", { name: "指定pxで折り返し", exact: true }).check();
  await expect(width).toHaveValue("600");
  await back.click();
  await expect(preview).toHaveAttribute("data-wrap", "fixed");
  const mobile = await dimensions();
  expect(mobile.width).toBeLessThan(600);
  expect(Math.abs(mobile.width - mobile.available)).toBeLessThan(2);
  expect(mobile.overflow).toBeLessThanOrEqual(1);
  await screenshot(page, "fixed-mobile");
  expect(consoleIssues).toEqual([]);
});
