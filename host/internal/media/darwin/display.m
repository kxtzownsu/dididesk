#include "capture.h"
#include "failure.h"

#import <CoreGraphics/CoreGraphics.h>
#import <ScreenCaptureKit/ScreenCaptureKit.h>

static const int64_t lookup_timeout = 5 * NSEC_PER_SEC;

bool od_capture_permitted(void) {
  return CGPreflightScreenCaptureAccess();
}

od_display_state od_display_current(void) {
  od_display_state state = {.identifier = CGMainDisplayID()};
  CGDisplayModeRef mode = CGDisplayCopyDisplayMode(state.identifier);
  if (mode) {
    state.width = (int)CGDisplayModeGetPixelWidth(mode);
    state.height = (int)CGDisplayModeGetPixelHeight(mode);
    CGDisplayModeRelease(mode);
  }
  return state;
}

static SCDisplay *find_display(SCShareableContent *content, CGDirectDisplayID identifier) {
  for (SCDisplay *display in content.displays) {
    if (display.displayID == identifier)
      return display;
  }
  return nil;
}

static void measure_pixels(SCContentFilter *filter, od_display *display) {
  if (@available(macOS 14.0, *)) {
    display->width = (int)lround(filter.contentRect.size.width * filter.pointPixelScale);
    display->height = (int)lround(filter.contentRect.size.height * filter.pointPixelScale);
    return;
  }
  od_display_state state = od_display_current();
  display->width = state.width;
  display->height = state.height;
}

od_failure od_display_find(uint32_t identifier, od_display *found) {
  @autoreleasepool {
    dispatch_semaphore_t answered = dispatch_semaphore_create(0);
    __block SCShareableContent *content = nil;
    __block NSError *error = nil;
    [SCShareableContent
        getShareableContentWithCompletionHandler:^(SCShareableContent *received, NSError *failure) {
          content = received;
          error = failure;
          dispatch_semaphore_signal(answered);
        }];
    if (dispatch_semaphore_wait(answered, dispatch_time(DISPATCH_TIME_NOW, lookup_timeout)))
      return od_failure_with_message("listing displays timed out");
    if (error)
      return od_failure_from_error(error);
    SCDisplay *display = find_display(content, identifier);
    if (!display)
      return od_failure_no_display();
    SCContentFilter *filter = [[SCContentFilter alloc] initWithDisplay:display
                                                      excludingWindows:@[]];
    found->identifier = display.displayID;
    measure_pixels(filter, found);
    if (found->width <= 0 || found->height <= 0)
      return od_failure_with_message("the main display has no size");
    found->filter = CFBridgingRetain(filter);
    return (od_failure){0};
  }
}

void od_display_release(od_display display) {
  CFRelease(display.filter);
}
