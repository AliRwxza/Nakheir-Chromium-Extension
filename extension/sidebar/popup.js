document.addEventListener("DOMContentLoaded", () => {
  const secureMessageArea = document.getElementById("secureMessage");
  const sendBtn = document.getElementById("sendBtn");
  const statusMsg = document.getElementById("statusMsg");

  const toggleButtons = document.querySelectorAll(".toggle-btn");
  const pages = document.querySelectorAll(".page");

  const copyBtn = document.getElementById("copyKeyBtn");
  const displayUid = document.getElementById("displayUid");

  const originalSrc = "icons/copy-icon.svg";
  const successSrc = "icons/check-green.svg";

  chrome.runtime.sendMessage(
    {
      type: "GET_KEY",
      payload: {
        mode: "retrieve_key", // chat_id will be attached in background.js
      },
    },
    (response) => {
      if (response?.status === "success") {
        document.getElementById("displayUid").innerText = response["key_value"];
      } else {
        showStatus("No key available for this chat.", "#ef4444");
      }
    },
  );

  toggleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleButtons.forEach((b) => b.classList.remove("active"));
      pages.forEach((p) => p.classList.remove("active"));

      btn.classList.add("active");
      const targetPageId = btn.getAttribute("data-target");
      document.getElementById(targetPageId).classList.add("active");

      if (targetPageId === "messagePage") {
        secureMessageArea.focus();
      }
    });
  });

  copyBtn.addEventListener("click", () => {
    const keyText = displayUid.innerText;

    // Target the image inside the button
    const copyImg = copyBtn.querySelector(".copy-icon");
    const originalSrc = "icons/copy-icon.svg";
    const successSrc = "icons/copied-icon.svg";

    if (keyText && keyText !== "None") {
      navigator.clipboard
        .writeText(keyText)
        .then(() => {
          copyImg.src = successSrc;

          setTimeout(() => {
            copyImg.src = originalSrc;
          }, 2000);
        })
        .catch((err) => {
          console.error("Failed to copy text: ", err);
        });
    }
  });

  secureMessageArea.addEventListener("input", function () {
    this.style.height = "auto";
    this.style.height = this.scrollHeight + "px";
  });

  // --- 3. UI: Shift + Enter Shortcut ---
  secureMessageArea.addEventListener("keydown", (e) => {
    if (e.shiftKey && e.key === "Enter") {
      e.preventDefault();
      sendBtn.click();
    }
  });

  // --- 4. Operation: Encrypt & Inject ---
  sendBtn.addEventListener("click", () => {
    const message = secureMessageArea.value;
    if (!message) return;

    chrome.runtime.sendMessage(
      {
        type: "TO_VAULT",
        payload: {
          mode: "encrypt",
          message: message,
        },
      },
      (response) => {
        if (response && response.status === "success") {
          chrome.runtime.sendMessage({
            type: "INJECT_TO_TAB",
            payload: response,
          });
          secureMessageArea.value = "";
          secureMessageArea.style.height = "auto";
        } else {
          console.error("Encryption failed. Check if Vault is running.");
        }
      },
    );
  });

  // --- 6. Operation: Generate New Key ---
  document.getElementById("genKeyBtn").addEventListener("click", async () => {
    chrome.runtime.sendMessage(
      {
        type: "NEW_KEY",
        payload: {
          mode: "generate_key",
        },
      },
      (response) => {
        if (response?.status === "success") {
          showStatus("New key generated!", "#10b981");
          // Assuming you want to show the new key in the Chat ID spot for verification
          // document.getElementById("keyDisplay").style.display = "block";
          document.getElementById("displayUid").innerText =
            response["key_value"] || "Generated";
        } else {
          showStatus("Generation failed.", "#ef4444");
        }
      },
    );
  });

  // Helper function for UI feedback
  function showStatus(text, color) {
    statusMsg.innerText = text;
    statusMsg.style.color = color;
    setTimeout(() => {
      statusMsg.innerText = "";
    }, 3000);
  }
});

// sidepanel.js

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "CLOSE_SIDEPANEL") {
    window.close(); // Programmatically closes the side panel
  }
  if (message.type === "UPDATE_UI_KEY") {
    const displayUid = document.getElementById("displayUid");

    displayUid.innerText = message.key;

    displayUid.style.backgroundColor = "#d1fae5"; // Light green
    setTimeout(() => {
      displayUid.style.backgroundColor = ""; // Back to default
    }, 500);
  }
});
