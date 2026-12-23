#include <stdbool.h>

enum {
  loginItemNotRegistered,
  loginItemEnabled,
  loginItemRequiresApproval,
  loginItemNotFound,
};

bool loginItemInAppBundle(void);
int loginItemStatus(void);
char *loginItemRegister(void);
char *loginItemUnregister(void);
