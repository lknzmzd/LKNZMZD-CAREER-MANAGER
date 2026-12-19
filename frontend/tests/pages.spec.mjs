import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const btn = (page, name) => page.getByRole("button", { name, exact: true });
const nav = (page, name) => page.getByRole("link", { name, exact: true });
const field = (page, name) => page.getByLabel(name, { exact: true });
const title = (page, name) => page.getByRole("heading", { name, exact: true });
const submit = async (page, action) => {
  await btn(page, action).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
async function createProfile(page, name = "Test Engineer") {
  await btn(page, "Create profile").click();
  await field(page, "Name").fill(name);
  await field(page, "Professional headline").fill("Controls engineer");
  await submit(page, "Save profile");
  await expect(title(page, name)).toBeVisible();
}

test("static app stays local, example is isolated and profile persists", async ({ page, browser }) => {
  const unexpected = [];
  page.on("pageerror", e => unexpected.push(e.message));
  page.on("console", m => { if (m.type() === "error") unexpected.push(m.text()); });
  page.on("request", r => {
    if (!r.url().startsWith("http://127.0.0.1:4180/") || r.url().includes("/api/") || r.method() !== "GET")
      unexpected.push(r.url());
  });
  const response = await page.goto("/");
  expect(response.headers()["content-security-policy"]).toContain("connect-src 'none'");
  await btn(page, "View example").click();
  await expect(title(page, "Alex Morgan")).toBeVisible();
  await expect(btn(page, "Add record")).toHaveCount(0);
  await btn(page, "Exit example").click();
  await createProfile(page);
  await page.reload();
  await expect(title(page, "Test Engineer")).toBeVisible();
  await btn(page, "Edit profile").click();
  await field(page, "Name").fill("New name");
  await submit(page, "Save profile");
  await nav(page, "User guide").click();
  await page.getByText("Explore a read-only example").click();
  await btn(page, "Exit example").click();
  await expect(title(page, "New name")).toBeVisible();
  const visitor = await browser.newPage();
  await visitor.goto("http://127.0.0.1:4180/");
  await expect(btn(visitor, "Create profile")).toBeVisible();
  await expect(visitor.getByText("New name")).toHaveCount(0);
  await visitor.close();
  await btn(page, "View profile").click();
  await btn(page, "Remove profile details").click();
  await submit(page, "Remove details");
  await expect(btn(page, "Create profile")).toBeVisible();
  expect(unexpected).toEqual([]);
});

test("create all record types, validate evidence, edit, search and enforce project links", async ({ page }) => {
  await page.goto("/");
  await createProfile(page);
  await btn(page, "Add record").click();
  await btn(page, "Projects").click();
  await field(page, "Project name").fill("Telemetry");
  await field(page, "Evidence link").fill("http://example.org/");
  await btn(page, "Save project").click();
  await expect(page.getByRole("alert")).toContainText("HTTPS");
  await field(page, "Evidence link").fill("https://example.org/release");
  await submit(page, "Save project");
  await expect(page.getByRole("link", { name: "example.org" })).toHaveAttribute("rel", "noopener noreferrer");
  await nav(page, "Achievements").click();
  await btn(page, "Add achievement").click();
  await field(page, "Achievement title").fill("Less downtime");
  await field(page, "Result and impact").fill("25 minutes saved");
  await field(page, "Evidence note").fill("Sample evidence");
  await page.getByRole("combobox", { name: "Linked project", exact: true }).selectOption({ label: "Telemetry" });
  await submit(page, "Save achievement");
  await expect(page.getByText("1 of 1 with a link or note")).toBeVisible();
  await nav(page, "Projects").click();
  await btn(page, "Delete Telemetry").click();
  await expect(title(page, "Project is in use")).toBeVisible();
  await btn(page, "Close").click();
  await nav(page, "Experience").click();
  await btn(page, "Add experience").click();
  await field(page, "Job title").fill("Technician");
  await field(page, "Employer").fill("Example company");
  await field(page, "Start month").fill("2022-08");
  await page.locator('[name="end"]').fill("2022-01");
  await btn(page, "Save experience").click();
  await expect(page.getByRole("alert")).toContainText("on or after");
  await page.locator('[name="end"]').fill("2023-01");
  await submit(page, "Save experience");
  for (const [section, kind, key, value, org] of [
    ["Education", "education", "Degree or qualification", "BEng", "Institution"],
    ["Certifications", "certification", "Certification name", "Example course", "Issuer"],
    ["Skills", "skill", "Skill name", "Python"],
    ["Career goals", "goal", "Goal or target position", "Team lead"],
  ]) {
    await nav(page, section).click();
    await btn(page, "Add " + kind).click();
    await field(page, key).fill(value);
    if (org) await field(page, org).fill("Example Institute");
    if (kind === "skill") await page.getByRole("combobox", { name: "Proficiency", exact: true }).selectOption("Advanced");
    if (kind === "goal") await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("In progress");
    await submit(page, "Save " + kind);
    await expect(title(page, value)).toBeVisible();
  }
  await nav(page, "Overview").click();
  await expect(title(page, "Recent records")).toBeVisible();
  await expect(title(page, "Team lead")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByRole("searchbox").fill("evidence");
  await page.getByRole("button", { name: /Less downtime/ }).click();
  await page.getByRole("combobox", { name: "Linked project", exact: true }).selectOption("");
  await field(page, "Achievement title").fill("Fewer outages");
  await submit(page, "Save achievement");
  await nav(page, "Projects").click();
  await btn(page, "Delete Telemetry").click();
  await submit(page, "Delete record");
  await page.reload();
  await expect(title(page, "No projects yet")).toBeVisible();
  await nav(page, "Achievements").click();
  await expect(title(page, "Fewer outages")).toBeVisible();
});

test("backup, invalid input, confirmed erase, restore and cancellation", async ({ page }) => {
  await page.goto("/");
  await createProfile(page);
  await btn(page, "This browser").click();
  const pending = page.waitForEvent("download");
  await btn(page, "Export JSON").click();
  const download = await pending;
  const bytes = await readFile(await download.path());
  expect(JSON.parse(bytes).profile.name).toBe("Test Engineer");
  const select = buffer => page.locator('input[type="file"]').setInputFiles({ name: "backup.json", mimeType: "application/json", buffer });
  await select(Buffer.from('{"schemaVersion":8}'));
  await expect(page.getByRole("alert")).toHaveText(/Invalid career/);
  await expect(page.getByText("1 profile · 0 records")).toBeVisible();
  await btn(page, "Delete all data").click();
  await expect(btn(page, "Delete permanently")).toBeDisabled();
  await field(page, "Type DELETE to confirm").fill("DELETE");
  await submit(page, "Delete permanently");
  await page.reload();
  await expect(btn(page, "Create profile")).toBeVisible();
  await btn(page, "This browser").click();
  await select(bytes);
  await btn(page, "Cancel").click();
  await expect(btn(page, "Export JSON")).toBeDisabled();
  await select(bytes);
  await submit(page, "Replace workspace");
  await expect(title(page, "Test Engineer")).toBeVisible();
});

test("stale browser tab cannot overwrite the latest profile", async ({ page, context }) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await btn(other, "Create profile").click();
  await field(other, "Name").fill("Older edit");
  await createProfile(page);
  await btn(other, "Save profile").click();
  await expect(other.getByRole("alert")).toContainText("newer version");
  await other.reload();
  await expect(title(other, "Test Engineer")).toBeVisible();
});

test("unavailable storage is reported, without fake saves", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined }));
  await page.goto("/");
  await expect(title(page, "Workspace unavailable")).toBeVisible();
  await expect(btn(page, "Retry")).toBeVisible();
  await expect(btn(page, "Add record")).toHaveCount(0);
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test("layout and navigation at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(title(page, "Career overview")).toBeVisible();
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await fits();
    if (width <= 960) await btn(page, "Open menu").click();
    await nav(page, "Skills").click();
    await btn(page, "Add skill").click();
    await field(page, "Skill name").fill("LongName".repeat(18));
    await submit(page, "Save skill");
    await fits();
    await btn(page, "Search records").click();
    await expect(page.getByRole("searchbox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}
