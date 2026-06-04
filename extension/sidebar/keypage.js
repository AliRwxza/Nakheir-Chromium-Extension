function pemToArrayBuffer(pem, type = "PRIVATE") {
  const header = `-----BEGIN ${type} KEY-----`;
  const footer = `-----END ${type} KEY-----`;

  const b64 = pem.replace(header, "").replace(footer, "").replace(/\s/g, "");

  try {
    const binary = window.atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  } catch (e) {
    console.error("Base64 decoding failed. Check if the key is corrupted.");
    throw e;
  }
}

async function encryptKeyForPeer() {
  const pemInput = document.getElementById("peer-public-key").value;
  const currentChatKey = document.getElementById("displayUid").innerText;

  console.log("keypage.js: value of current chat key:", currentChatKey);

  try {
    const publicKey = await window.crypto.subtle.importKey(
      "spki",
      pemToArrayBuffer(pemInput, (type = "PUBLIC")),
      { name: "RSA-OAEP", hash: "SHA-256" },
      true,
      ["encrypt"],
    );

    // 2. Encrypt the AES Key
    const encodedKey = new TextEncoder().encode(currentChatKey);
    const encryptedBuffer = await window.crypto.subtle.encrypt(
      { name: "RSA-OAEP" },
      publicKey,
      encodedKey,
    );

    // 3. Convert to Base64 for sharing
    const encryptedBase64 = btoa(
      String.fromCharCode.apply(null, new Uint8Array(encryptedBuffer)),
    );

    // Display result
    document.getElementById("output-area").style.display = "block";
    document.getElementById("encrypted-bundle").value = encryptedBase64;
  } catch (err) {
    // alert("Invalid Public Key or Encryption Failed: " + err.message);
    console.error("Invalid Public Key:", err.message);
  }
}

async function decryptKeyFromPeer(privateKeyPem) {
  const bundleInput = document.getElementById("encrypted-bundle-input").value;

  try {
    // 1. Import the Private Key
    const privateKey = await window.crypto.subtle.importKey(
      "pkcs8", // Private keys are usually in PKCS#8 format
      pemToArrayBuffer(privateKeyPem, "PRIVATE"),
      { name: "RSA-OAEP", hash: "SHA-256" },
      true,
      ["decrypt"],
    );

    // 2. Decode the Base64 bundle back to an ArrayBuffer
    const encryptedBuffer = Uint8Array.from(atob(bundleInput), (c) =>
      c.charCodeAt(0),
    ).buffer;

    // 3. Decrypt using RSA-OAEP
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: "RSA-OAEP" },
      privateKey,
      encryptedBuffer,
    );

    // 4. Convert decrypted buffer back to a string (The AES Key)
    const decryptedKey = new TextDecoder().decode(decryptedBuffer);

    // Update the UI with the recovered key
    document.getElementById("displayUid").innerText = decryptedKey;

    console.log("keypage.js: Update key request sent:", decryptedKey);

    chrome.runtime.sendMessage(
      {
        type: "NEW_KEY",
        payload: {
          mode: "create_key", // key creation request
          key_input: decryptedKey, // Notice: we don't send chat_id here, background.js will attach it
        },
      },
      (response) => {
        console.log("keypage.js: create_key response:", response);
        if (response?.status === "success") {
          console.log("Key updated successfully.");
        } else {
          console.error("Failed to update key:", response?.message);
        }
      },
    );

    // alert("Key successfully decrypted and imported!");
    console.log("Import Successful!");
  } catch (err) {
    console.error("Decryption failed:", err);
    // alert("Failed to decrypt. Ensure you are using the correct Private Key.");
  }
}

document.getElementById("copy-bundle").addEventListener("click", () => {
  const bundleTextarea = document.getElementById("encrypted-bundle");
  const outputArea = document.getElementById("output-area");
  const publicKeyInput = document.getElementById("peer-public-key");

  if (bundleTextarea.value) {
    // Copy the text to clipboard
    navigator.clipboard
      .writeText(bundleTextarea.value)
      .then(() => {
        const copyBtn = document.getElementById("copy-bundle");
        const originalText = copyBtn.innerText;

        // Visual feedback: change button text and color
        copyBtn.innerText = "Copied!";
        copyBtn.style.backgroundColor = "#10b981"; // Success green

        setTimeout(() => {
          copyBtn.innerText = originalText;
          copyBtn.style.backgroundColor = ""; // Revert to CSS default
          outputArea.style.display = "none";
          publicKeyInput.value = "";
        }, 2000);
      })
      .catch((err) => {
        console.error("Failed to copy bundle: ", err);
      });
  }
});

// HELPER FUNCTIONS
function showStatus(text, color) {
  const statusMsg = document.getElementById("statusMsg");
  statusMsg.innerText = text;
  statusMsg.style.color = color;
  setTimeout(() => {
    statusMsg.innerText = "";
  }, 3000);
}

// EVENT LISTENERS
document.getElementById("saveKeyBtn").addEventListener("click", async () => {
  console.log("keypage.js: Save Key button clicked.");
  const keyInput = document
    .getElementById("encrypted-bundle-input")
    .value.trim();

  if (!keyInput) {
    showStatus("Key field is empty.", "#ef4444");
    return;
  }

  chrome.runtime.sendMessage(
    {
      type: "GET_PRIVATE_KEY",
      payload: {
        mode: "get_private_key",
      },
    },
    (response) => {
      console.log("Received response for private key request:", response);
      if (response?.status === "success") {
        decryptKeyFromPeer(response.private_key);
      } else {
        console.error("Failed to retrieve private key.");
        // console.log("Response:", response);
      }
    },
  );
});

document.getElementById("copyPublicKeyBtn").addEventListener("click", () => {
  const btn = document.getElementById("copyPublicKeyBtn");
  const icon = btn.querySelector(".copy-icon");

  chrome.runtime.sendMessage(
    {
      type: "GET_PUBLIC_KEY",
      payload: { mode: "get_public_key" },
    },
    (response) => {
      if (response?.status === "success" && response.public_key) {
        navigator.clipboard.writeText(response.public_key).then(() => {
          // Switch to green check
          icon.src = "icons/copied-icon.svg";
          btn.style.borderColor = "#10b981";

          setTimeout(() => {
            // Revert after 1.5s
            icon.src = "icons/copy-icon.svg";
            btn.style.borderColor = "";
          }, 1500);
        });
      }
    },
  );
});

document
  .getElementById("encrypt-for-peer")
  .addEventListener("click", encryptKeyForPeer);
