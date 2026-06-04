#include <iostream>
#include <fstream>
#include <string>
#include <filesystem>
#include <windows.h>

namespace fs = std::filesystem;

std::string escape_path(std::string path) {
    std::string result;
    for (char c : path) {
        if (c == '\\') {
            result += "\\\\";
        } else {
            result += c;
        }
    }
    return result;
}

void run_installer() {
    std::string ext_id = "hnmflchioomibgbohkhkkogmiebogmdp";
    std::cout << "=== Bale Stealth Shield (Nakheir): Native Host Setup ===\n";
    std::cout << "Enter Extension ID: ";

    // Define paths
    std::string host_name = "com.bale.vault";
    fs::path current_dir = fs::current_path();
    fs::path exe_path = current_dir / "vault" / "vault.exe";
    fs::path manifest_path = current_dir / "vault" / "com.bale.vault.json";

    // 1. Create the Native Messaging Manifest
    // This tells Chrome where the EXE is and which extension can talk to it
    std::string escaped_exe_path = escape_path(exe_path.string());

    std::ofstream manifest(manifest_path);
    manifest << "{\n"
             << "  \"name\": \"" << host_name << "\",\n"
             << "  \"description\": \"Nakheir: a Bale Stealth Shield\",\n"
             << "  \"path\": \"" << escaped_exe_path << "\",\n" // Use the escaped version here
             << "  \"type\": \"stdio\",\n"
             << "  \"allowed_origins\": [\"chrome-extension://" << ext_id << "/\"]\n"
             << "}";
    manifest.close();

    // 2. Register with Windows Registry (Current User)
    // Path: HKCU\Software\Google\Chrome\NativeMessagingHosts\com.vault.host
    std::string reg_key_path = "SOFTWARE\\Google\\Chrome\\NativeMessagingHosts\\" + host_name;
    HKEY hKey;
    
    if (RegCreateKeyExA(HKEY_CURRENT_USER, reg_key_path.c_str(), 0, NULL, 
                        REG_OPTION_NON_VOLATILE, KEY_SET_VALUE, NULL, &hKey, NULL) == ERROR_SUCCESS) {
        
        std::string manifest_full_path = manifest_path.string();
        RegSetValueExA(hKey, NULL, 0, REG_SZ, (const BYTE*)manifest_full_path.c_str(), manifest_full_path.length() + 1);
        RegCloseKey(hKey);
        
        std::cout << "\n[SUCCESS] Host registered successfully!\n";
        std::cout << "[INFO] Manifest created at: " << manifest_path << "\n";
    } else {
        std::cout << "\n[ERROR] Failed to write to Registry. Try running as Admin.\n";
    }

    std::cout << "\nPress Enter to finish...";
    std::cin.ignore();
    std::cin.get();
}

int main() {
    run_installer();
    return 0;
}