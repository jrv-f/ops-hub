import { test, expect, Page } from "@playwright/test";

function currentMonthStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function attachErrorMonitors(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    assertClean: () => {
      expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toEqual([]);
      expect(serverErrors, `HTTP 5xx responses: ${serverErrors.join("; ")}`).toEqual([]);
    },
  };
}

test.describe("Ops Hub: flujo completo", () => {
  test("1. Dashboard carga KPIs reales y próximos turnos", async ({ page }) => {
    const monitor = attachErrorMonitors(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Dashboard Operativo" })).toBeVisible();
    await expect(page.getByText("Cargando turnos...")).toBeHidden({ timeout: 10_000 });
    await expect(page.getByText("Clientes activos")).toBeVisible();
    await expect(page.getByText("Turnos del mes")).toBeVisible();
    await expect(page.locator("body")).toContainText("$");

    if (process.env.CAPTURE_SHOTS === "1") {
      await page.screenshot({ path: "docs/screenshots/dashboard.png", fullPage: true });
    }
    monitor.assertClean();
  });

  test("2. Clientes: alta manual, importación CSV con validación por fila y export CSV", async ({
    page,
    request,
  }) => {
    const monitor = attachErrorMonitors(page);
    const stamp = Date.now();
    const manualEmail = `manual-${stamp}@e2e.test`;
    const manualNombre = `Cliente E2E ${stamp}`;
    const csvEmail = `csv-${stamp}@e2e.test`;
    const csvNombre = `Importado E2E ${stamp}`;

    await page.goto("/clientes");
    await expect(page.getByRole("heading", { name: "Clientes", exact: true })).toBeVisible();
    await expect(page.getByTestId("tabla-clientes")).toContainText("Estudio Contable Sur");

    const form = page.getByTestId("form-cliente");
    await form.locator('input[type="text"]').first().fill(manualNombre);
    await form.locator('input[type="email"]').fill(manualEmail);
    await form.locator('input[type="text"]').last().fill("+54 11 5555-0100");
    await form.getByRole("button", { name: "Crear Cliente" }).click();

    const tabla = page.getByTestId("tabla-clientes");
    await expect(tabla).toContainText(manualEmail);

    // 1 fila válida, 1 email inválido y 1 duplicado contra DB.
    const csvContent = [
      "nombre,email,telefono",
      `"${csvNombre}",${csvEmail},+54 11 5555-0200`,
      `"Fila Invalida",no-es-un-email,+54 11 5555-0300`,
      `"Duplicado E2E",${manualEmail},+54 11 5555-0400`,
    ].join("\n");

    const importForm = page.getByTestId("form-import-csv");
    await importForm.locator("textarea").fill(csvContent);
    await importForm.getByRole("button", { name: "Importar CSV" }).click();

    const result = page.getByTestId("import-result");
    await expect(result).toBeVisible();
    await expect(result).toContainText("Creados correctamente: 1");
    await expect(result).toContainText("Filas con error");
    await expect(result).toContainText(manualEmail);

    const exportRes = await request.get("/api/clientes/export");
    expect(exportRes.status()).toBe(200);
    expect(exportRes.headers()["content-type"]).toContain("text/csv");
    const exportBody = await exportRes.text();
    expect(exportBody).toContain(manualEmail);
    expect(exportBody).toContain(csvEmail);

    for (const email of [manualEmail, csvEmail]) {
      const row = tabla.locator("tr", { hasText: email });
      if ((await row.count()) > 0) {
        await row.locator('button[title="Eliminar cliente"]').click();
        await expect(tabla).not.toContainText(email);
      }
    }

    monitor.assertClean();
  });

  test("3. Servicios y Personal: lista seeded y alta/baja de servicio", async ({ page }) => {
    const monitor = attachErrorMonitors(page);
    const stamp = Date.now();
    const servicioNombre = `Servicio E2E ${stamp}`;

    await page.goto("/servicios");
    await expect(page.getByRole("heading", { name: "Servicios y Personal" })).toBeVisible();
    await expect(page.locator("table").first()).toContainText("Limpieza de Oficinas");

    const servForm = page.locator("form").first();
    await servForm.locator('input[placeholder*="Guardia"]').fill(servicioNombre);
    await servForm.locator('input[placeholder="Opcional"]').fill("Creado por Playwright E2E");
    await servForm.locator('input[type="number"]').fill("15000");
    await servForm.getByRole("button", { name: "Agregar Servicio" }).click();

    await expect(page.locator("table").first()).toContainText(servicioNombre);

    const row = page.locator("table").first().locator("tr", { hasText: servicioNombre });
    await row.locator('button[title="Eliminar servicio"]').click();
    await expect(page.locator("table").first()).not.toContainText(servicioNombre);

    monitor.assertClean();
  });

  test("4. Turnos: alta, choque 409, turno contiguo permitido y limpieza", async ({ page }) => {
    const monitor = attachErrorMonitors(page);
    await page.goto("/turnos");
    await expect(page.getByRole("heading", { name: "Agenda de Turnos" })).toBeVisible();

    const tabla = page.getByTestId("tabla-turnos");
    await expect(page.getByText("Cargando turnos...")).toBeHidden({ timeout: 10_000 });
    await expect(tabla).toContainText("Lucía Fernández");

    if (process.env.CAPTURE_SHOTS === "1") {
      await page.screenshot({ path: "docs/screenshots/turnos.png", fullPage: true });
    }

    const mes = currentMonthStr();
    const testDate = `${mes}-28`;
    const noteTag = `E2E-${Date.now()}`;

    const form = page.getByTestId("form-turno");
    await form.locator('input[type="date"]').fill(testDate);
    await form.locator('input[type="time"]').nth(0).fill("09:00");
    await form.locator('input[type="time"]').nth(1).fill("13:00");
    await form.locator('input[placeholder="Opcional"]').fill(noteTag);
    await form.getByRole("button", { name: "Agendar Turno" }).click();

    await expect(tabla).toContainText("09:00 a 13:00");

    // Solapamiento 11:00 a 15:00: debe rechazar con 409 y alerta visible.
    await form.locator('input[type="time"]').nth(0).fill("11:00");
    await form.locator('input[type="time"]').nth(1).fill("15:00");
    await form.getByRole("button", { name: "Agendar Turno" }).click();

    const errBanner = page.getByTestId("turno-error");
    await expect(errBanner).toBeVisible();
    await expect(errBanner).toContainText(/choque|conflicto|superpuesto|horario/i);

    // Contiguo 13:00 a 17:00: debe permitirse.
    await form.locator('input[type="time"]').nth(0).fill("13:00");
    await form.locator('input[type="time"]').nth(1).fill("17:00");
    await form.getByRole("button", { name: "Agendar Turno" }).click();

    await expect(tabla).toContainText("13:00 a 17:00");

    for (const range of ["09:00 a 13:00", "13:00 a 17:00"]) {
      const row = tabla.locator("tr", { hasText: range }).last();
      if ((await row.count()) > 0) {
        await row.locator('button[title="Eliminar turno"]').click();
      }
    }

    monitor.assertClean();
  });

  test("5. Liquidaciones: cálculo mensual, protección duplicado y export CSV", async ({
    page,
    request,
  }) => {
    const monitor = attachErrorMonitors(page);
    await page.goto("/liquidaciones");
    await expect(page.getByRole("heading", { name: "Liquidaciones", exact: true })).toBeVisible();

    const form = page.getByTestId("form-liquidacion");
    const recalcCheckbox = form.locator('input[type="checkbox"]');
    if (await recalcCheckbox.isChecked()) {
      await recalcCheckbox.uncheck();
    }

    // Genera (o ya existe) y luego intenta duplicar sin recalcular
    await form.getByRole("button", { name: "Generar Liquidación" }).click();
    await expect(page.getByTestId("tabla-liquidaciones")).toContainText("$");

    await form.getByRole("button", { name: "Generar Liquidación" }).click();
    await expect(page.getByRole("alert")).toBeVisible();

    const mes = currentMonthStr();
    const exportRes = await request.get(`/api/liquidaciones/export?mes=${mes}`);
    expect(exportRes.status()).toBe(200);
    expect(exportRes.headers()["content-type"]).toContain("text/csv");

    monitor.assertClean();
  });
});
