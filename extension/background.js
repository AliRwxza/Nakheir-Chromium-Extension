const HOST_NAME = "com.bale.vault";
const BALE_URL = "web.bale.ai";

chrome.runtime.onInstalled.addListener(async () => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

  await chrome.sidePanel.setOptions({
    enabled: false,
  });
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!tab.url) return;

  if (changeInfo.status === "complete" && tab.url) {
    const chat_id = getUidFromUrl(tab.url);

    if (chat_id) {
      chrome.runtime.sendNativeMessage(
        HOST_NAME,
        {
          mode: "retrieve_key",
          chat_id: chat_id,
        },
        (response) => {
          chrome.runtime.sendMessage({
            type: "UPDATE_UI_KEY",
            key: response?.key_value || "None",
          });
        },
      );
    }
  }

  const isBale = tab.url.includes(BALE_URL);

  // By setting 'enabled' to true only for Bale, Chrome handles the
  // visibility state automatically when switching tabs.
  await chrome.sidePanel.setOptions({
    tabId: tab.id,
    path: "./sidebar/sidePanel.html",
    enabled: isBale,
  });
});

// 3. Native Messaging & Message Routing
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (
    request.type === "TO_VAULT" ||
    request.type === "DECRYPT_REQUEST" ||
    request.type === "NEW_KEY" ||
    request.type === "GET_KEY"
  ) {
    (async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      const uid = tab?.url ? getUidFromUrl(tab.url) : null;

      if (!uid) {
        console.warn(`background.js: No UID found in URL for ${request.type}`);
      }

      // Attach UID to the payload as chat_id
      request.payload["chat_id"] = uid;

      chrome.runtime.sendNativeMessage(
        HOST_NAME,
        request.payload,
        (response) => {
          if (chrome.runtime.lastError) {
            console.error(
              "Native Messaging Error:",
              chrome.runtime.lastError.message,
            );
            sendResponse({
              status: "error",
              message: chrome.runtime.lastError.message,
            });
          } else {
            sendResponse(response);
          }
        },
      );
    })();

    return true; // Keep channel open for async
  }
  if (request.type === "INJECT_TO_TAB") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          type: "DO_INJECTION",
          payload: request.payload,
        });
      }
    });
  }
  if (request.type === "GET_PRIVATE_KEY") {
    chrome.runtime.sendNativeMessage(
      HOST_NAME,
      { mode: "get_private_key" },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error(
            "Native Messaging Error:",
            chrome.runtime.lastError.message,
          );
        } else {
          sendResponse(response);
        }
      },
    );
    return true; // Keep channel open for async
  }
  if (request.type === "GET_PUBLIC_KEY") {
    chrome.runtime.sendNativeMessage(
      HOST_NAME,
      { mode: "get_public_key" },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error(
            "Native Messaging Error:",
            chrome.runtime.lastError.message,
          );
        } else {
          sendResponse(response);
        }
      },
    );
    return true; // Keep channel open for async
  }
});

// 4. Utility Functions
function getUidFromUrl(urlString) {
  try {
    const url = new URL(urlString);
    return url.searchParams.get("uid");
  } catch (e) {
    return null;
  }
}
