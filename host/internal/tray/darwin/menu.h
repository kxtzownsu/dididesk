#include <stdbool.h>
#include <stdint.h>

void *trayViewCreate(uintptr_t handle);
void trayViewRelease(void *view);
void trayViewShowStatusItem(void *view);
void trayViewClear(void *view);
void trayViewAddItem(void *view, const char *title, int command, const char *payload, bool checked);
void trayViewAddSeparator(void *view);
bool trayViewSetIcon(void *view, const char *asset, const char *symbol, const char *description,
                     bool dimmed);
int trayViewIconWidth(void *view);
int trayViewIconScales(void *view);
void trayViewOpenMenu(void *view);
int trayViewItemCount(void *view);
char *trayViewItemTitle(void *view, int index);
bool trayViewItemChecked(void *view, int index);
void trayViewChooseItem(void *view, int index);

bool trayScreenRecordingGranted(void);
bool trayAccessibilityGranted(void);

bool trayOnMainThread(void);
void trayRunLoop(void);
void trayStopRunLoop(void);
void trayRenderOnMainThread(uintptr_t handle);

void trayCopyText(const char *pasteboard, const char *text);
char *trayTakeText(const char *pasteboard);
void trayOpenURL(const char *url);
