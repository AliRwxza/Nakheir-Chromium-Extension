// ============================================================================
// INCLUDES & NAMESPACES
// ============================================================================

// Standard Library
#include <iostream>
#include <string>
#include <vector>
#include <random>
#include <stdexcept>
#include <fstream>
#include <sstream>
#include <algorithm>
#include <filesystem>

// Platform Specific
#ifdef _WIN32
    #include <io.h>
    #include <fcntl.h>
#endif

// Third-Party Libraries
#include "monocypher.h"
#include "nlohmann/json.hpp"

using json = nlohmann::json;
namespace fs = std::filesystem;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

void generate_random_bytes(std::vector<unsigned char>& buf, size_t len) {
    buf.resize(len);
    
    // hardware random_device
    std::random_device rd;
    
    // use the hardware seed to initialize the MT engine
    std::mt19937 gen(rd());
    
    // range for a single byte (0-255)
    std::uniform_int_distribution<int> dist(0, 255);

    // fill the buffer with random bytes
    for (size_t i = 0; i < len; ++i) {
        buf[i] = static_cast<unsigned char>(dist(gen));
    }
}

std::vector<unsigned char> hex_to_bytes(const std::string& hex) {
    std::vector<unsigned char> bytes;
    // Safety check: Hex strings must be even in length
    if (hex.length() % 2 != 0) {
        throw std::runtime_error("Invalid hex string length"); 
    }
    
    for (size_t i = 0; i < hex.length(); i += 2) {
        std::string byte = hex.substr(i, 2);
        // std::stoul is safer than strtol and throws if it hits corrupted/non-hex data
        bytes.push_back(static_cast<unsigned char>(std::stoul(byte, nullptr, 16)));
    }
    return bytes;
}

std::string bytes_to_hex(const std::vector<unsigned char>& data) {
    static const char* hex_chars = "0123456789abcdef";
    std::string hex;
    for (unsigned char b : data) {
        hex.push_back(hex_chars[b >> 4]);
        hex.push_back(hex_chars[b & 0x0F]);
    }
    return hex;
}

// ============================================================================
// CRYPTOGRAPHY WRAPPERS
// ============================================================================

bool encrypt_message(
    const std::vector<unsigned char>& plaintext,
    const std::vector<unsigned char>& key,
    std::vector<unsigned char>& nonce,
    std::vector<unsigned char>& ciphertext,
    std::vector<unsigned char>& tag) // same as mac in Monocypher
{
    generate_random_bytes(nonce, 24);
    ciphertext.resize(plaintext.size());
    tag.resize(16);

    crypto_aead_lock(ciphertext.data(), tag.data(), key.data(), nonce.data(), 
                     nullptr, 0, plaintext.data(), plaintext.size());

    return true;
}

bool decrypt_message(
    const std::vector<unsigned char>& ciphertext,
    const std::vector<unsigned char>& key,
    const std::vector<unsigned char>& nonce,
    const std::vector<unsigned char>& tag,
    std::vector<unsigned char>& plaintext)
{
    plaintext.resize(ciphertext.size());

    int ret = crypto_aead_unlock(plaintext.data(), tag.data(), key.data(), nonce.data(), 
                                 nullptr, 0, ciphertext.data(), ciphertext.size());

    if (ret != 0) {
        crypto_wipe(plaintext.data(), plaintext.size());
        plaintext.clear();
        return false;
    }

    return true;
}

// ============================================================================
// FILE & DIRECTORY MANAGEMENT
// ============================================================================

void initialize() {
    if (!fs::exists(".rsa")) fs::create_directory(".rsa");
    if (!fs::exists("keys")) fs::create_directory("keys");
}

void ensure_keys_dir() {
    if (!fs::exists("keys")) {
        fs::create_directory("keys");
    }
}

// Generates a 256-bit (32-byte) hex key
std::string generate_hex_key() {
    std::vector<unsigned char> key_bytes;
    key_bytes.resize(32);
    generate_random_bytes(key_bytes, 32);

    return bytes_to_hex(key_bytes); 
}

/// @brief Loads the encryption key from a file. The key must be a 64-character hex string (32 bytes).
/// @return The encryption key in bytes as a vector of unsigned characters.
std::vector<unsigned char> load_key(const std::string& chat_id) {
    std::ifstream file("./keys/" + chat_id + ".key");

    if (!file) {
        throw std::runtime_error("Failed to open secret.key");
    }

    std::string hex_key;
    file >> hex_key;

    auto key = hex_to_bytes(hex_key);

    if (key.size() != 32) {
        throw std::runtime_error("Key must be exactly 32 bytes (64 hex chars)");
    }

    return key;
}

std::string getFullPublicKey() {
    std::ifstream file(".rsa/public_key.pem");
    if (!file) {
        return "Error: public_key.pem not found in .rsa/";
    }
    std::stringstream buffer;
    buffer << file.rdbuf();
    return buffer.str();
}

std::string getFullPrivateKey() {
    std::ifstream file(".rsa/private_key.pem");
    if (!file) {
        return "Error: private_key.pem not found in .rsa/";
    }
    std::stringstream buffer;
    buffer << file.rdbuf();
    return buffer.str();
}

// ============================================================================
// MESSAGE PROCESSING PIPELINE
// ============================================================================

