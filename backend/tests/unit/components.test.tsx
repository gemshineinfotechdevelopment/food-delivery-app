import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AvailabilitySwitch } from "@/components/AvailabilitySwitch";
import { PaginationBar } from "@/components/PaginationBar";

describe("React UI Components (.test.tsx)", () => {
  it("renders AvailabilitySwitch in ON and OFF states with accessible switch attributes", () => {
    const onHtml = renderToStaticMarkup(
      <AvailabilitySwitch
        checked={true}
        label="Toggle Biryani"
        onChange={vi.fn()}
      />,
    );
    expect(onHtml).toContain('role="switch"');
    expect(onHtml).toContain('aria-checked="true"');
    expect(onHtml).toContain(">ON<");

    const offHtml = renderToStaticMarkup(
      <AvailabilitySwitch
        checked={false}
        disabled={true}
        label="Toggle Biryani"
        onChange={vi.fn()}
      />,
    );
    expect(offHtml).toContain('aria-checked="false"');
    expect(offHtml).toContain("disabled");
    expect(offHtml).toContain(">OFF<");
  });

  it("renders PaginationBar summary and hides when items fit on a single page", () => {
    const hiddenHtml = renderToStaticMarkup(
      <PaginationBar
        currentPage={1}
        totalPages={1}
        totalItems={8}
        pageSize={10}
        itemLabel="orders"
        onPageChange={vi.fn()}
      />,
    );
    expect(hiddenHtml).toBe("");

    const visibleHtml = renderToStaticMarkup(
      <PaginationBar
        currentPage={1}
        totalPages={3}
        totalItems={25}
        pageSize={10}
        itemLabel="orders"
        onPageChange={vi.fn()}
      />,
    );
    expect(visibleHtml).toContain("Showing 1–10 of 25 orders (Page 1 of 3)");
    expect(visibleHtml).toContain("Previous");
    expect(visibleHtml).toContain("Next");
  });
});
