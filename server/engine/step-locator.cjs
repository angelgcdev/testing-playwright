function exactText(text) {
  const pattern = text
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^$()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return new RegExp("^\\s*" + pattern + "\\s*$");
}
// The recorder uses innerText, but Playwright's :text-is only checks
// direct text nodes. Match the entire label, including nested spans.
function stepLocator(page, selector) {
  if (selector?.startsWith("pw:")) {
    const { scope, tag, css, role, name, label } = JSON.parse(
      selector.slice(3),
    );
    let root = page;
    if (scope?.css) root = page.locator("css=" + scope.css);
    if (scope?.cell) {
      const cell = page
        .locator("th,td")
        .filter({ hasText: exactText(scope.cell) });
      root = page.locator("tr").filter({ has: cell });
    }
    if (css) return stepLocator(root, css);
    const target = role
      ? root.getByRole(role, { name, exact: true })
      : root.getByLabel(label, { exact: true });
    return target.and(page.locator("css=" + tag));
  }
  const match =
    /^(a|button|summary|[a-z][\w-]*\[role="button"\]):text-is\(("(?:[^"\\]|\\.)*")\)$/.exec(
      selector,
    );
  if (!match) return page.locator("css=" + selector);
  const name = JSON.parse(match[2]);
  const elements = page.locator("css=" + match[1]);
  const byText = elements.filter({ hasText: exactText(name) });
  // Block children can join without spaces in textContent. The accessible
  // name keeps those boundaries. Keep the original tag and strict uniqueness.
  const role = match[1] === "a" ? "link" : "button";
  return byText.or(elements.and(page.getByRole(role, { name, exact: true })));
}

// Resolve before dispatch. A primary match, even a disabled or hidden one,
// belongs to Playwright's normal actionability checks.
async function resolveLocator(page, step, timeout) {
  const { value, alternatives = [] } = step.locator;
  const primary = stepLocator(page, value);
  if (
    !alternatives.length ||
    ["Cantidad", "Oculto"].includes(step.action) ||
    String(step.value).includes("{{SECRET_") ||
    step.inputType === "password"
  )
    return { locator: primary };
  const deadline = Date.now() + timeout;
  const options = alternatives
    .filter((selector) => !/^\w+\[role="button"\]$/.test(selector))
    .map((selector) => stepLocator(page, selector));
  if (!options.length) return { locator: primary };
  const ambiguous = () =>
    new Error(
      "Hay varios elementos posibles. Revisa el localizador y su contexto.",
    );
  // Wait for any recorded candidate, including controls mounted asynchronously.
  const any = options.reduce((union, option) => union.or(option), primary);
  await any.first().waitFor({ state: "attached", timeout });
  if (!(await primary.count())) {
    await primary
      .first()
      .waitFor({
        state: "attached",
        timeout: Math.max(
          1,
          Math.min(700, Math.floor((deadline - Date.now()) / 3)),
        ),
      })
      .catch((error) => {
        if (error.name !== "TimeoutError") throw error;
      });
  }
  const count = await primary.count();
  if (count > 1) throw ambiguous();
  if (count === 1) return { locator: primary };
  let candidate;
  for (const option of options) {
    const matches = await option.count();
    if (!matches) continue;
    if (
      matches !== 1 ||
      (candidate && (await option.and(candidate).count()) !== 1)
    )
      throw ambiguous();
    candidate = candidate ? candidate.and(option) : option;
  }
  if (!candidate) return { locator: primary };
  if (await primary.count()) return { locator: primary };
  return { locator: candidate, alternative: true };
}

// Only track resources relevant to the page, never block indefinitely on polling.
function trackReadiness(page) {
  const pending = new Set();
  const listeners = new Set();
  page.on("request", (request) => {
    if (["script", "fetch", "xhr", "document"].includes(request.resourceType()))
      pending.add(request);
  });
  function finished(request) {
    pending.delete(request);
    if (!pending.size) for (const notify of listeners) notify();
  }
  page.on("requestfinished", finished);
  page.on("requestfailed", finished);
  return async function ready(timeout) {
    const budget = Math.min(1800, Math.floor(timeout / 3));
    if (pending.size)
      await new Promise((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          listeners.delete(finish);
          resolve();
        };
        const timer = setTimeout(finish, budget);
        listeners.add(finish);
      });
  };
}
module.exports = { stepLocator, resolveLocator, trackReadiness };
