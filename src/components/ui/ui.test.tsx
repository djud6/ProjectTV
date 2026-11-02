import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, Input, Textarea, Select, Dialog, Card, Tabs, Avatar, Badge, Toast, EmptyState, Skeleton } from "./index";

describe("UI accessibility markup", () => {
  it("associates visible form labels and validation errors with their controls", () => {
    for (const control of [<Input key="input" id="field" label="Name" error="Required" />, <Textarea key="textarea" id="field" label="Name" error="Required" />, <Select key="select" id="field" label="Name" error="Required"><option>Choose</option></Select>]) {
      const html = renderToStaticMarkup(control);
      expect(html).toContain('<label for="field">Name</label>');
      expect(html).toContain('aria-invalid="true"');
      expect(html).toContain('aria-describedby="field-error"');
      expect(html).toContain('id="field-error"');
    }
  });
  it("defaults buttons to non-submit and preserves native disabled behavior", () => {
    const html = renderToStaticMarkup(<Button disabled>Save</Button>);
    expect(html).toContain('type="button"');
    expect(html).toContain('disabled=""');
  });
  it("labels the dialog and connects tabs to panels with one tab stop", () => {
    expect(renderToStaticMarkup(<Dialog open={false} title="Confirm" onClose={() => {}}>Body</Dialog>)).toContain("aria-labelledby=");
    const html = renderToStaticMarkup(<Tabs label="View" items={[{ value: "one", label: "One", content: "First" }, { value: "two", label: "Two", content: "Second" }]} />);
    expect(html).toContain('role="tablist" aria-label="View"');
    expect(html.match(/tabindex="-1"/g)).toHaveLength(1);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('hidden=""');
  });
  it("provides status semantics and hides decorative skeletons", () => {
    expect(renderToStaticMarkup(<Toast message="Saved" />)).toContain('role="status"');
    expect(renderToStaticMarkup(<Toast message="Failed" tone="error" />)).toContain('role="alert"');
    expect(renderToStaticMarkup(<Skeleton />)).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<Avatar name="Sam Viewer" />)).toContain('aria-label="Sam Viewer"');
    expect(renderToStaticMarkup(<Card><Badge>Beta</Badge><EmptyState title="No events" description="Check back soon" /></Card>)).toContain("No events");
  });
});
