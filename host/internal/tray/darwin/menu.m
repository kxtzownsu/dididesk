#import <AppKit/AppKit.h>
#include "menu.h"
#include "_cgo_export.h"

@interface ODMenuView : NSObject <NSMenuDelegate>
@property(nonatomic, readonly) NSMenu *menu;
@property(nonatomic) NSStatusItem *statusItem;
@property(nonatomic) NSImage *image;
@property(nonatomic) BOOL dimmed;
@property(nonatomic, readonly) uintptr_t handle;
@end

static __weak ODMenuView *latestView;

@implementation ODMenuView
- (instancetype)initWithHandle:(uintptr_t)handle {
  if ((self = [super init])) {
    _handle = handle;
    _menu = [[NSMenu alloc] initWithTitle:@"OpenDesk"];
    _menu.autoenablesItems = NO;
    _menu.delegate = self;
  }
  return self;
}

- (void)menuNeedsUpdate:(NSMenu *)menu {
  trayRender(self.handle);
}

- (void)choose:(NSMenuItem *)item {
  NSString *payload = item.representedObject;
  trayItemChosen(self.handle, (int)item.tag, (char *)payload.UTF8String);
}

- (void)applyIcon {
  NSStatusBarButton *button = self.statusItem.button;
  button.image = self.image;
  button.title = self.image ? @"" : @"OpenDesk";
  button.appearsDisabled = self.dimmed;
}
@end

static ODMenuView *viewFrom(void *view) {
  return (__bridge ODMenuView *)view;
}

void *trayViewCreate(uintptr_t handle) {
  @autoreleasepool {
    [NSApplication sharedApplication];
    ODMenuView *view = [[ODMenuView alloc] initWithHandle:handle];
    latestView = view;
    return (__bridge_retained void *)view;
  }
}

void trayViewRelease(void *view) {
  @autoreleasepool {
    ODMenuView *released = (__bridge_transfer ODMenuView *)view;
    if (released.statusItem) {
      [NSStatusBar.systemStatusBar removeStatusItem:released.statusItem];
    }
  }
}

void trayViewShowStatusItem(void *view) {
  @autoreleasepool {
    ODMenuView *shown = viewFrom(view);
    shown.statusItem =
        [NSStatusBar.systemStatusBar statusItemWithLength:NSVariableStatusItemLength];
    shown.statusItem.menu = shown.menu;
    [shown applyIcon];
  }
}

void trayViewClear(void *view) {
  @autoreleasepool {
    [viewFrom(view).menu removeAllItems];
  }
}

void trayViewAddItem(void *view, const char *title, int command, const char *payload,
                     bool checked) {
  @autoreleasepool {
    ODMenuView *target = viewFrom(view);
    NSMenuItem *item = [[NSMenuItem alloc] initWithTitle:@(title) action:NULL keyEquivalent:@""];
    item.tag = command;
    item.representedObject = @(payload);
    item.enabled = command != 0;
    item.state = checked ? NSControlStateValueOn : NSControlStateValueOff;
    if (command != 0) {
      item.target = target;
      item.action = @selector(choose:);
    }
    [target.menu addItem:item];
  }
}

void trayViewAddSeparator(void *view) {
  @autoreleasepool {
    [viewFrom(view).menu addItem:NSMenuItem.separatorItem];
  }
}

bool trayViewSetIcon(void *view, const char *asset, const char *symbol, const char *description,
                     bool dimmed) {
  @autoreleasepool {
    ODMenuView *target = viewFrom(view);
    NSImage *image = asset[0] ? [NSBundle.mainBundle imageForResource:@(asset)] : nil;
    image.accessibilityDescription = @(description);
    if (!image) {
      image = [NSImage imageWithSystemSymbolName:@(symbol) accessibilityDescription:@(description)];
    }
    image.template = YES;
    target.image = image;
    target.dimmed = dimmed;
    [target applyIcon];
    return image != nil;
  }
}

void trayViewOpenMenu(void *view) {
  @autoreleasepool {
    NSMenu *menu = viewFrom(view).menu;
    [menu.delegate menuNeedsUpdate:menu];
  }
}

int trayViewIconWidth(void *view) {
  return (int)viewFrom(view).image.size.width;
}

int trayViewIconScales(void *view) {
  return (int)viewFrom(view).image.representations.count;
}

int trayViewItemCount(void *view) {
  return (int)viewFrom(view).menu.numberOfItems;
}

char *trayViewItemTitle(void *view, int index) {
  @autoreleasepool {
    return strdup([viewFrom(view).menu itemAtIndex:index].title.UTF8String);
  }
}

bool trayViewItemChecked(void *view, int index) {
  @autoreleasepool {
    return [viewFrom(view).menu itemAtIndex:index].state == NSControlStateValueOn;
  }
}

void trayViewChooseItem(void *view, int index) {
  @autoreleasepool {
    [viewFrom(view).menu performActionForItemAtIndex:index];
  }
}

bool trayScreenRecordingGranted(void) {
  return CGPreflightScreenCaptureAccess();
}

bool trayAccessibilityGranted(void) {
  return AXIsProcessTrusted();
}

bool trayOnMainThread(void) {
  return NSThread.isMainThread;
}

void trayRunLoop(void) {
  @autoreleasepool {
    [NSApplication sharedApplication];
    [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
    [NSApp run];
  }
}

void trayStopRunLoop(void) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (!NSApp.running) {
      trayStopRunLoop();
      return;
    }
    [latestView.menu cancelTracking];
    [NSApp stop:nil];
    [NSApp postEvent:[NSEvent otherEventWithType:NSEventTypeApplicationDefined
                                        location:NSZeroPoint
                                   modifierFlags:0
                                       timestamp:0
                                    windowNumber:0
                                         context:nil
                                         subtype:0
                                           data1:0
                                           data2:0]
             atStart:YES];
  });
}

void trayRenderOnMainThread(uintptr_t handle) {
  dispatch_async(dispatch_get_main_queue(), ^{
    trayRender(handle);
  });
}

static NSPasteboard *pasteboardNamed(const char *name) {
  return name[0] ? [NSPasteboard pasteboardWithName:@(name)] : NSPasteboard.generalPasteboard;
}

void trayCopyText(const char *pasteboard, const char *text) {
  @autoreleasepool {
    NSPasteboard *board = pasteboardNamed(pasteboard);
    NSPasteboardType concealed = @"org.nspasteboard.ConcealedType";
    [board declareTypes:@[ NSPasteboardTypeString, concealed ] owner:nil];
    [board setString:@(text) forType:NSPasteboardTypeString];
    [board setString:@"" forType:concealed];
  }
}

char *trayTakeText(const char *pasteboard) {
  @autoreleasepool {
    NSPasteboard *board = pasteboardNamed(pasteboard);
    NSString *text = [board stringForType:NSPasteboardTypeString];
    char *copy = strdup(text ? text.UTF8String : "");
    [board releaseGlobally];
    return copy;
  }
}

void trayOpenURL(const char *url) {
  @autoreleasepool {
    [NSWorkspace.sharedWorkspace openURL:[NSURL URLWithString:@(url)]];
  }
}
