#import <AppKit/AppKit.h>
#include "menu.h"
#include "window.h"
#include "_cgo_export.h"

static const CGFloat windowWidth = 480;
static const CGFloat pictureHeight = 204;
static const CGFloat windowMargin = 24;
static const CGFloat cardMargin = 16;
static const CGFloat contentWidth = windowWidth - 2 * windowMargin;
static const CGFloat cardWidth = contentWidth - 2 * cardMargin;
static const CGFloat titlebarHeight = 28;
static const CGFloat screenMargin = 40;
static const NSTimeInterval permissionCheckInterval = 2;

static NSColor *rgb(uint32_t value) {
  return [NSColor colorWithSRGBRed:((value >> 16) & 255) / 255.0
                             green:((value >> 8) & 255) / 255.0
                              blue:(value & 255) / 255.0
                             alpha:1];
}

static NSColor *toneColor(NSString *tone) {
  if ([tone isEqual:@"good"]) {
    return rgb(0x63dfa0);
  }
  return [tone isEqual:@"warn"] ? rgb(0xf3bd55) : rgb(0x8a859b);
}

@interface ODPicture : NSView
@property(nonatomic) NSImage *image;
@end

@implementation ODPicture
- (void)drawRect:(NSRect)dirtyRect {
  NSGraphicsContext.currentContext.imageInterpolation = NSImageInterpolationNone;
  [self.image drawInRect:self.bounds];
}

- (BOOL)mouseDownCanMoveWindow {
  return YES;
}
@end

@interface ODScreenMark : NSView
@property(nonatomic) NSColor *color;
@property(nonatomic) BOOL lit;
@end

@implementation ODScreenMark
- (NSSize)intrinsicContentSize {
  return NSMakeSize(14, 14);
}

- (BOOL)isFlipped {
  return YES;
}

- (void)drawRect:(NSRect)dirtyRect {
  [self.color set];
  NSRect screen = NSMakeRect(0, 0, 14, 10);
  if (self.lit) {
    NSRectFill(screen);
  } else {
    NSFrameRectWithWidth(screen, 2);
  }
  [[self.color colorWithAlphaComponent:0.5] set];
  NSRectFillUsingOperation(NSMakeRect(6, 10, 2, 2), NSCompositingOperationSourceOver);
  NSRectFillUsingOperation(NSMakeRect(2, 12, 10, 2), NSCompositingOperationSourceOver);
}
@end

@interface ODSwitch : NSSwitch
@property(nonatomic) NSDictionary *described;
@end

@implementation ODSwitch
@end

@interface ODColumn : NSStackView
@end

@implementation ODColumn
- (BOOL)isFlipped {
  return YES;
}
@end

static NSStackView *column(CGFloat spacing) {
  ODColumn *stack = [[ODColumn alloc] init];
  stack.orientation = NSUserInterfaceLayoutOrientationVertical;
  stack.alignment = NSLayoutAttributeLeading;
  stack.spacing = spacing;
  return stack;
}

static void fixWidth(NSView *view, CGFloat width) {
  [view.widthAnchor constraintEqualToConstant:width].active = YES;
}

static NSTextField *label(NSString *text, NSFont *font, NSColor *color, CGFloat width) {
  NSTextField *made = [NSTextField wrappingLabelWithString:text];
  made.font = font;
  made.textColor = color;
  made.selectable = NO;
  made.preferredMaxLayoutWidth = width;
  fixWidth(made, width);
  return made;
}

@interface ODWindow : NSObject <NSWindowDelegate>
@property(nonatomic, readonly) NSWindow *window;
@property(nonatomic, readonly) NSStackView *content;
@property(nonatomic, readonly) NSTextField *field;
@property(nonatomic, readonly) uintptr_t handle;
@property(nonatomic, readonly) BOOL main;
@property(nonatomic) BOOL fieldShown;
@property(nonatomic) BOOL placed;
@property(nonatomic) NSTimer *timer;
@end

