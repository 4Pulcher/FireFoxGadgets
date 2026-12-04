# Toggle Autoscroll (v1.1)

Smooth, configurable auto-scrolling for any page.

## Usage

1. Click the toolbar button.
2. Set the speed in **viewports per second** (0.1 - 10).
3. Press **Start**. A badge appears on the button while scrolling.
4. Press **Stop**, or let it stop automatically at the bottom of the page.

The speed can be changed while scrolling; it takes effect immediately.

## Files

- `manifest.json` - Manifest V2
- `background.js` - config storage, scrolling loop injection, badge
- `popup.html` / `popup.js` - speed control and Start/Stop

## Permissions

- `activeTab`, `storage`: scroll the current tab and remember your speed.
  No data is sent anywhere.

## Version history

See the repository [CHANGELOG.md](../CHANGELOG.md).
