// The recorder uses innerText, but Playwright's :text-is only checks
// direct text nodes. Match the entire label, including nested spans.
function stepLocator(page, selector) {
  const match =
    /^(a|button|summary|[a-z][\w-]*\[role="button"\]):text-is\(("(?:[^"\\]|\\.)*")\)$/.exec(
      selector,
    );
  if (!match) return page.locator("css=" + selector);
  const text = JSON.parse(match[2]);
  const pattern = text
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^$()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return page.locator(match[1]).filter({
    hasText: new RegExp("^\\s*" + pattern + "\\s*$"),
  });
}

module.exports = { stepLocator };