@implementation ODWindow
- (instancetype)initWithHandle:(uintptr_t)handle title:(NSString *)title main:(BOOL)main {
  if ((self = [super init])) {
    [NSApplication sharedApplication];
    _handle = handle;
    _main = main;
    NSWindowStyleMask style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                              NSWindowStyleMaskMiniaturizable |
                              NSWindowStyleMaskFullSizeContentView;
    _window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, windowWidth, windowWidth)
                                          styleMask:style
                                            backing:NSBackingStoreBuffered
                                              defer:YES];
    _window.releasedWhenClosed = NO;
    _window.title = title;
    _window.titlebarAppearsTransparent = YES;
    _window.titleVisibility = main ? NSWindowTitleHidden : NSWindowTitleVisible;
    _window.movableByWindowBackground = YES;
    _window.appearance = [NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
    _window.backgroundColor = rgb(0x0c0b11);
    _window.delegate = self;

    _content = column(12);
    NSScrollView *scroll = [[NSScrollView alloc] init];
    scroll.drawsBackground = NO;
    scroll.hasVerticalScroller = YES;
    scroll.autohidesScrollers = YES;
    scroll.automaticallyAdjustsContentInsets = NO;
    scroll.documentView = _content;
    _content.translatesAutoresizingMaskIntoConstraints = NO;
    [NSLayoutConstraint activateConstraints:@[
      [_content.topAnchor constraintEqualToAnchor:scroll.contentView.topAnchor],
      [_content.leadingAnchor constraintEqualToAnchor:scroll.contentView.leadingAnchor],
      [_content.widthAnchor constraintEqualToConstant:windowWidth],
    ]];
    _window.contentView = scroll;

    _field = [NSTextField textFieldWithString:@""];
    _field.usesSingleLineMode = YES;
    _field.cell.scrollable = YES;
    _field.controlSize = NSControlSizeLarge;
    _field.font = [NSFont systemFontOfSize:14];
    fixWidth(_field, cardWidth);
  }
  return self;
}

- (void)choose:(NSButton *)sender {
  NSDictionary *button = sender.cell.representedObject;
  NSString *payload = button[@"payload"];
  if ([button[@"submits"] boolValue]) {
    payload = self.field.stringValue;
  }
  trayItemChosen(self.handle, [button[@"command"] intValue], (char *)payload.UTF8String);
  if ([button[@"feedback"] length]) {
    sender.title = button[@"feedback"];
  }
}

- (void)toggle:(ODSwitch *)sender {
  NSString *payload = sender.described[@"payload"];
  trayItemChosen(self.handle, [sender.described[@"command"] intValue], (char *)payload.UTF8String);
}

- (NSButton *)buttonFrom:(NSDictionary *)described {
  NSButton *button = [NSButton buttonWithTitle:described[@"title"]
                                        target:self
                                        action:@selector(choose:)];
  button.cell.representedObject = described;
  button.enabled = ![described[@"disabled"] boolValue];
  if ([described[@"style"] isEqual:@"primary"]) {
    button.keyEquivalent = @"\r";
    button.bezelColor = rgb(0x5f3bf5);
  } else if ([described[@"style"] isEqual:@"danger"]) {
    button.hasDestructiveAction = YES;
  }
  return button;
}

- (NSStackView *)buttonsFrom:(NSArray<NSDictionary *> *)described
                     gravity:(NSStackViewGravity)gravity {
  NSStackView *row = [[NSStackView alloc] init];
  row.spacing = 8;
  for (NSDictionary *button in described) {
    [row addView:[self buttonFrom:button] inGravity:gravity];
  }
  return row;
}

- (NSView *)rowWithText:(NSView *)text control:(NSView *)control width:(CGFloat)width {
  NSStackView *row = [[NSStackView alloc] init];
  row.alignment = NSLayoutAttributeCenterY;
  [row addView:text inGravity:NSStackViewGravityLeading];
  if (control) {
    [row addView:control inGravity:NSStackViewGravityTrailing];
  }
  fixWidth(row, width);
  return row;
}

