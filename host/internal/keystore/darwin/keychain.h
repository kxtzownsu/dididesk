#include <Security/Security.h>
#include <stdbool.h>

OSStatus keychainDisableInteraction(void);
OSStatus keychainInteractionAllowed(Boolean *allowed);
OSStatus keychainRead(const char *service, const char *account, CFDataRef *value);
OSStatus keychainAdd(const char *service, const char *account, const void *value, size_t length);
OSStatus keychainUpdate(const char *service, const char *account, const void *value, size_t length);
OSStatus keychainDelete(const char *service, const char *account);
