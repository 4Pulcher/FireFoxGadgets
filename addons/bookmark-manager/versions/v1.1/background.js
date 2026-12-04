// Bookmark Manager v1.0 - opens the manager tab when the toolbar icon is clicked.
browser.browserAction.onClicked.addListener(() => {
  browser.tabs.create({ url: browser.runtime.getURL("manager.html") });
});
