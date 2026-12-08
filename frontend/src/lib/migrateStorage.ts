try {
  const legacyPrefix = "dtlps.";
  for (const legacyKey of Object.keys(localStorage)) {
    if (!legacyKey.startsWith(legacyPrefix)) continue;
    const key = "luyen-tranh." + legacyKey.slice(legacyPrefix.length);
    const value = localStorage.getItem(legacyKey);
    if (value !== null && localStorage.getItem(key) === null) {
      localStorage.setItem(key, value);
    }
    localStorage.removeItem(legacyKey);
  }
} catch {
  // Retry on the next load if browser storage is unavailable or full.
}
