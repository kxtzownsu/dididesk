#import <Foundation/Foundation.h>
#import <ServiceManagement/ServiceManagement.h>
#include "loginitem.h"

static char *describe(NSError *error) {
  return strdup(error.localizedDescription.UTF8String);
}

bool loginItemInAppBundle(void) {
  @autoreleasepool {
    if (@available(macOS 13.0, *)) {
      NSBundle *bundle = NSBundle.mainBundle;
      return bundle.bundleIdentifier != nil && [bundle.bundlePath.pathExtension isEqual:@"app"];
    }
    return false;
  }
}

int loginItemStatus(void) {
  @autoreleasepool {
    if (@available(macOS 13.0, *)) {
      switch (SMAppService.mainAppService.status) {
      case SMAppServiceStatusEnabled:
        return loginItemEnabled;
      case SMAppServiceStatusRequiresApproval:
        return loginItemRequiresApproval;
      case SMAppServiceStatusNotRegistered:
        return loginItemNotRegistered;
      case SMAppServiceStatusNotFound:
        return loginItemNotFound;
      }
    }
    return loginItemNotFound;
  }
}

char *loginItemRegister(void) {
  @autoreleasepool {
    if (@available(macOS 13.0, *)) {
      NSError *error = nil;
      return [SMAppService.mainAppService registerAndReturnError:&error] ? NULL : describe(error);
    }
    return strdup("macOS 13 or newer is required");
  }
}

char *loginItemUnregister(void) {
  @autoreleasepool {
    if (@available(macOS 13.0, *)) {
      NSError *error = nil;
      return [SMAppService.mainAppService unregisterAndReturnError:&error] ? NULL : describe(error);
    }
    return strdup("macOS 13 or newer is required");
  }
}
