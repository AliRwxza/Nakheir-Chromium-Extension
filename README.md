# Bale Stealth Shield (Nakheir)

Bale Stealth Shield is a local End-to-End Encryption (E2EE) wrapper designed for the Bale web messenger (`web.bale.ai`). It uses a native messaging host to perform secure cryptographic operations locally on your machine.

---

## How it Works

1. **Extension**: A Chrome/Chromium extension loaded into your browser that intercepts and handles messaging interfaces.
2. **Native Host (`vault`)**: A local C++ application that handles cryptographic key storage and encryption/decryption routines securely outside the browser sandbox.
3. **Communication**: The extension and host communicate using Chrome's **Native Messaging API**.

---

## Setup Instructions for Chromium-based Browsers

To set up and run Bale Stealth Shield in Chrome, Brave, Edge, or any other Chromium browser, follow these steps:

### Step 1: Load the Extension in Developer Mode

1. Open your Chromium browser and navigate to the Extensions page:
   - **Chrome**: `chrome://extensions/`
   - **Brave**: `brave://extensions/`
   - **Edge**: `edge://extensions/`
2. Enable **Developer mode** using the toggle switch (usually located in the top-right/top-left corner).
3. Click the **Load unpacked** button.
4. Select the `extension` folder inside this project directory.
5. Once loaded, locate the **Bale Stealth Shield** card on the extensions page and copy its **ID** (a 32-character string of lowercase letters, e.g., `hnmflchioomibgbohkhkkogmiebogmdp`).

---

### Step 2: Register the Native Messaging Host

To allow the extension to communicate with the local vault binary, you must register it with the browser using the installer.

#### On Windows:
1. Run `installer.exe` (located in the root directory).
2. When prompted, paste the **Extension ID** you copied in Step 1.
3. Press Enter. The installer will write the manifest to `vault/com.bale.vault.json` and register the path in your user registry (`HKCU\Software\Google\Chrome\NativeMessagingHosts\com.bale.vault`).

*(Optional: If you want to recompile the installer yourself, you can build `installer.cpp` using a C++ compiler.)*

#### On Linux:
1. Open a terminal in the project directory.
2. Make the installer script executable and run it:
   ```bash
   chmod +x install.sh
   ./install.sh
   ```
3. When prompted, input the **Extension ID** you copied in Step 1.
4. The script will compile the native host, generate the configuration manifest, and symlink it to your local Chrome/Chromium configuration directory.

---

### Step 3: Usage

1. Open `https://web.bale.ai/` in your browser and refresh the page using `Ctrl+F5`.
2. Open the browser sidebar (or click the extension icon) to interact with the Bale Stealth Shield panel.
3. The extension will automatically connect to the local Native Messaging Host to secure your chats.

---

### Step 4: Generate New Keys

1. On Windows, simply run the `vault/.rsa/gen.exe`.
2. On Linux, simply run the `vault/.rsa/gen.sh`.
3. Your public and private keys are stored in `vault/.rsa/public_key.pem` and `vault/.rsa/private_key.pem` respectively.

---

## Troubleshooting

If the extension is not working as expected, try the following steps:

1. Make sure you have loaded the extension in developer mode.
2. Make sure you have registered the native messaging host.
3. Make sure you have generated and exchanged keys correctly.
4. Make sure you have refreshed the page using `Ctrl+F5`.
5. Check the browser's developer console for any errors.

If you are still having trouble, please open an issue and provide as much information as possible.
