import { expect, test, type Page } from "@playwright/test";

const screenshotDir = process.env.AONOTE_E2E_SCREENSHOT_DIR ?? "/tmp";

async function selectOptionContaining(page: Page, selector: string, text: string) {
  const option = page.locator(`${selector} option`).filter({ hasText: text }).first();
  const value = await option.getAttribute("value");
  expect(value).toBeTruthy();
  await page.locator(selector).selectOption(value!);
}

test("ワークスペース機能をデスクトップで操作できる", async ({ page, context }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  const suffix = Date.now().toString().slice(-7);
  const rootName = `QA-${suffix}`;
  const secondName = `第二-${suffix}`;
  const renamedFolder = `第二改名-${suffix}`;
  const thirdName = `第三-${suffix}`;
  const noteBase = `検証ノート-${suffix}`;
  const renamed = `改名ノート-${suffix}.md`;

  await page.setViewportSize({ width: 1440, height: 960 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:8765" });
  await page.goto("/");
  await expect(page).toHaveTitle("aonote");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/assets/favicon.svg");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/assets/apple-touch-icon.png");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("sizes", "180x180");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "aonote");
  const favicon = await page.evaluate(async () => {
    const response = await fetch("/assets/favicon.svg");
    return { ok: response.ok, contentType: response.headers.get("content-type"), body: await response.text() };
  });
  expect(favicon.ok).toBeTruthy();
  expect(favicon.contentType).toContain("image/svg+xml");
  expect(favicon.body.match(/<path /g)).toHaveLength(2);
  const appleTouchIcon = await page.evaluate(async () => {
    const response = await fetch("/assets/apple-touch-icon.png");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { ok: response.ok, contentType: response.headers.get("content-type"), width: image.naturalWidth, height: image.naturalHeight };
    } finally {
      URL.revokeObjectURL(url);
    }
  });
  expect(appleTouchIcon).toEqual({ ok: true, contentType: "image/png", width: 180, height: 180 });
  await expect(page.getByRole("button", { name: "ホーム", exact: true })).toContainText("aonote");
  await expect(page.getByLabel("ユーザー")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "ようこそ", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: "01-ようこそ.md", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "02-MCP連携.md", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "03-SQLite全文検索.md", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "04-Agent Skill.md", exact: true })).toBeVisible();
  await expect(page.getByLabel("Markdownプレビュー")).toBeVisible();
  await expect(page.locator(".breadcrumb")).toContainText("01-ようこそ.md");
  await expect(page.getByRole("button", { name: "01-ようこそ.md", exact: true })).toHaveClass(/selected/);
  await page.getByRole("button", { name: "新規ノート" }).click();
  await expect(page.locator(".new-note-dialog select option:checked")).toHaveText("ようこそ");
  await page.getByRole("button", { name: "キャンセル" }).click();
  await page.getByRole("button", { name: "新規フォルダ" }).click();
  await expect(page.locator(".new-note-dialog select option:checked")).toHaveText("ようこそ");
  await page.getByRole("button", { name: "キャンセル" }).click();
  await page.screenshot({ path: `${screenshotDir}/aonote-initial-welcome.png`, fullPage: false });
  await page.getByRole("button", { name: "03-SQLite全文検索.md", exact: true }).click();
  await expect(page.getByLabel("Markdownプレビュー")).toContainText("aonoteの検索はSQLite FTS5を利用します。");
  await expect(page.getByLabel("Markdownプレビュー")).not.toContainText("Embeddingモデルを使わず");
  await page.screenshot({ path: `${screenshotDir}/aonote-initial-data.png`, fullPage: false });
  await page.getByRole("button", { name: "04-Agent Skill.md", exact: true }).click();
  await expect(page.getByLabel("Markdownプレビュー")).toContainText("aonote — Agent Skill");
  await expect(page.getByLabel("Markdownプレビュー")).toContainText("name: aonote-workspace");
  await page.screenshot({ path: `${screenshotDir}/aonote-agent-skill.png`, fullPage: false });
  await expect(page.getByLabel("Markdownエディタ")).toHaveCount(0);
  await expect(page.getByText("作成者", { exact: true })).toBeVisible();
  await expect(page.getByText("管理者", { exact: true }).first()).toBeVisible();
  const filenameBox = await page.locator(".breadcrumb strong").boundingBox();
  const copyButtonBox = await page.getByRole("button", { name: "パスをコピー", exact: true }).boundingBox();
  expect(filenameBox).not.toBeNull();
  expect(copyButtonBox).not.toBeNull();
  expect(copyButtonBox!.x - (filenameBox!.x + filenameBox!.width)).toBeLessThanOrEqual(8);
  await page.locator('button[title="分割"]').click();
  await expect(page.getByLabel("Markdownエディタ")).toBeVisible();

  const createFolder = async (name: string, parent?: string) => {
    await page.getByRole("button", { name: "新規フォルダ" }).click();
    const dialog = page.locator(".new-note-dialog");
    await expect(dialog.getByRole("heading", { name: "新しいフォルダ" })).toBeVisible();
    await dialog.getByLabel("フォルダ名", { exact: true }).fill(name);
    if (parent) await selectOptionContaining(page, ".new-note-dialog select", parent);
    else await dialog.getByLabel("作成先").selectOption("");
    await dialog.getByRole("button", { name: "作成", exact: true }).click();
    await expect(dialog).toBeHidden();
  };

  await createFolder(rootName);
  await createFolder(secondName, rootName);
  await createFolder(thirdName, secondName);

  const rootButton = page.getByRole("button", { name: rootName, exact: true });
  await rootButton.click();
  const secondButton = page.getByRole("button", { name: secondName, exact: true });
  await secondButton.click();
  await expect(secondButton.locator("..")).toHaveClass(/selected/);

  await page.getByRole("button", { name: "新規ノート" }).click();
  await expect(page.locator(".new-note-dialog select option:checked")).toHaveText(secondName);
  await page.screenshot({ path: `${screenshotDir}/aonote-selected-folder-new-note.png`, fullPage: false });
  await page.getByRole("button", { name: "キャンセル" }).click();

  await page.getByRole("button", { name: "新規フォルダ" }).click();
  await expect(page.locator(".new-note-dialog select option:checked")).toHaveText(secondName);
  await page.screenshot({ path: `${screenshotDir}/aonote-selected-folder-new-folder.png`, fullPage: false });
  await page.getByRole("button", { name: "キャンセル" }).click();

  const thirdButton = page.getByRole("button", { name: thirdName, exact: true });
  await thirdButton.click();
  await expect(thirdButton.locator("..")).toHaveClass(/selected/);

  await page.getByRole("button", { name: "新規フォルダ" }).click();
  await expect(page.locator(".new-note-dialog select option").filter({ hasText: thirdName })).toHaveCount(0);
  await expect(page.locator(".new-note-dialog select option:checked")).toHaveText("ワークスペース直下");
  await page.getByRole("button", { name: "キャンセル" }).click();

  await page.getByRole("button", { name: "新規ノート" }).click();
  const noteDialog = page.locator(".new-note-dialog");
  await expect(noteDialog.locator("select option:checked")).toHaveText(thirdName);
  await noteDialog.getByLabel("ファイル名").fill(`${noteBase}.md`);
  await noteDialog.getByRole("button", { name: "作成", exact: true }).click();
  await expect(noteDialog).toBeHidden();
  await expect(page.getByLabel("Markdown本文")).toHaveValue(new RegExp(noteBase));

  await expect(rootButton).toHaveAttribute("aria-expanded", "true");
  await rootButton.click();
  await expect(rootButton).toHaveAttribute("aria-expanded", "false");

  await page.getByRole("button", { name: "ノートを検索" }).click();
  await page.getByPlaceholder("タイトルと本文を検索…").fill(noteBase);
  await page.locator(".search-results").getByRole("button", { name: new RegExp(noteBase) }).click();
  await expect(rootButton).toHaveAttribute("aria-expanded", "true");
  await expect(secondButton).toHaveAttribute("aria-expanded", "true");
  await expect(thirdButton).toHaveAttribute("aria-expanded", "true");

  await rootButton.click();
  await page.getByRole("button", { name: "最近のノート", exact: true }).click();
  await page.locator(".recent-row").filter({ hasText: noteBase }).click();
  await expect(page.getByText("ワークスペース", { exact: true })).toBeVisible();
  await expect(rootButton).toHaveAttribute("aria-expanded", "true");

  await page.getByRole("button", { name: `「${secondName}」の名前を変更` }).click();
  const renameFolderDialog = page.locator(".new-note-dialog");
  await expect(renameFolderDialog.getByRole("heading", { name: "フォルダ名を変更" })).toBeVisible();
  await renameFolderDialog.getByLabel("フォルダ名").fill(renamedFolder);
  await renameFolderDialog.getByRole("button", { name: "変更を保存" }).click();
  await expect(renameFolderDialog).toBeHidden();
  await expect(page.locator(".breadcrumb")).toContainText(renamedFolder);
  const renamedFolderButton = page.getByRole("button", { name: renamedFolder, exact: true });
  await expect(renamedFolderButton).toBeVisible();

  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("未整理");
    await dialog.accept();
  });
  await page.getByRole("button", { name: `「${renamedFolder}」を削除` }).click();
  await expect(renamedFolderButton).toHaveCount(0);
  await expect(page.getByRole("button", { name: thirdName, exact: true })).toHaveCount(0);
  await expect(page.locator(".breadcrumb")).toContainText("未整理");
  await expect(page.getByLabel("Markdown本文")).toHaveValue(new RegExp(noteBase));
  await page.getByRole("button", { name: "新規ノート" }).click();
  await expect(page.locator(".new-note-dialog select option:checked")).toHaveText("未整理");
  await page.getByRole("button", { name: "キャンセル" }).click();
  await page.getByRole("button", { name: "新規フォルダ" }).click();
  await expect(page.locator(".new-note-dialog select option:checked")).toHaveText("ワークスペース直下");
  await page.getByRole("button", { name: "キャンセル" }).click();

  await page.getByRole("button", { name: "ノートの名前と保存先を変更" }).click();
  const organize = page.locator(".new-note-dialog");
  await organize.getByLabel("ファイル名").fill(renamed);
  await selectOptionContaining(page, ".new-note-dialog select", rootName);
  await organize.getByRole("button", { name: "変更を保存" }).click();
  await expect(organize).toBeHidden();
  await expect(page.locator(".breadcrumb")).toContainText(renamed);
  await expect(page.locator(".breadcrumb")).toContainText(rootName);
  await page.getByRole("button", { name: "パスをコピー", exact: true }).click();
  await expect(page.getByRole("button", { name: "パスをコピーしました" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${rootName}/${renamed}`);

  await page.evaluate(async ({ filename }) => {
    const tree = await fetch("/api/tree").then((response) => response.json());
    const notes = (nodes: any[]): any[] => nodes.flatMap((node) => [...node.notes, ...notes(node.folders)]);
    const summary = notes(tree).find((item) => item.filename === filename);
    const note = await fetch(`/api/notes/${summary.id}`).then((response) => response.json());
    await fetch(`/api/notes/${summary.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: `${note.content}\n外部更新-${filename}`, version: note.version }),
    });
  }, { filename: renamed });
  await page.getByRole("button", { name: "ツリーとノートを再読み込み" }).click();
  await expect(page.getByLabel("Markdown本文")).toHaveValue(new RegExp(`外部更新-${renamed}`));

  const sidebar = page.locator(".sidebar-shell");
  await expect(sidebar).toBeVisible();
  await page.getByRole("button", { name: "ワークスペースを隠す" }).click();
  await expect(sidebar).toBeHidden();
  await page.getByRole("button", { name: "ワークスペースを表示" }).click();
  await expect(sidebar).toBeVisible();

  await rootButton.hover();
  await page.screenshot({ path: `${screenshotDir}/aonote-desktop.png`, fullPage: false });
  expect(browserIssues).toEqual([]);
});

