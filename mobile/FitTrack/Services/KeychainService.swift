import Foundation
import Security

/// Secure Keychain storage for device-specific credential persistence
class KeychainService {
    static let shared = KeychainService()
    
    private let serviceName = "com.pulse.app"
    
    private init() {}
    
    // MARK: - Email Storage
    
    func saveEmail(_ email: String) {
        save(key: "remembered_email", value: email)
    }
    
    func getEmail() -> String? {
        return get(key: "remembered_email")
    }
    
    func deleteEmail() {
        delete(key: "remembered_email")
    }
    
    // MARK: - Remember Me Flag
    
    func setRememberMe(_ remember: Bool) {
        if remember {
            save(key: "remember_device", value: "true")
        } else {
            delete(key: "remember_device")
        }
    }
    
    func shouldRemember() -> Bool {
        return get(key: "remember_device") == "true"
    }
    
    // MARK: - Device ID
    
    func getDeviceId() -> String {
        if let existingId = get(key: "device_id") {
            return existingId
        }
        
        // Generate and store a unique device ID
        let newId = UUID().uuidString
        save(key: "device_id", value: newId)
        return newId
    }
    
    // MARK: - Clear All
    
    func clearAll() {
        delete(key: "remembered_email")
        delete(key: "remember_device")
        // Keep device_id for analytics
    }
    
    // MARK: - Private Keychain Operations
    
    private func save(key: String, value: String) {
        guard let data = value.data(using: .utf8) else { return }
        
        // Delete existing item first
        delete(key: key)
        
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: serviceName,
            kSecAttrAccount as String: key,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock
        ]
        
        let status = SecItemAdd(query as CFDictionary, nil)
        if status != errSecSuccess {
            print("⚠️ Keychain save failed: \(status)")
        }
    }
    
    private func get(key: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: serviceName,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        
        guard status == errSecSuccess,
              let data = result as? Data,
              let value = String(data: data, encoding: .utf8) else {
            return nil
        }
        
        return value
    }
    
    private func delete(key: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: serviceName,
            kSecAttrAccount as String: key
        ]
        
        SecItemDelete(query as CFDictionary)
    }
}

