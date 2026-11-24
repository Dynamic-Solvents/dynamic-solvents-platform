# ViewTabs

Segmented view links, such as **Open work / All jobs**. Each view is its own URL, so this component is a `<nav>` of links that marks the current view with `aria-current="page"`. It is not an ARIA tablist, so arrow keys don't move between views. Tab moves to each link, which matches the existing queue.

- **`label`:** names the navigation, for example `"Job views"`.
- **`count`:** optional. Use it only when the number comes from the server.
- Changing view resets the page to 1. The caller builds each `href` with the existing `pageHref(..., 1)`.

Use Base UI Tabs only for in-page panels that have no URL of their own. None exist in the pilot screens yet.