std::string process_message(const std::string& input_json) {
    json response;
    
    try {
        json request = json::parse(input_json);

        if (!request.contains("mode")) {  // chat_id is always needed for key retrieval
            response["status"] = "error";
            response["message"] = "Missing required fields";
            return response.dump();
        }

        // Explicitly extract raw strings to prevent JSON quote corruption
        std::string mode = request["mode"].get<std::string>();

        ensure_keys_dir();

        // --------------------------------------------------------------------
        // Route: Generate Key
        // --------------------------------------------------------------------
        if (mode == "generate_key") {
            std::string new_key = generate_hex_key();
            std::ofstream key_file("./keys/" + request["chat_id"].get<std::string>() + ".key");
            
            if (!key_file) {
                response["status"] = "error";
                response["message"] = "Failed to create key file";
                return response.dump();
            }
            
            key_file << new_key;
            key_file.close();

            response["status"] = "success";
            response["message"] = "Key created successfully";
            response["key_value"] = new_key;
            return response.dump();
        } 
        
        // --------------------------------------------------------------------
        // Route: Create Key
        // --------------------------------------------------------------------
        else if (mode == "create_key") {
            if (!request.contains("key_input") || request["key_input"].get<std::string>().empty()) {
                response["status"] = "error";
                response["message"] = "No key value detected";
                return response.dump();
            }
            if (request["key_input"].get<std::string>().length() != 64) {
                response["status"] = "error";
                response["message"] = "The key must be a 32-byte value";
                return response.dump();
            }

            std::ofstream key_file("./keys/" + request["chat_id"].get<std::string>() + ".key");
            if (!key_file) {
                response["status"] = "error";
                response["message"] = "Failed to create key file";
                return response.dump();
            }
            
            key_file << request["key_input"].get<std::string>();
            key_file.close();

            response["status"] = "success";
            response["message"] = "Key created successfully";
            return response.dump();
        } 
        
        // --------------------------------------------------------------------
        // Route: Retrieve Key
        // --------------------------------------------------------------------
        else if (mode == "retrieve_key") {
            auto key = load_key(request["chat_id"].get<std::string>());
            response["status"] = "success";
            response["key_value"] = bytes_to_hex(key);
            crypto_wipe(key.data(), key.size());
            return response.dump();
        } 
        
        // --------------------------------------------------------------------
        // Route: RSA Keys
        // --------------------------------------------------------------------
        else if (mode == "get_public_key") {
            response["status"] = "success";
            response["public_key"] = getFullPublicKey();    // in pem format
            return response.dump();
        } 
        else if (mode == "get_private_key") {
            response["status"] = "success";
            response["private_key"] = getFullPrivateKey();  // in pem format
            return response.dump();
        } 
        
        // --------------------------------------------------------------------
        // Route: Encrypt / Decrypt
        // --------------------------------------------------------------------
        else if (mode == "encrypt" || mode == "decrypt") {
            auto key = load_key(request["chat_id"].get<std::string>()); // unique chatid

            if (key.size() != 32) {
                response["status"] = "error";
                response["message"] = "Key must be exactly 32 bytes (64 hex characters)";
                return response.dump();
            }

            if (mode == "encrypt") {
                std::string message = request["message"].get<std::string>();
                std::vector<unsigned char> plaintext(message.begin(), message.end());
                std::vector<unsigned char> nonce, ciphertext, tag;

                encrypt_message(plaintext, key, nonce, ciphertext, tag);

                response["status"] = "success";
                response["ciphertext"] = bytes_to_hex(ciphertext);
                response["iv"] = bytes_to_hex(nonce); 
                response["tag"] = bytes_to_hex(tag);
                
                crypto_wipe(plaintext.data(), plaintext.size());
                crypto_wipe(key.data(), key.size());
            } 
            else if (mode == "decrypt") {
                // extract raw strings here as well
                auto ciphertext = hex_to_bytes(request["ciphertext"].get<std::string>());
                auto nonce = hex_to_bytes(request["iv"].get<std::string>());
                auto tag = hex_to_bytes(request["tag"].get<std::string>());

                // Validate sizes to prevent silent memory crashes
                if (nonce.size() != 24 || tag.size() != 16) {
                    response["status"] = "error";
                    response["message"] = "Corrupted IV or Tag length";
                    crypto_wipe(key.data(), key.size());
                    return response.dump();
                }

                std::vector<unsigned char> plaintext;

                if (decrypt_message(ciphertext, key, nonce, tag, plaintext)) {
                    response["status"] = "success";
                    response["message"] = std::string(plaintext.begin(), plaintext.end());
                    crypto_wipe(plaintext.data(), plaintext.size());
                } else {
                    response["status"] = "error";
                    response["message"] = "Authentication failed or data corrupted";
                }
                crypto_wipe(key.data(), key.size());
            }
        } 
        
        // --------------------------------------------------------------------
        // Route: Unknown Mode
        // --------------------------------------------------------------------
        else {
            response["status"] = "error";
            response["message"] = "Invalid mode";
        }
    } 
    catch (const std::exception& e) {
        response["status"] = "error";
        response["message"] = std::string("Parse Error: ") + e.what();
    }

    return response.dump();
}

// ============================================================================
// MAIN FUNCTION (NATIVE MESSAGING HOST)
// ============================================================================

int main() {
    #ifdef _WIN32
        _setmode(_fileno(stdin), _O_BINARY);
        _setmode(_fileno(stdout), _O_BINARY);
    #endif
    
    while (true) {
        unsigned int length = 0;
        if (!std::cin.read(reinterpret_cast<char*>(&length), 4)) break;
        if (length > 1024 * 1024) break; 

        std::string message(length, '\0');
        if (!std::cin.read(&message[0], length)) break;

        std::string response = process_message(message);
        unsigned int response_len = response.length();

        std::cout.write(reinterpret_cast<char*>(&response_len), 4);
        std::cout << response << std::flush;
    }

    return 0;
}