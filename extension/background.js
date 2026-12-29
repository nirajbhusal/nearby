chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get({ saved: [], prefs: { city: "kathmandu", bucket: "eat", theme: "light", sound: true } }, (data) => {
    chrome.storage.local.set({
      saved: Array.isArray(data.saved) ? data.saved : [],
      prefs: data.prefs && typeof data.prefs === "object" ? data.prefs : { city: "kathmandu", bucket: "eat", theme: "light", sound: true },
    });
  });
});
