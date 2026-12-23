#include <ApplicationServices/ApplicationServices.h>
#include <stdbool.h>

CGEventRef createMediaEvent(int keyType, bool down, bool repeat);
long mediaEventData(CGEventRef event);
double doubleClickSeconds(void);
