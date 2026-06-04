chrome.runtime.onMessage.addListener((request) => {
  if (request.type === "DO_INJECTION") {
    const payload = request.payload;

    const securePacket = JSON.stringify({
      vault_msg: true,
      v: "4.0",
      ciphertext: payload.ciphertext,
      iv: payload.iv,
      tag: payload.tag,
    });

    const b64Packet = "VAULTED:" + btoa(securePacket);

    const baleInput = document.querySelector("#editable-message-text");
    if (baleInput) {
      const currentHeight = baleInput.offsetHeight;
      const originalMaxHeight = baleInput.style.maxHeight;
      const originalMinHeight = baleInput.style.minHeight;
      const originalOverflow = baleInput.style.overflow;

      baleInput.style.height = `${currentHeight}px`;
      baleInput.style.maxHeight = `${currentHeight}px`;
      baleInput.style.overflow = "hidden"; // no scroll bars

      const originalColor = baleInput.style.color;
      const originalCaret = baleInput.style.caretColor;
      baleInput.style.color = "transparent";
      baleInput.style.caretColor = "transparent";

      baleInput.focus();

      baleInput.innerText = "";
      baleInput.dispatchEvent(new Event("input", { bubbles: true }));

      const dataTransfer = new DataTransfer();
      dataTransfer.setData("text/plain", b64Packet);
      const event = new ClipboardEvent("paste", {
        clipboardData: dataTransfer,
        bubbles: true,
        cancelable: true,
      });

      baleInput.dispatchEvent(event);
      baleInput.dispatchEvent(new Event("input", { bubbles: true }));

      setTimeout(() => {
        clickBaleSendButton();

        setTimeout(() => {
          baleInput.style.color = originalColor;
          baleInput.style.caretColor = originalCaret;

          baleInput.style.height = "auto";
          baleInput.style.maxHeight = originalMaxHeight;
          baleInput.style.minHeight = originalMinHeight;
          baleInput.style.overflow = originalOverflow;

          baleInput.dispatchEvent(new Event("input", { bubbles: true }));
        }, 150);
      }, 100);
    }
  }
});

async function processMessageBubble(bubble) {
  const textSpan = bubble.querySelector("span.p");
  if (!textSpan) return;

  const rawText = textSpan.innerText;

  if (rawText.startsWith("VAULTED:")) {
    try {
      const encryptedData = JSON.parse(atob(rawText.substring(8))); // Remove "VAULTED:" prefix and decode base64
      delete encryptedData.v;
      delete encryptedData.vault_msg;
      encryptedData["mode"] = "decrypt"; // Add mode for vault processing

      chrome.runtime.sendMessage(
        {
          type: "DECRYPT_REQUEST",
          payload: encryptedData,
        },
        (response) => {
          if (response && response.status === "success") {
            textSpan.innerHTML = `<span style="color: #43c4f3; font-style: italic;">${response.message}</span>`;
          }
        },
      );
    } catch (e) {
      console.error("Vault: Failed to parse potential encrypted message", e);
    }
  }
}

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const blocks = node.classList.contains("message-block")
          ? [node]
          : node.querySelectorAll(".message-block");

        blocks.forEach(processMessageBubble);
      }
    });
  }
});

observer.observe(document.body, { childList: true, subtree: true });

document.querySelectorAll(".message-block").forEach(processMessageBubble);
// #app_main_wrapper > div.main-section-container._ftgZa.css-1ulifix > div.CcBJaj

function clickBaleSendButton() {
  const sendButton = document.querySelector('div[aria-label="send-button"]');

  if (sendButton) {
    // Create a bubbling click event
    const clickEvent = new MouseEvent("click", {
      view: window,
      bubbles: true,
      cancelable: true,
    });

    sendButton.dispatchEvent(clickEvent);
    console.log("Bale send button clicked via Nakheir.");
  } else {
    console.error("Bale send button not found. The UI might have changed.");
  }
}
