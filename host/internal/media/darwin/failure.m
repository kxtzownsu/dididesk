#include "failure.h"

#import <ScreenCaptureKit/ScreenCaptureKit.h>

static od_failure_kind kind_of(NSError *error) {
  if (![error.domain isEqualToString:SCStreamErrorDomain])
    return OD_FAILURE_OTHER;
  switch (error.code) {
  case SCStreamErrorUserDeclined:
    return OD_FAILURE_PERMISSION;
  case SCStreamErrorUserStopped:
    return OD_FAILURE_STOPPED_BY_USER;
  case SCStreamErrorNoDisplayList:
  case SCStreamErrorNoCaptureSource:
    return OD_FAILURE_NO_DISPLAY;
  default:
    return OD_FAILURE_OTHER;
  }
}

od_failure od_failure_from_error(NSError *error) {
  NSString *summary = [NSString
      stringWithFormat:@"%@ (%@ %ld)", error.localizedDescription, error.domain, (long)error.code];
  od_failure failure = od_failure_with_message(summary.UTF8String);
  failure.kind = kind_of(error);
  return failure;
}

od_failure od_failure_with_message(const char *message) {
  od_failure failure = {.kind = OD_FAILURE_OTHER};
  strlcpy(failure.message, message, sizeof(failure.message));
  return failure;
}

od_failure od_failure_no_display(void) {
  od_failure failure = od_failure_with_message("the shared display was not found");
  failure.kind = OD_FAILURE_NO_DISPLAY;
  return failure;
}