test("設定画面でライトとダークテーマを切り替えて保存できる", async ({ page }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page).toHaveTitle("aonote");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "設定", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(page.getByRole("heading", { name: "表示設定", exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: /ライト/ })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("radio", { name: /ダーク/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#071321");
  await expect(page.getByRole("radio", { name: /ダーク/ })).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("aonote:theme:v1"))).toBe("dark");
  await page.locator(".theme-option").first().evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  await page.screenshot({ path: `${screenshotDir}/aonote-settings-dark-desktop.png`, fullPage: false });

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByLabel("Markdownプレビュー")).toBeVisible();
  await expect.poll(() => page.getByLabel("Markdownプレビュー").evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(15, 32, 50)");
  await page.screenshot({ path: `${screenshotDir}/aonote-note-dark-desktop.png`, fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "ワークスペースを表示" }).click();
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(page.getByRole("heading", { name: "表示設定", exact: true })).toBeVisible();
  await expect(page.locator(".sidebar-shell")).not.toHaveClass(/mobile-open/);
  await expect.poll(async () => (await page.locator(".sidebar-shell").boundingBox())?.x ?? 0).toBeLessThan(-300);
  await page.screenshot({ path: `${screenshotDir}/aonote-settings-dark-mobile.png`, fullPage: false });

  await page.getByRole("radio", { name: /ライト/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#eef7ff");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("aonote:theme:v1"))).toBe("light");
  expect(browserIssues).toEqual([]);
});

test("設定画面で日本語と英語を切り替えて保存できる", async ({ page }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(page.getByRole("radio", { name: /日本語/ })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("radio", { name: /English/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "A Markdown workspace for you and AI");
  await expect(page.getByRole("heading", { name: "Display settings", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Search notes", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "New folder", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "New note", exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: /English/ })).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("aonote:locale:v1"))).toBe("en");
  await page.getByRole("button", { name: "New note", exact: true }).click();
  await expect(page.getByRole("heading", { name: "New note", exact: true })).toBeVisible();
  await expect(page.getByPlaceholder("New note.md")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.screenshot({ path: `${screenshotDir}/aonote-settings-english-desktop.png`, fullPage: false });

  // Returning visits without a tab session open the localized home page.
  await page.evaluate(() => sessionStorage.removeItem("aonote:workspace-session:v1"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible();
  const welcomeFolder = page.getByRole("button", { name: "Welcome", exact: true });
  if (await welcomeFolder.getAttribute("aria-expanded") !== "true") await welcomeFolder.click();
  await page.getByRole("button", { name: "01-Welcome.md", exact: true }).click();
  await expect(page.getByLabel("Markdown preview")).toBeVisible();
  await expect(page.locator(".breadcrumb")).toContainText("01-Welcome.md");
  await expect(page.getByRole("button", { name: "Welcome", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: "ようこそ", exact: true })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "01-Welcome.md", exact: true })).toHaveClass(/selected/);
  await page.screenshot({ path: `${screenshotDir}/aonote-initial-welcome-en.png`, fullPage: false });
  await expect(page.getByText("Created by", { exact: true })).toBeVisible();
  await expect(page.locator(".note-metadata").getByText("Administrator", { exact: true }).first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Show workspace" }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Display settings", exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: /English/ })).toHaveAttribute("aria-checked", "true");
  await expect.poll(async () => (await page.locator(".sidebar-shell").boundingBox())?.x ?? 0).toBeLessThan(-300);
  await page.getByRole("radio", { name: /English/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${screenshotDir}/aonote-settings-english-mobile.png`, fullPage: false });

  await page.getByRole("radio", { name: /日本語/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { name: "表示設定", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("aonote:locale:v1"))).toBe("ja");
  await page.evaluate(() => sessionStorage.removeItem("aonote:workspace-session:v1"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "ホーム", exact: true })).toBeVisible();
  expect(browserIssues).toEqual([]);
});

test("ワークスペースを名前順で表示する", async ({ page, request }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  const suffix = Date.now().toString().slice(-7);
  const rootNames = [`Sort-Z-${suffix}`, `Sort-b-${suffix}`, `Sort-A-${suffix}`];
  const childNames = [`Child-Z-${suffix}`, `Child-b-${suffix}`, `Child-A-${suffix}`];
  const noteNames = [`Note-Z-${suffix}.md`, `Note-b-${suffix}.md`, `Note-A-${suffix}.md`];

  const roots: Array<{ id: string }> = [];
  for (const name of rootNames) {
    const response = await request.post("/api/folders", { data: { name } });
    expect(response.ok()).toBeTruthy();
    roots.push(await response.json());
  }
  const alphaRoot = roots[2];
  for (const name of childNames) {
    const response = await request.post("/api/folders", { data: { name, parent_id: alphaRoot.id } });
    expect(response.ok()).toBeTruthy();
  }
  for (const filename of noteNames) {
    const response = await request.post("/api/notes", { data: { filename, folder_id: alphaRoot.id } });
    expect(response.ok()).toBeTruthy();
  }
  const unfiled = await request.post("/api/notes", { data: { filename: `Unfiled-${suffix}.md` } });
  expect(unfiled.ok()).toBeTruthy();

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page).toHaveTitle("aonote");
  const rootLabels = page.locator(".tree-scroll > .folder-group > .tree-row.folder-row .folder-toggle > span");
  await expect(rootLabels.first()).toHaveText("未整理");
  const sortedRoots = (await rootLabels.allTextContents()).filter((name) => name.startsWith("Sort-") && name.endsWith(suffix));
  expect(sortedRoots).toEqual([rootNames[2], rootNames[1], rootNames[0]]);

  const alphaButton = page.getByRole("button", { name: rootNames[2], exact: true });
  await alphaButton.click();
  const alphaGroup = alphaButton.locator("../..");
  const childLabels = alphaGroup.locator(":scope > .tree-children > .folder-group > .tree-row.folder-row .folder-toggle > span");
  await expect(childLabels).toHaveCount(3);
  expect(await childLabels.allTextContents()).toEqual([childNames[2], childNames[1], childNames[0]]);
  const noteLabels = alphaGroup.locator(":scope > .tree-children > .note-row > span");
  await expect(noteLabels).toHaveCount(3);
  expect(await noteLabels.allTextContents()).toEqual([noteNames[2], noteNames[1], noteNames[0]]);
  const childFolderIcon = await alphaGroup.locator(":scope > .tree-children > .folder-group").first().locator(":scope > .folder-row .folder-toggle > svg").nth(1).boundingBox();
  const directNoteIcon = await alphaGroup.locator(":scope > .tree-children > .note-row > svg").first().boundingBox();
  expect(childFolderIcon).not.toBeNull();
  expect(directNoteIcon).not.toBeNull();
  expect(Math.abs(childFolderIcon!.x - directNoteIcon!.x)).toBeLessThanOrEqual(1);
  const directClasses = await alphaGroup.locator(":scope > .tree-children > *").evaluateAll(
    (elements) => elements.map((element) => element.className),
  );
  expect(directClasses.slice(0, 3).every((value) => value.includes("folder-group"))).toBeTruthy();
  expect(directClasses.slice(3).every((value) => value.includes("note-row"))).toBeTruthy();
  await page.screenshot({ path: `${screenshotDir}/aonote-name-sort.png`, fullPage: false });
  expect(browserIssues).toEqual([]);
});

test("削除済みノートをゴミ箱で閲覧・復元・完全削除できる", async ({ page, request }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  const suffix = Date.now().toString().slice(-7);
  const folderName = `Trash-${suffix}`;
  const noteName = `復元テスト-${suffix}.md`;
  const purgeName = `完全削除-${suffix}.md`;
  const folderResponse = await request.post("/api/folders", { data: { name: folderName, parent_id: null } });
  expect(folderResponse.ok()).toBeTruthy();
  const folder = await folderResponse.json();
  for (const filename of [noteName, purgeName]) {
    const created = await request.post("/api/notes", { data: { filename, folder_id: folder.id, content: `# ${filename}\n\nゴミ箱で読み取る本文` } });
    expect(created.ok()).toBeTruthy();
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const deleteFromSearch = async (filename: string) => {
    await page.getByRole("button", { name: "ノートを検索" }).click();
    await page.getByPlaceholder("タイトルと本文を検索…").fill(filename);
    await page.locator(".search-results").getByRole("button", { name: new RegExp(filename.replace(".md", "")) }).click();
    await expect(page.locator(".breadcrumb")).toContainText(filename);
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "ノートを削除" }).click();
  };

  await deleteFromSearch(noteName);
  await page.getByRole("button", { name: "ゴミ箱", exact: true }).click();
  await expect(page.getByText("ゴミ箱は空です")).toHaveCount(0);
  const purgeControls = page.locator(".trash-purge-controls");
  await expect(purgeControls).toContainText("日以上前に削除したノート");
  const purgeDaysBox = await purgeControls.getByLabel("完全削除する経過日数").boundingBox();
  expect(purgeDaysBox).not.toBeNull();
  expect(Math.round(purgeDaysBox!.width)).toBe(52);
  const trashRow = page.locator(".trash-row").filter({ hasText: noteName });
  await expect(trashRow).toContainText(`${folderName}/${noteName}`);
  await trashRow.click();
  await expect(page.getByText("読み取り専用", { exact: true }).first()).toBeVisible();
  await expect(page.getByLabel("Markdownプレビュー")).toContainText("ゴミ箱で読み取る本文");
  await expect(page.getByLabel("Markdownエディタ")).toHaveCount(0);
  await expect(page.locator(".view-switch")).toHaveCount(0);
  await page.screenshot({ path: `${screenshotDir}/aonote-trash-preview.png`, fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await page.locator(".sidebar-shell").boundingBox())?.x ?? 0).toBeLessThan(-300);
  const mobileRestore = page.getByRole("button", { name: "元に戻す" });
  await expect(mobileRestore).toBeVisible();
  const restoreBox = await mobileRestore.boundingBox();
  const mobileOutlineBox = await page.getByRole("button", { name: "目次を表示" }).boundingBox();
  expect(restoreBox).not.toBeNull();
  expect(mobileOutlineBox).not.toBeNull();
  expect(restoreBox!.x + restoreBox!.width).toBeLessThanOrEqual(390);
  expect(mobileOutlineBox!.x + mobileOutlineBox!.width).toBeLessThanOrEqual(390);
  await expect(page.getByLabel("Markdownプレビュー")).toBeVisible();
  await page.screenshot({ path: `${screenshotDir}/aonote-trash-mobile.png`, fullPage: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "元に戻す" }).click();
  await expect(page.locator(".breadcrumb")).toContainText(`${folderName}`);
  await expect(page.locator(".breadcrumb")).toContainText(noteName);
  await expect(page.locator(".trash-row").filter({ hasText: noteName })).toHaveCount(0);

  await deleteFromSearch(purgeName);
  await page.getByRole("button", { name: "ゴミ箱", exact: true }).click();
  await expect(page.locator(".trash-row").filter({ hasText: purgeName })).toBeVisible();
  await page.getByLabel("完全削除する経過日数").fill("0");
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("取り消せません");
    await dialog.accept();
  });
  await page.getByRole("button", { name: "完全削除", exact: true }).click();
  await expect(page.locator(".trash-row").filter({ hasText: purgeName })).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("件を完全に削除しました");
  expect(browserIssues).toEqual([]);
});

test("PCの目次を240pxで開閉し見出しへ移動できる", async ({ page, request }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  const suffix = Date.now().toString().slice(-7);
  const filename = `目次移動-${suffix}.md`;
  const content = `# 目次移動テスト\n\n${"前置きの本文です。\n\n".repeat(45)}## 対象見出し\n\nここへ移動します。`;
  const created = await request.post("/api/notes", { data: { filename, folder_id: null, content } });
  expect(created.ok()).toBeTruthy();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "ノートを検索" }).click();
  await page.getByPlaceholder("タイトルと本文を検索…").fill(filename);
  await page.locator(".search-results").getByRole("button", { name: /目次移動/ }).click();

  const outline = page.getByLabel("ノートの目次と情報");
  await expect(outline).toBeVisible();
  const outlineBox = await outline.boundingBox();
  expect(outlineBox).not.toBeNull();
  expect(Math.round(outlineBox!.width)).toBe(240);
  await page.getByRole("button", { name: "目次を閉じる" }).click();
  await expect(outline).toBeHidden();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("aonote:outline-visible:v1"))).toBe("false");
  await page.reload();
  await expect(outline).toBeHidden();
  await page.getByRole("button", { name: "目次を表示" }).click();
  await expect(outline).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("aonote:outline-visible:v1"))).toBe("true");
  await page.getByRole("button", { name: "ノートを検索" }).click();
  await page.getByPlaceholder("タイトルと本文を検索…").fill(filename);
  await page.locator(".search-results").getByRole("button", { name: /目次移動/ }).click();

  const preview = page.getByLabel("Markdownプレビュー");
  const target = preview.getByRole("heading", { name: "対象見出し" });
  await expect(target).toHaveAttribute("id", "note-heading-1");
  await outline.getByRole("link", { name: "対象見出し" }).click();
  await expect.poll(() => preview.evaluate((element) => element.scrollTop)).toBeGreaterThan(500);
  const targetBox = await target.boundingBox();
  const previewBox = await preview.boundingBox();
  expect(targetBox).not.toBeNull();
  expect(previewBox).not.toBeNull();
  expect(targetBox!.y).toBeGreaterThanOrEqual(previewBox!.y);
  expect(targetBox!.y).toBeLessThan(previewBox!.y + previewBox!.height);
  await page.screenshot({ path: `${screenshotDir}/aonote-outline-heading-navigation.png`, fullPage: false });
  expect(browserIssues).toEqual([]);
});

