import { test, expect } from "@playwright/test";
test("partida", async ({ page }, info) => {
  page.on("pageerror", console.error);
  await page.goto("/");
  await page.getByText("Batalla rápida").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "/tmp/" + info.project.name + ".png" });
  await page.getByText("Batalla rápida").click();
  await page.getByText("¡A luchar!").click();
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 12000 });
  const box = (await canvas.boundingBox())!;
  const card = page.getByRole("button", { name: "Cerdo ibérico" });
  if (info.project.name === "mobile") {
    await card.tap();
    await page.touchscreen.tap(
      box.x + box.width * 0.25,
      box.y + box.height * 0.6,
    );
  } else
    await card.dragTo(canvas.locator(".."), {
      targetPosition: { x: box.width * 0.25, y: box.height * 0.6 },
    });
  await expect(card).toHaveCount(0);
  await page.waitForTimeout(900);
  await page.screenshot({ path: "/tmp/" + info.project.name + "game.png" });
  await page.getByLabel("Pausa").click();
  await page.getByText("Abandonar").click();
  await page.getByLabel("Cerrar").click();
  await page.getByText("Mi mazo").click();
  await expect(page.getByText(/Coste medio/)).toBeVisible();
});
test("entrenamiento sin conexión y colección", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByText("Entrenamiento").click();
  await page.getByText("Editar mazo de práctica").click();
  await page.getByText("Hechizos").click();
  await page.getByText("Tormenta del Jerte").click();
  await page.getByText("Añadir al mazo").click();
  await page.getByText("Cerdo ibérico").click();
  await page.getByLabel("Cerrar").click();
  await page.getByText("¡A luchar!").click();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tormenta del Jerte" }),
  ).toBeVisible();
});
