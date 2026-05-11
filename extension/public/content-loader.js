(async () => {
  // This loader dynamically imports the main content script as a module.
  // This bypasses the "Cannot use import statement outside a module" error.
  const src = chrome.runtime.getURL('assets/content.js');
  await import(src);
})();
