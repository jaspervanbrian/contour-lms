import { expect, test, type Page } from "@playwright/test";

function futureDatetimeLocal(daysAhead: number): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/auth/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Login" }).click();
}

test.describe("Contour Mini-LMS E2E", () => {
  test("unauthenticated API requests return 401 JSON instead of HTML redirects", async ({
    request,
  }) => {
    const studentRes = await request.get("/api/consultations", {
      maxRedirects: 0,
    });
    expect(studentRes.status()).toBe(401);
    expect(await studentRes.json()).toMatchObject({
      error: "Authentication required.",
    });

    const adminRes = await request.get("/api/admin/consultations", {
      maxRedirects: 0,
    });
    expect(adminRes.status()).toBe(401);
  });

  test("student can book, toggle complete, reschedule, cancel, and is blocked from admin", async ({
    page,
  }) => {
    await login(page, "student@contour.edu.au", "StudentPass123!");
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

    // Sees own seeded consultation, does NOT see another student's consultation
    await expect(
      page.getByText("VCE Mathematical Methods", { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByText("Specialist Mathematics", { exact: false }),
    ).toHaveCount(0);

    // Book a new consultation
    const uniqueReason = `E2E Calculus Prep ${Date.now()}`;
    await page.getByLabel("First Name").fill("Maya");
    await page.getByLabel("Last Name").fill("Patel");
    await page.getByLabel("Date & Time").fill(futureDatetimeLocal(3));
    await page.getByLabel("Reason for Consultation").fill(uniqueReason);
    await page.getByRole("button", { name: "Book Consultation" }).click();

    const card = page
      .locator("div.border.border-border.bg-card")
      .filter({ hasText: uniqueReason });
    await expect(card).toBeVisible();

    // Mark Complete -> Mark Incomplete
    await card.getByRole("button", { name: "Mark Complete" }).click();
    await expect(
      card.getByRole("button", { name: "Mark Incomplete" }),
    ).toBeVisible();

    await card.getByRole("button", { name: "Mark Incomplete" }).click();
    await expect(
      card.getByRole("button", { name: "Mark Complete" }),
    ).toBeVisible();

    // Reschedule
    await card.getByRole("button", { name: "Reschedule" }).click();
    await card.getByLabel("New Date & Time").fill(futureDatetimeLocal(6));
    await card.getByRole("button", { name: "Save" }).click();
    await expect(card.getByLabel("New Date & Time")).toHaveCount(0);

    // Cancel (soft-cancel)
    await card.getByRole("button", { name: "Cancel" }).click();
    await card.getByRole("button", { name: "Confirm" }).click();
    await expect(card.getByText("cancelled")).toBeVisible();
    await expect(
      card.getByRole("button", { name: "Mark Complete" }),
    ).toHaveCount(0);

    // RBAC check: API returns 403 and /admin redirects back to /dashboard
    const adminApiRes = await page.request.get("/api/admin/consultations");
    expect(adminApiRes.status()).toBe(403);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("admin can view and filter consultations across all students", async ({
    page,
  }) => {
    await login(page, "admin@contour.edu.au", "AdminPass123!");
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "All System Consultations" }),
    ).toBeVisible();

    // Sees consultations from multiple students
    await expect(page.getByText("student@contour.edu.au").first()).toBeVisible();
    await expect(
      page.getByText("alex.chen@contour.edu.au").first(),
    ).toBeVisible();

    // Search filters down cleanly
    await page
      .getByPlaceholder("Search by student, email, or reason...")
      .fill("Alex");
    await expect(page.getByText("Alex Chen").first()).toBeVisible();
    await expect(page.getByText("Maya Patel")).toHaveCount(0);
  });

  test("new student sign-up provisions student role and lands on empty dashboard", async ({
    page,
  }) => {
    const uniqueEmail = `e2e-${Date.now()}@contour.edu.au`;
    await page.goto("/auth/sign-up", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill("NewStudent123!");
    await page.getByLabel("Repeat Password").fill("NewStudent123!");
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    await expect(
      page.getByText("No consultations in this view yet."),
    ).toBeVisible();
  });
});