- (NSView *)headerFrom:(NSDictionary *)page {
  NSStackView *actions = [self buttonsFrom:page[@"actions"] gravity:NSStackViewGravityTrailing];
  CGFloat room =
      [page[@"actions"] count] ? contentWidth - actions.fittingSize.width - 16 : contentWidth;
  NSStackView *text = column(6);
  [text addArrangedSubview:label(page[@"title"],
                                 [NSFont systemFontOfSize:24 weight:NSFontWeightSemibold],
                                 rgb(0xf5f3fb), room)];
  ODScreenMark *mark = [[ODScreenMark alloc] init];
  mark.color = toneColor(page[@"tone"]);
  mark.lit = ![page[@"tone"] isEqual:@"idle"];
  NSTextField *status =
      label(page[@"status"], [NSFont systemFontOfSize:13], rgb(0xb0abc0), room - 22);
  NSStackView *line = [NSStackView stackViewWithViews:@[ mark, status ]];
  line.spacing = 8;
  [text addArrangedSubview:line];
  return [self rowWithText:text
                   control:[page[@"actions"] count] ? actions : nil
                     width:contentWidth];
}

- (NSView *)controlFrom:(NSDictionary *)block {
  NSDictionary *button = [block[@"buttons"] firstObject];
  if (!button) {
    return nil;
  }
  if ([block[@"kind"] isEqual:@"row"]) {
    return [self buttonFrom:button];
  }
  ODSwitch *control = [[ODSwitch alloc] init];
  control.described = button;
  control.state = [block[@"on"] boolValue] ? NSControlStateValueOn : NSControlStateValueOff;
  control.target = self;
  control.action = @selector(toggle:);
  control.accessibilityLabel = block[@"text"];
  return control;
}

- (NSView *)settingFrom:(NSDictionary *)block {
  NSView *control = [self controlFrom:block];
  CGFloat room = control ? cardWidth - control.fittingSize.width - 16 : cardWidth;
  NSStackView *text = column(2);
  [text addArrangedSubview:label(block[@"text"],
                                 [NSFont systemFontOfSize:13 weight:NSFontWeightMedium],
                                 rgb(0xf5f3fb), room)];
  [text addArrangedSubview:label(block[@"detail"], [NSFont systemFontOfSize:12], rgb(0xb0abc0),
                                 room)];
  return [self rowWithText:text control:control width:cardWidth];
}

- (NSView *)codeFrom:(NSString *)code {
  CGFloat size = code.length > 24 ? 17 : 22;
  NSTextField *shown =
      label(code, [NSFont monospacedSystemFontOfSize:size weight:NSFontWeightMedium], rgb(0xf5f3fb),
            cardWidth);
  shown.selectable = YES;
  shown.alignment = NSTextAlignmentCenter;
  return shown;
}

- (NSView *)fieldFrom:(NSDictionary *)block {
  if (!self.fieldShown) {
    self.field.stringValue = block[@"text"];
  }
  self.field.placeholderString = block[@"detail"];
  return self.field;
}

- (NSView *)viewFrom:(NSDictionary *)block {
  NSString *kind = block[@"kind"];
  NSString *text = block[@"text"];
  if ([kind isEqual:@"row"] || [kind isEqual:@"switch"]) {
    return [self settingFrom:block];
  }
  if ([kind isEqual:@"code"]) {
    return [self codeFrom:text];
  }
  if ([kind isEqual:@"field"]) {
    return [self fieldFrom:block];
  }
  if ([kind isEqual:@"buttons"]) {
    NSStackViewGravity gravity =
        [block[@"center"] boolValue] ? NSStackViewGravityCenter : NSStackViewGravityTrailing;
    NSStackView *buttons = [self buttonsFrom:block[@"buttons"] gravity:gravity];
    fixWidth(buttons, cardWidth);
    return buttons;
  }
  if ([kind isEqual:@"heading"]) {
    return label(text, [NSFont systemFontOfSize:15 weight:NSFontWeightSemibold], rgb(0xf5f3fb),
                 cardWidth);
  }
  if ([kind isEqual:@"problem"]) {
    return label(text, [NSFont systemFontOfSize:13], rgb(0xf3bd55), cardWidth);
  }
  BOOL quiet = [kind isEqual:@"note"];
  return label(text, [NSFont systemFontOfSize:quiet ? 12 : 13],
               quiet ? rgb(0x8a859b) : rgb(0xb0abc0), cardWidth);
}

