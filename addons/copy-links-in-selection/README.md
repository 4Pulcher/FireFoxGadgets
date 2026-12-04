# Copy Links in Selection (v1.1)

Copy every link that appears inside the text you have selected on a page.

## Usage

1. Select a block of text on any web page (the selection may contain any
   number of links).
2. Either right-click and choose **Copy links in selection**, or click the
   toolbar button to open the popup.
3. Choose the output format:
   - **Plain text**: one URL per line
   - **Markdown**: `[link text](url)` per line
   - optionally sorted alphabetically
4. The result is placed on the clipboard.

## Files

- `manifest.json` - Manifest V2, context-menu + clipboard access
- `background.js` - context menu entry and clipboard writing
- `popup.html` / `popup.js` - format picker popup

## Permissions

- `contextMenus`, `clipboardWrite`, `activeTab`: read the selection and copy
  to the clipboard. No data is sent anywhere.

## Version history

See the repository [CHANGELOG.md](../CHANGELOG.md).
