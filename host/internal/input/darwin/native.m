#import <AppKit/AppKit.h>
#include <IOKit/hidsystem/IOLLEvent.h>
#include "native.h"

CGEventRef createMediaEvent(int keyType, bool down, bool repeat) {
  @autoreleasepool {
    NSInteger state = down ? NX_KEYDOWN : NX_KEYUP;
    NSEvent *event =
        [NSEvent otherEventWithType:NSEventTypeSystemDefined
                           location:NSZeroPoint
                      modifierFlags:state << 8
                          timestamp:0
                       windowNumber:0
                            context:nil
                            subtype:NX_SUBTYPE_AUX_CONTROL_BUTTONS
                              data1:(keyType << 16) | (state << 8) | (repeat ? 1 : 0)data2:-1];
    CGEventRef built = event.CGEvent;
    return built ? CGEventCreateCopy(built) : NULL;
  }
}

long mediaEventData(CGEventRef event) {
  @autoreleasepool {
    return [NSEvent eventWithCGEvent:event].data1;
  }
}

double doubleClickSeconds(void) {
  return NSEvent.doubleClickInterval;
}