- (NSView *)divider {
  NSBox *line = [[NSBox alloc] init];
  line.boxType = NSBoxCustom;
  line.borderWidth = 0;
  line.fillColor = rgb(0x2b2838);
  [line.heightAnchor constraintEqualToConstant:1].active = YES;
  fixWidth(line, cardWidth);
  return line;
}

- (NSView *)cardFrom:(NSArray<NSDictionary *> *)blocks {
  NSStackView *stack = column(12);
  stack.edgeInsets = NSEdgeInsetsMake(cardMargin, cardMargin, cardMargin, cardMargin);
  BOOL afterRow = NO;
  for (NSDictionary *block in blocks) {
    BOOL row = [@[ @"row", @"switch" ] containsObject:block[@"kind"]];
    if (row && afterRow) {
      [stack addArrangedSubview:[self divider]];
    }
    [stack addArrangedSubview:[self viewFrom:block]];
    afterRow = row;
  }
  stack.wantsLayer = YES;
  stack.layer.backgroundColor = rgb(0x17151f).CGColor;
  stack.layer.borderColor = rgb(0x2b2838).CGColor;
  stack.layer.borderWidth = 1;
  stack.layer.cornerRadius = 12;
  fixWidth(stack, contentWidth);
  return stack;
}

- (void)addPicture:(NSString *)name {
  ODPicture *picture = [[ODPicture alloc] init];
  picture.image = [NSBundle.mainBundle imageForResource:name];
  fixWidth(picture, windowWidth);
  [picture.heightAnchor constraintEqualToConstant:pictureHeight].active = YES;
  [self.content addArrangedSubview:picture];
}

- (void)fill:(NSDictionary *)page {
  BOOL typing = self.fieldShown && self.field.currentEditor != nil;
  for (NSView *view in self.content.arrangedSubviews.copy) {
    [view removeFromSuperview];
  }
  BOOL hasField = NO;
  NSMutableArray<NSView *> *parts = [NSMutableArray array];
  if ([page[@"picture"] length]) {
    [self addPicture:page[@"picture"]];
    [parts addObject:[self headerFrom:page]];
  }
  for (NSArray<NSDictionary *> *card in page[@"cards"]) {
    for (NSDictionary *block in card) {
      hasField = hasField || [block[@"kind"] isEqual:@"field"];
    }
    [parts addObject:[self cardFrom:card]];
  }
  NSStackView *body = column(16);
  CGFloat top = [page[@"picture"] length] ? 4 : titlebarHeight + 12;
  body.edgeInsets = NSEdgeInsetsMake(top, windowMargin, windowMargin, windowMargin);
  for (NSView *part in parts) {
    [body addArrangedSubview:part];
  }
  [self.content addArrangedSubview:body];
  BOOL appeared = hasField && !self.fieldShown;
  self.fieldShown = hasField;
  [self fit];
  if (hasField && (typing || appeared)) {
    [self.window makeFirstResponder:self.field];
  }
}

- (void)fit {
  [self.content layoutSubtreeIfNeeded];
  NSScreen *screen = self.window.screen ?: NSScreen.mainScreen;
  CGFloat most = screen ? screen.visibleFrame.size.height - screenMargin : CGFLOAT_MAX;
  CGFloat height = MIN(self.content.fittingSize.height, most);
  NSRect frame = [self.window frameRectForContentRect:NSMakeRect(0, 0, windowWidth, height)];
  frame.origin.x = self.window.frame.origin.x;
  frame.origin.y = NSMaxY(self.window.frame) - frame.size.height;
  [self.window setFrame:frame display:YES];
}

