#include "keychain.h"

static CFMutableDictionaryRef newDictionary(void) {
  return CFDictionaryCreateMutable(kCFAllocatorDefault, 0, &kCFTypeDictionaryKeyCallBacks,
                                   &kCFTypeDictionaryValueCallBacks);
}

static void setString(CFMutableDictionaryRef dictionary, CFStringRef key, const char *text) {
  CFStringRef value = CFStringCreateWithCString(kCFAllocatorDefault, text, kCFStringEncodingUTF8);
  if (value != NULL) {
    CFDictionarySetValue(dictionary, key, value);
    CFRelease(value);
  }
}

static void setData(CFMutableDictionaryRef dictionary, const void *bytes, size_t length) {
  CFDataRef data = CFDataCreate(kCFAllocatorDefault, bytes, (CFIndex)length);
  CFDictionarySetValue(dictionary, kSecValueData, data);
  CFRelease(data);
}

static CFMutableDictionaryRef newItemQuery(const char *service, const char *account) {
  CFMutableDictionaryRef query = newDictionary();
  CFDictionarySetValue(query, kSecClass, kSecClassGenericPassword);
  CFDictionarySetValue(query, kSecAttrSynchronizable, kCFBooleanFalse);
  setString(query, kSecAttrService, service);
  setString(query, kSecAttrAccount, account);
  return query;
}

OSStatus keychainDisableInteraction(void) {
  return SecKeychainSetUserInteractionAllowed(false);
}

OSStatus keychainInteractionAllowed(Boolean *allowed) {
  return SecKeychainGetUserInteractionAllowed(allowed);
}

OSStatus keychainRead(const char *service, const char *account, CFDataRef *value) {
  CFMutableDictionaryRef query = newItemQuery(service, account);
  CFDictionarySetValue(query, kSecReturnData, kCFBooleanTrue);
  CFDictionarySetValue(query, kSecMatchLimit, kSecMatchLimitOne);
  OSStatus status = SecItemCopyMatching(query, (CFTypeRef *)value);
  CFRelease(query);
  return status;
}

OSStatus keychainAdd(const char *service, const char *account, const void *value, size_t length) {
  CFMutableDictionaryRef item = newItemQuery(service, account);
  CFDictionarySetValue(item, kSecAttrAccessible, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly);
  setData(item, value, length);
  OSStatus status = SecItemAdd(item, NULL);
  CFRelease(item);
  return status;
}

OSStatus keychainUpdate(const char *service, const char *account, const void *value,
                        size_t length) {
  CFMutableDictionaryRef query = newItemQuery(service, account);
  CFMutableDictionaryRef changes = newDictionary();
  setData(changes, value, length);
  OSStatus status = SecItemUpdate(query, changes);
  CFRelease(changes);
  CFRelease(query);
  return status;
}

static OSStatus deleteFromOtherBuild(const char *service, const char *account) {
  SecKeychainItemRef item = NULL;
  OSStatus status = SecKeychainFindGenericPassword(
      NULL, (UInt32)strlen(service), service, (UInt32)strlen(account), account, NULL, NULL, &item);
  if (status != errSecSuccess) {
    return status;
  }
  status = SecKeychainItemDelete(item);
  CFRelease(item);
  return status;
}

OSStatus keychainDelete(const char *service, const char *account) {
  CFMutableDictionaryRef query = newItemQuery(service, account);
  OSStatus status = SecItemDelete(query);
  CFRelease(query);
  return status == errSecInvalidOwnerEdit ? deleteFromOtherBuild(service, account) : status;
}
