import { test, expect } from "@playwright/test";

const READ_PLATE = "/api/scan/read-plate";

test.describe("Public plate reading", () => {
  test("needs an image", async ({ request }) => {
    expect((await request.post(READ_PLATE)).status()).toBe(400);
  });

  test("refuses anything that is not a JPEG, PNG or WebP image", async ({ request }) => {
    const response = await request.post(READ_PLATE, {
      multipart: { image: { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not an image") } },
    });
    expect(response.status()).toBe(415);
  });

  test("refuses oversized frames", async ({ request }) => {
    const response = await request.post(READ_PLATE, {
      multipart: { image: { name: "huge.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(3 * 1024 * 1024) } },
    });
    expect(response.status()).toBe(413);
  });
});