test("初期プレビューで表示名だけを表示し接続元はツールチップに出す", async ({ page }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  await page.route("**/api/notes/*", async (route) => {
    if (route.request().method() !== "GET") { await route.continue(); return; }
    const response = await route.fetch();
    const note = await response.json();
    note.created_by = "レビュー担当";
    note.created_via = "ChatGPT";
    note.updated_by = "レビュー担当";
    note.updated_via = "ChatGPT";
    await route.fulfill({ response, json: note });
  });

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByLabel("Markdownプレビュー")).toBeVisible();
  await expect(page.getByLabel("Markdownエディタ")).toHaveCount(0);
  const actor = page.locator(".actor-name").first();
  await expect(actor).toHaveText("レビュー担当");
  await expect(page.getByText("ChatGPT経由", { exact: true })).toHaveCount(0);
  await actor.hover();
  await expect.poll(() => actor.evaluate((element) => getComputedStyle(element, "::after").opacity)).toBe("1");
  await expect.poll(() => actor.evaluate((element) => getComputedStyle(element, "::after").content)).toContain("ChatGPT経由");
  await actor.focus();
  await expect(actor).toBeFocused();
  await page.screenshot({ path: `${screenshotDir}/aonote-author-tooltip.png`, fullPage: false });
  expect(browserIssues).toEqual([]);
});

