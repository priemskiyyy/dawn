import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const complaints: string[] = [];

const collectComplaints = (page: Page) => {
  page.on("pageerror", (error) => complaints.push(String(error)));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) {
      complaints.push(message.text());
    }
  });
};

test.beforeEach(({ page }) => {
  complaints.length = 0;
  collectComplaints(page);
});

const read = (page: Page) =>
  page.evaluate(() => structuredClone(window.world.renders));

test("a page of a server has the content, wakes up without a warning, and shows no splash", async ({
  page,
  request,
}) => {
  const html = await (await request.get("/from-server")).text();

  expect(html).toMatch(/HOME<!-- --> <!-- -->light/);
  expect(html).not.toMatch(/splash/i);

  await page.goto("/from-server");
  await page.getByRole("button", { name: "Dark" }).click();
  await expect(page.getByRole("heading")).toHaveText("HOME dark");
  expect(await read(page)).toMatchObject({ splash: 0 });
  expect(complaints).toEqual([]);
});

test("what started before React shows no splash at all, and React does not start it again", async ({
  page,
}) => {
  await page.goto("/early");
  await expect(page.getByRole("heading")).toHaveText("HOME light");
  expect(await read(page)).toMatchObject({ splash: 0 });
  expect(await page.evaluate(() => window.world.starts)).toEqual({
    content: 1,
    offers: 1,
  });
  expect(complaints).toEqual([]);
});

test("the splash and what failed have every provider, and the providers never start over", async ({
  page,
}) => {
  await page.goto("/?content=gone");
  await expect(page.getByRole("status")).toHaveText("SPLASH light");
  await page.getByRole("button", { name: "Dark" }).click();
  await expect(page.getByRole("alert")).toContainText("NO CONTENT dark");
  // React does an effect twice in StrictMode, and an app starts once.
  expect(await page.evaluate(() => window.world.starts.content)).toBe(1);

  await page.getByRole("button", { name: "Why" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Error: The content is gone.",
  );

  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("status")).toHaveText("SPLASH dark");
  await expect(page.getByRole("alert")).toContainText("NO CONTENT dark");

  await page.evaluate(() => {
    window.world.content = "there";
  });
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("heading")).toHaveText("HOME dark");
  expect(await page.evaluate(() => window.world.starts.content)).toBe(3);
  expect(await page.evaluate(() => window.world.themes)).toBe(2);
  expect(complaints).toEqual([]);
});

test("nobody looks at a splash for ever when a server never answers", async ({
  page,
}) => {
  await page.goto("/?content=hangs");
  await expect(page.getByRole("status")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("NO CONTENT", {
    timeout: 1_500,
  });
  await page.getByRole("button", { name: "Why" }).click();
  await expect(page.getByRole("alert")).toContainText(
    '"content" took longer than 300 ms',
  );
  expect(complaints).toEqual([]);
});

test("what is optional comes when the network is back, and nothing renders for it", async ({
  page,
}) => {
  await page.route("/offers.json", (route) => route.abort());
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Without offers" }),
  ).toBeVisible();

  const before = await read(page);

  await page.unroute("/offers.json");
  await page.getByRole("button", { name: "Without offers" }).click();
  await expect(
    page.getByRole("button", { name: "Without nothing" }),
  ).toBeVisible();
  expect(await read(page)).toEqual(before);
  expect(await page.evaluate(() => window.world.starts)).toEqual({
    content: 1,
    offers: 2,
  });
  // The browser itself may say that a request failed, and each of them in words of its own.
  expect(
    complaints.filter((one) => !/load resource|offers\.json/i.test(one)),
  ).toEqual([]);
});

test("what belongs to an account follows it, and the end of the app is no sign out", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();

  const said = () => page.evaluate(() => window.world.said);

  for (const user of ["bob", "?", ""]) {
    await page.evaluate((name) => {
      window.world.signIn(name);
    }, user);
  }

  await expect
    .poll(said)
    .toEqual([
      "ada in",
      "ada out",
      "ada left",
      "bob in",
      "bob out",
      "bob left",
    ]);

  await page.evaluate(() => {
    window.world.signIn("cleo");
  });
  await expect.poll(async () => (await said()).at(-1)).toBe("cleo in");

  const problems = await page.evaluate(() => window.app.dispose());

  expect(problems).toEqual([]);
  expect((await said()).slice(-2)).toEqual(["cleo in", "cleo out"]);
  await expect(page.getByRole("status")).toBeVisible();
  expect(complaints).toEqual([]);
});
