#include <stdbool.h>
#include <stdint.h>

void *trayServerPanelCreate(uintptr_t handle);
void trayServerPanelFill(void *panel, const char *address);
void trayServerPanelPending(void *panel);
void trayServerPanelFailed(void *panel, const char *message);

void *trayCodePanelCreate(uintptr_t handle);
void trayCodePanelFill(void *panel, const char *code, const char *address);

void *trayRecoveryPanelCreate(uintptr_t handle);
void trayRecoveryPanelFill(void *panel, const char *code);

void trayPanelPresent(void *panel, bool takeFocus);
bool trayPanelPresented(void *panel);
bool trayPanelClose(void *panel);
void trayPanelRelease(void *panel);

char *trayPanelDescribe(void *panel);
void trayPanelType(void *panel, const char *text);
void trayPanelClick(void *panel, const char *button);
char *trayEditShortcuts(void);