test("ノート本文のWikiリンクから対象ノートを開ける", async ({ page }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page).toHaveTitle("aonote");
  await expect(page.locator(".breadcrumb")).toContainText("01-ようこそ.md");

  const preview = page.getByLabel("Markdownプレビュー");
  const mcpLink = preview.getByRole("link", { name: "MCP連携", exact: true });
  await expect(mcpLink).toBeVisible();
  await mcpLink.click();

  await expect(page.locator(".breadcrumb")).toContainText("02-MCP連携.md");
  await expect(page.getByRole("button", { name: "02-MCP連携.md", exact: true })).toHaveClass(/selected/);
  await expect(preview).toContainText("MCP連携のセットアップ");
  await page.screenshot({ path: `${screenshotDir}/aonote-wikilink-navigation.png`, fullPage: false });
  expect(browserIssues).toEqual([]);
});

test("Markdown AlertsとMermaidをプレビューできる", async ({ page, request }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  const suffix = Date.now().toString().slice(-7);
  const title = `Markdown拡張-${suffix}`;
  const content = `# ${title}

> [!NOTE]
> 補足情報です。

> [!TIP]
> 便利なヒントです。

> [!IMPORTANT]
> 必ず確認してください。

> [!WARNING]
> 操作前の警告です。

> [!CAUTION]
> データに注意してください。

> 通常の引用です。

\`\`\`mermaid
flowchart LR
  A[ノート] --> B{確認}
  B -->|OK| C[保存]
\`\`\`
`;
  const created = await request.post("/api/notes", { data: { filename: `${title}.md`, content, folder_id: null } });
  expect(created.ok()).toBeTruthy();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "ノートを検索" }).click();
  await page.getByPlaceholder("タイトルと本文を検索…").fill(title);
  await page.locator(".search-results").getByRole("button", { name: new RegExp(title) }).click();

  const preview = page.getByLabel("Markdownプレビュー");
  await expect(preview.locator(".markdown-alert-note")).toContainText("補足情報です");
  await expect(preview.locator(".markdown-alert-tip")).toContainText("便利なヒントです");
  await expect(preview.locator(".markdown-alert-important")).toContainText("必ず確認してください");
  await expect(preview.locator(".markdown-alert-warning")).toContainText("操作前の警告です");
  await expect(preview.locator(".markdown-alert-caution")).toContainText("データに注意してください");
  await expect(preview.locator("blockquote:not(.markdown-alert)")).toContainText("通常の引用です");
  const diagram = preview.getByLabel("Mermaid図");
  await expect(diagram.locator("svg")).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `${screenshotDir}/aonote-markdown-alerts.png`, fullPage: false });

  await page.setViewportSize({ width: 1674, height: 868 });
  await page.getByRole("button", { name: "ワークスペースを隠す" }).click();
  const headingBox = await preview.locator("h1").boundingBox();
  const alertBox = await preview.locator(".markdown-alert-important").boundingBox();
  const previewDiagramBox = await diagram.boundingBox();
  const previewSvgBox = await diagram.locator("svg").boundingBox();
  expect(headingBox).not.toBeNull();
  expect(alertBox).not.toBeNull();
  expect(previewDiagramBox).not.toBeNull();
  expect(previewSvgBox).not.toBeNull();
  expect(Math.abs(headingBox!.x - alertBox!.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(previewDiagramBox!.x - alertBox!.x)).toBeLessThanOrEqual(2);
  expect(previewDiagramBox!.width).toBeGreaterThan(alertBox!.width + 200);
  expect(previewSvgBox!.width).toBeGreaterThan(alertBox!.width);
  await diagram.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${screenshotDir}/aonote-mermaid-preview-wide.png`, fullPage: false });

  await page.locator('button[title="分割"]').click();
  await expect(page.getByLabel("Markdownエディタ")).toBeVisible();
  await expect(diagram.locator("svg")).toBeVisible({ timeout: 15_000 });
  const splitDiagramBox = await diagram.boundingBox();
  expect(splitDiagramBox).not.toBeNull();
  expect(splitDiagramBox!.width).toBeLessThan(previewDiagramBox!.width);
  await page.locator('button[title="プレビュー"]').click();
  await expect(page.getByLabel("Markdownエディタ")).toHaveCount(0);
  await expect(diagram.locator("svg")).toBeVisible({ timeout: 15_000 });

  await page.setViewportSize({ width: 390, height: 844 });
  const breadcrumbBox = await page.locator(".breadcrumb").boundingBox();
  expect(breadcrumbBox).not.toBeNull();
  expect(breadcrumbBox!.height).toBeLessThanOrEqual(24);
  await diagram.scrollIntoViewIfNeeded();
  const diagramBox = await diagram.boundingBox();
  const svgBox = await diagram.locator("svg").boundingBox();
  expect(diagramBox).not.toBeNull();
  expect(svgBox).not.toBeNull();
  expect(svgBox!.width).toBeLessThanOrEqual(diagramBox!.width);
  await page.screenshot({ path: `${screenshotDir}/aonote-mermaid-mobile.png`, fullPage: false });
  expect(browserIssues).toEqual([]);
});

test("モバイルのハンバーガーメニューでワークスペースを開閉できる", async ({ page }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const sidebar = page.locator(".sidebar-shell");
  await expect(sidebar).not.toHaveClass(/mobile-open/);
  await page.getByRole("button", { name: "ワークスペースを表示" }).click();
  await expect(sidebar).toHaveClass(/mobile-open/);
  await expect(page.getByRole("button", { name: "サイドバーを閉じる" })).toBeVisible();
  await page.getByRole("button", { name: "ワークスペースを隠す" }).click();
  await expect(sidebar).not.toHaveClass(/mobile-open/);
  const outline = page.getByLabel("ノートの目次と情報");
  await expect(outline).toBeHidden();
  await page.getByRole("button", { name: "目次を表示" }).click();
  await expect(outline).toBeVisible();
  await expect(outline.getByText("作成者", { exact: true })).toBeVisible();
  await expect(outline.getByRole("button", { name: "目次を閉じる" })).toBeFocused();
  await page.screenshot({ path: `${screenshotDir}/aonote-mobile-outline.png`, fullPage: false });
  await outline.getByRole("button", { name: "目次を閉じる" }).click();
  await expect(outline).toBeHidden();
  expect(browserIssues).toEqual([]);
});

test("iPad幅でも右上から目次を開閉できる", async ({ page }) => {
  const browserIssues: string[] = [];
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) browserIssues.push(`${message.type()}: ${message.text()}`); });
  page.on("pageerror", (error) => browserIssues.push(`pageerror: ${error.message}`));
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  const outline = page.getByLabel("ノートの目次と情報");
  const outlineToggle = page.getByRole("button", { name: "目次を表示" });
  await expect(outlineToggle).toBeVisible();
  await expect(outline).toBeHidden();
  await outlineToggle.click();
  await expect(outline).toBeVisible();
  await page.screenshot({ path: `${screenshotDir}/aonote-ipad-outline.png`, fullPage: false });
  await outline.getByRole("button", { name: "目次を閉じる" }).click();
  await expect(outline).toBeHidden();
  expect(browserIssues).toEqual([]);
});
