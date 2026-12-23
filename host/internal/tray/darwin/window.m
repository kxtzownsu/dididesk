#import <AppKit/AppKit.h>
#include "menu.h"
#include "window.h"
#include "_cgo_export.h"

static const CGFloat panelWidth = 440;
static const CGFloat panelMargin = 20;
static const CGFloat contentWidth = panelWidth - 2 * panelMargin;

static void installEditMenu(void) {
  if (NSApp.mainMenu) {
    return;
  }
  NSMenu *edit = [[NSMenu alloc] initWithTitle:@"Edit"];
  [edit addItemWithTitle:@"Undo" action:NSSelectorFromString(@"undo:") keyEquivalent:@"z"];
  [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
  [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
  [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
  [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
  [edit addItemWithTitle:@"Close" action:@selector(performClose:) keyEquivalent:@"w"];
  NSMenuItem *holder = [[NSMenuItem alloc] init];
  holder.submenu = edit;
  NSMenu *main = [[NSMenu alloc] init];
  [main addItem:holder];
  NSApp.mainMenu = main;
}

static NSTextField *wrappingLabel(NSString *text) {
  NSTextField *label = [NSTextField wrappingLabelWithString:text];
  label.preferredMaxLayoutWidth = contentWidth;
  [label.widthAnchor constraintEqualToConstant:contentWidth].active = YES;
  return label;
}

@interface ODPanel : NSObject <NSWindowDelegate>
@property(nonatomic, readonly) NSWindow *window;
@property(nonatomic, readonly) NSStackView *stack;
@property(nonatomic, readonly) uintptr_t handle;
@property(nonatomic) BOOL presented;
@end

@implementation ODPanel
- (instancetype)initWithHandle:(uintptr_t)handle heading:(NSString *)heading {
  if ((self = [super init])) {
    [NSApplication sharedApplication];
    installEditMenu();
    _handle = handle;
    _window =
        [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, panelWidth, panelWidth)
                                    styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable
                                      backing:NSBackingStoreBuffered
                                        defer:YES];
    _window.releasedWhenClosed = NO;
    _window.title = @"Dididesk";
    _window.delegate = self;
    _stack = [[NSStackView alloc] init];
    _stack.orientation = NSUserInterfaceLayoutOrientationVertical;
    _stack.alignment = NSLayoutAttributeLeading;
    _stack.spacing = 12;
    _stack.edgeInsets = NSEdgeInsetsMake(panelMargin, panelMargin, panelMargin, panelMargin);
    [_stack.widthAnchor constraintEqualToConstant:panelWidth].active = YES;
    _window.contentView = _stack;
    NSTextField *title = wrappingLabel(heading);
    title.font = [NSFont boldSystemFontOfSize:15];
    [_stack addArrangedSubview:title];
  }
  return self;
}

- (NSButton *)button:(NSString *)title action:(SEL)action key:(NSString *)key {
  NSButton *button = [NSButton buttonWithTitle:title target:self action:action];
  button.keyEquivalent = key;
  return button;
}

- (void)addButtons:(NSArray<NSButton *> *)buttons {
  NSStackView *row = [[NSStackView alloc] init];
  for (NSButton *button in buttons) {
    [row addView:button inGravity:NSStackViewGravityTrailing];
  }
  [row.widthAnchor constraintEqualToConstant:contentWidth].active = YES;
  [self.stack addArrangedSubview:row];
  [self fit];
}

- (void)fit {
  [self.stack layoutSubtreeIfNeeded];
  [self.window setContentSize:self.stack.fittingSize];
}

- (void)windowWillClose:(NSNotification *)notification {
  self.presented = NO;
}
@end

@interface ODServerPanel : ODPanel
@property(nonatomic, readonly) NSTextField *field;
@property(nonatomic, readonly) NSTextField *status;
@property(nonatomic, readonly) NSButton *connect;
@end

@implementation ODServerPanel
- (instancetype)initWithHandle:(uintptr_t)handle {
  if ((self = [super initWithHandle:handle heading:@"Connect to your Dididesk server"])) {
    [self.stack addArrangedSubview:wrappingLabel(
                                       @"Dididesk needs the address of the server you'll use to "
                                       @"reach this Mac. It's the web address you sign in to, such "
                                       @"as:\nhttps://desk.example.com")];
    _field = [NSTextField textFieldWithString:@""];
    _field.placeholderString = @"https://desk.example.com";
    _field.usesSingleLineMode = YES;
    _field.cell.scrollable = YES;
    [_field.widthAnchor constraintEqualToConstant:contentWidth].active = YES;
    [self.stack addArrangedSubview:_field];
    _status = wrappingLabel(@"");
    _status.hidden = YES;
    [self.stack addArrangedSubview:_status];
    _connect = [self button:@"Connect" action:@selector(submit) key:@"\r"];
    [self addButtons:@[ [self button:@"Not Now" action:@selector(dismiss) key:@"\033"], _connect ]];
    self.window.initialFirstResponder = _field;
  }
  return self;
}

- (void)showStatus:(NSString *)text color:(NSColor *)color {
  self.status.stringValue = text;
  self.status.textColor = color;
  self.status.hidden = text.length == 0;
  [self fit];
}

- (void)submit {
  trayServerSubmitted(self.handle, (char *)self.field.stringValue.UTF8String);
}

- (void)dismiss {
  [self.window close];
}
@end

@interface ODSecretPanel : ODPanel
@property(nonatomic, readonly) NSTextField *code;
@property(nonatomic, readonly) NSButton *copying;
@property(nonatomic, copy) NSString *value;
@end

@implementation ODSecretPanel
- (void)addCodeWithSize:(CGFloat)size {
  _code = wrappingLabel(@"");
  _code.font = [NSFont monospacedSystemFontOfSize:size weight:NSFontWeightMedium];
  _code.alignment = NSTextAlignmentCenter;
  [self.stack addArrangedSubview:_code];
}

- (void)addNote:(NSString *)text {
  NSTextField *note = wrappingLabel(text);
  note.textColor = NSColor.secondaryLabelColor;
  [self.stack addArrangedSubview:note];
}

- (void)addButtonsAfter:(NSButton *)other {
  _copying = [self button:@"Copy Code" action:@selector(copyCode) key:@"\r"];
  [self addButtons:@[ other, _copying ]];
}

- (void)showCode:(NSString *)value {
  if (![value isEqual:self.value]) {
    self.value = value;
    self.copying.title = @"Copy Code";
  }
  self.code.stringValue = value;
  [self fit];
}

- (void)copyCode {
  trayCodeCopied(self.handle, (char *)self.value.UTF8String);
  self.copying.title = @"Copied";
}

- (void)dismiss {
  [self.window close];
}
@end

@interface ODCodePanel : ODSecretPanel
@property(nonatomic, readonly) NSTextField *address;
@end

@implementation ODCodePanel
- (instancetype)initWithHandle:(uintptr_t)handle {
  if ((self = [super initWithHandle:handle heading:@"Pair this Mac"])) {
    [self.stack addArrangedSubview:wrappingLabel(@"In a browser, open this page and sign in:")];
    _address = wrappingLabel(@"");
    [self.stack addArrangedSubview:_address];
    [self.stack addArrangedSubview:wrappingLabel(@"Then enter this code:")];
    [self addCodeWithSize:22];
    [self addNote:@"A code works for 5 minutes. A new one appears here when it runs out."];
    [self addButtonsAfter:[self button:@"Done" action:@selector(dismiss) key:@"\033"]];
  }
  return self;
}
@end

@interface ODRecoveryPanel : ODSecretPanel
@end

@implementation ODRecoveryPanel
- (instancetype)initWithHandle:(uintptr_t)handle {
  if ((self = [super initWithHandle:handle heading:@"Save your recovery code"])) {
    [self.stack
        addArrangedSubview:
            wrappingLabel(@"It lets you add another browser later, without anyone at this Mac.")];
    [self addCodeWithSize:18];
    [self addNote:@"It's shown only once, so keep it somewhere private. Don't share it or let "
                  @"anyone else see it: it's a key to this Mac."];
    [self addButtonsAfter:[self button:@"I've Saved It" action:@selector(saved) key:@""]];
  }
  return self;
}

- (void)saved {
  trayRecoverySaved(self.handle);
  [self.window close];
}
@end

static ODPanel *panelFrom(void *panel) {
  return (__bridge ODPanel *)panel;
}

void *trayServerPanelCreate(uintptr_t handle) {
  @autoreleasepool {
    return (__bridge_retained void *)[[ODServerPanel alloc] initWithHandle:handle];
  }
}

void trayServerPanelFill(void *panel, const char *address) {
  @autoreleasepool {
    ODServerPanel *server = (ODServerPanel *)panelFrom(panel);
    if (server.presented) {
      return;
    }
    server.field.stringValue = @(address);
    server.connect.enabled = YES;
    [server showStatus:@"" color:NSColor.labelColor];
  }
}

void trayServerPanelPending(void *panel) {
  @autoreleasepool {
    ODServerPanel *server = (ODServerPanel *)panelFrom(panel);
    server.connect.enabled = NO;
    [server showStatus:@"Connecting…" color:NSColor.secondaryLabelColor];
  }
}

void trayServerPanelFailed(void *panel, const char *message) {
  @autoreleasepool {
    ODServerPanel *server = (ODServerPanel *)panelFrom(panel);
    server.connect.enabled = YES;
    [server showStatus:@(message) color:NSColor.systemRedColor];
  }
}

void *trayCodePanelCreate(uintptr_t handle) {
  @autoreleasepool {
    return (__bridge_retained void *)[[ODCodePanel alloc] initWithHandle:handle];
  }
}

void trayCodePanelFill(void *panel, const char *code, const char *address) {
  @autoreleasepool {
    ODCodePanel *shown = (ODCodePanel *)panelFrom(panel);
    shown.address.stringValue = @(address);
    [shown showCode:@(code)];
  }
}

void *trayRecoveryPanelCreate(uintptr_t handle) {
  @autoreleasepool {
    return (__bridge_retained void *)[[ODRecoveryPanel alloc] initWithHandle:handle];
  }
}

void trayRecoveryPanelFill(void *panel, const char *code) {
  @autoreleasepool {
    [(ODRecoveryPanel *)panelFrom(panel) showCode:@(code)];
  }
}

void trayPanelPresent(void *panel, bool takeFocus) {
  @autoreleasepool {
    ODPanel *shown = panelFrom(panel);
    shown.presented = YES;
    dispatch_async(dispatch_get_main_queue(), ^{
      if (!shown.presented) {
        return;
      }
      if (!shown.window.visible) {
        [shown.window center];
      }
      if (takeFocus) {
        trayActivate();
        [shown.window makeKeyAndOrderFront:nil];
      }
      [shown.window orderFrontRegardless];
    });
  }
}

bool trayPanelPresented(void *panel) {
  return panelFrom(panel).presented;
}

bool trayPanelClose(void *panel) {
  @autoreleasepool {
    ODPanel *closed = panelFrom(panel);
    if (!closed.presented) {
      return false;
    }
    closed.presented = NO;
    [closed.window close];
    return true;
  }
}

void trayPanelRelease(void *panel) {
  @autoreleasepool {
    ODPanel *released = (__bridge_transfer ODPanel *)panel;
    released.presented = NO;
    [released.window close];
  }
}

static void describeView(NSView *view, NSMutableArray<NSString *> *lines) {
  if (view.hidden) {
    return;
  }
  if ([view isKindOfClass:NSButton.class]) {
    NSButton *button = (NSButton *)view;
    NSString *key = [button.keyEquivalent isEqual:@"\r"]     ? @"return"
                    : [button.keyEquivalent isEqual:@"\033"] ? @"escape"
                                                             : button.keyEquivalent;
    [lines addObject:[NSString stringWithFormat:@"button %@ [%@]%@", button.title, key,
                                                button.enabled ? @"" : @" disabled"]];
  } else if ([view isKindOfClass:NSTextField.class]) {
    NSTextField *field = (NSTextField *)view;
    [lines addObject:[NSString stringWithFormat:@"%@ %@", field.editable ? @"field" : @"label",
                                                field.stringValue]];
  } else {
    for (NSView *child in view.subviews) {
      describeView(child, lines);
    }
  }
}

char *trayPanelDescribe(void *panel) {
  @autoreleasepool {
    NSMutableArray<NSString *> *lines = [NSMutableArray array];
    describeView(panelFrom(panel).stack, lines);
    return strdup([lines componentsJoinedByString:@"\n"].UTF8String);
  }
}

void trayPanelType(void *panel, const char *text) {
  @autoreleasepool {
    ((ODServerPanel *)panelFrom(panel)).field.stringValue = @(text);
  }
}

static NSButton *buttonTitled(NSView *view, NSString *title) {
  if ([view isKindOfClass:NSButton.class] && [((NSButton *)view).title isEqual:title]) {
    return (NSButton *)view;
  }
  for (NSView *child in view.subviews) {
    NSButton *found = buttonTitled(child, title);
    if (found) {
      return found;
    }
  }
  return nil;
}

void trayPanelClick(void *panel, const char *button) {
  @autoreleasepool {
    [buttonTitled(panelFrom(panel).stack, @(button)) performClick:nil];
  }
}

char *trayEditShortcuts(void) {
  @autoreleasepool {
    NSMutableArray<NSString *> *shortcuts = [NSMutableArray array];
    for (NSMenuItem *item in NSApp.mainMenu.itemArray.firstObject.submenu.itemArray) {
      [shortcuts addObject:[NSString stringWithFormat:@"%@ %@", item.keyEquivalent,
                                                      NSStringFromSelector(item.action)]];
    }
    return strdup([shortcuts componentsJoinedByString:@"\n"].UTF8String);
  }
}