- (void)show:(BOOL)takeFocus {
  if (!self.placed) {
    self.placed = YES;
    [self.window center];
  }
  if (self.main && !self.timer) {
    uintptr_t handle = self.handle;
    self.timer = [NSTimer scheduledTimerWithTimeInterval:permissionCheckInterval
                                                 repeats:YES
                                                   block:^(NSTimer *timer) {
                                                     trayRender(handle);
                                                   }];
  }
  if (!takeFocus) {
    [self.window orderFront:nil];
    return;
  }
  trayActivate();
  [self.window makeKeyAndOrderFront:nil];
}

- (void)stop {
  [self.timer invalidate];
  self.timer = nil;
}

- (void)windowWillClose:(NSNotification *)notification {
  [self stop];
}
@end

static ODWindow *windowFrom(void *window) {
  return (__bridge ODWindow *)window;
}

void *trayWindowCreate(uintptr_t handle, const char *title, bool main) {
  @autoreleasepool {
    return (__bridge_retained void *)[[ODWindow alloc] initWithHandle:handle
                                                                title:@(title)
                                                                 main:main];
  }
}

void trayWindowFill(void *window, const char *page) {
  @autoreleasepool {
    NSData *encoded = [NSData dataWithBytes:page length:strlen(page)];
    NSDictionary *decoded = [NSJSONSerialization JSONObjectWithData:encoded options:0 error:nil];
    [windowFrom(window) fill:decoded];
  }
}

void trayWindowShow(void *window, bool takeFocus) {
  @autoreleasepool {
    [windowFrom(window) show:takeFocus];
  }
}

void trayWindowRelease(void *window) {
  @autoreleasepool {
    ODWindow *released = (__bridge_transfer ODWindow *)window;
    [released stop];
    [released.window close];
  }
}

bool trayHasPicture(const char *name) {
  @autoreleasepool {
    return [NSBundle.mainBundle imageForResource:@(name)] != nil;
  }
}

static void describeView(NSView *view, NSMutableArray<NSString *> *lines) {
  if ([view isKindOfClass:NSSwitch.class]) {
    NSSwitch *control = (NSSwitch *)view;
    [lines addObject:[NSString stringWithFormat:@"switch %@ %@", control.accessibilityLabel,
                                                control.state ? @"on" : @"off"]];
  } else if ([view isKindOfClass:NSButton.class]) {
    NSButton *button = (NSButton *)view;
    [lines addObject:[NSString stringWithFormat:@"button %@%@%@", button.title,
                                                button.keyEquivalent.length ? @" [return]" : @"",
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

char *trayWindowDescribe(void *window) {
  @autoreleasepool {
    NSMutableArray<NSString *> *lines = [NSMutableArray array];
    describeView(windowFrom(window).content, lines);
    return strdup([lines componentsJoinedByString:@"\n"].UTF8String);
  }
}

void trayWindowType(void *window, const char *text) {
  @autoreleasepool {
    windowFrom(window).field.stringValue = @(text);
  }
}

static NSControl *controlTitled(NSView *view, NSString *title) {
  if ([view isKindOfClass:NSButton.class] && [((NSButton *)view).title isEqual:title]) {
    return (NSControl *)view;
  }
  if ([view isKindOfClass:NSSwitch.class] && [view.accessibilityLabel isEqual:title]) {
    return (NSControl *)view;
  }
  for (NSView *child in view.subviews) {
    NSControl *found = controlTitled(child, title);
    if (found) {
      return found;
    }
  }
  return nil;
}

void trayWindowClick(void *window, const char *button) {
  @autoreleasepool {
    [controlTitled(windowFrom(window).content, @(button)) performClick:nil];
  }
}
