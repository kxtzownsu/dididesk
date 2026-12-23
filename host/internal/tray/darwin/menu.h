#include <stdbool.h>
#include <stdint.h>

void *trayViewCreate(uintptr_t handle);
void trayViewRelease(void *view);
void trayViewShowStatusItem(void *view);
void *trayViewMenu(void *view);
void trayViewClear(void *view);
bool trayViewSetIcon(void *view, const char *asset, const char *symbol, const char *title,
                     const char *description, bool dimmed);
int trayViewIconWidth(void *view);
int trayViewIconScales(void *view);
void trayViewOpenMenu(void *view);

void trayMenuAddItem(void *view, const char *title, int command);
void trayMenuAddSeparator(void *menu);
int trayMenuItemCount(void *menu);
char *trayMenuItemTitle(void *menu, int index);
void trayMenuChooseItem(void *menu, int index);

char *trayBundleIdentifier(void);
bool trayScreenRecordingGranted(void);
bool trayAccessibilityGranted(void);
void trayRequestScreenRecording(void);
void trayRequestAccessibility(void);

void trayActivate(void);
bool trayConfirm(const char *question, const char *detail, const char *action);
char *trayDescribeConfirmation(const char *question, const char *detail, const char *action);

bool trayOnMainThread(void);
void trayRunLoop(void);
void trayStopRunLoop(void);
void trayRenderOnMainThread(uintptr_t handle);

void trayCopyText(const char *pasteboard, const char *text);
char *trayTakeText(const char *pasteboard);
void trayOpenURL(const char *url);
