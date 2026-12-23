#include "capture.h"
#include "configuration.h"
#include "failure.h"

#import <ScreenCaptureKit/ScreenCaptureKit.h>
#import <stdatomic.h>

#include "_cgo_export.h"

static const int64_t start_timeout = 5 * NSEC_PER_SEC;
static const int64_t stop_timeout = 2 * NSEC_PER_SEC;

typedef struct {
  CGSize content;
  double content_scale;
  double display_scale;
} geometry;

static bool is_close(double a, double b) {
  return fabs(a - b) <= 0.01 * fmax(fabs(a), fabs(b));
}

static bool same_geometry(geometry a, geometry b) {
  return is_close(a.content.width, b.content.width) &&
         is_close(a.content.height, b.content.height) &&
         is_close(a.content_scale, b.content_scale) && is_close(a.display_scale, b.display_scale);
}

static geometry read_geometry(NSDictionary *info) {
  geometry result = {0};
  CGRect content = CGRectZero;
  NSDictionary *rectangle = info[SCStreamFrameInfoContentRect];
  if (rectangle)
    CGRectMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)rectangle, &content);
  result.content = content.size;
  result.content_scale = [info[SCStreamFrameInfoContentScale] doubleValue];
  result.display_scale = [info[SCStreamFrameInfoScaleFactor] doubleValue];
  return result;
}

static int64_t nanoseconds_since(NSNumber *display_time) {
  if (!display_time)
    return 0;
  CMTime displayed = CMClockMakeHostTimeFromSystemUnits(display_time.unsignedLongLongValue);
  CMTime age = CMTimeSubtract(CMClockGetTime(CMClockGetHostTimeClock()), displayed);
  return MAX(0, (int64_t)(CMTimeGetSeconds(age) * NSEC_PER_SEC));
}

static CGSize display_pixels(CGDirectDisplayID display) {
  CGDisplayModeRef mode = CGDisplayCopyDisplayMode(display);
  if (!mode)
    return CGSizeZero;
  CGSize pixels = CGSizeMake(CGDisplayModeGetPixelWidth(mode), CGDisplayModeGetPixelHeight(mode));
  CGDisplayModeRelease(mode);
  return pixels;
}

@interface ODCapture : NSObject <SCStreamOutput, SCStreamDelegate>
@end

@implementation ODCapture {
  SCStream *_stream;
  SCStreamConfiguration *_configuration;
  dispatch_queue_t _queue;
  uintptr_t _receiver;
  CGDirectDisplayID _display;
  CGSize _displayPixels;
  geometry _firstGeometry;
  BOOL _hasGeometry;
  atomic_bool _geometryChanged;
  atomic_bool _abandoned;
}

- (instancetype)initWithDisplay:(od_display)display
                       settings:(od_capture_settings)settings
                       receiver:(uintptr_t)receiver {
  self = [super init];
  _receiver = receiver;
  _display = display.identifier;
  _displayPixels = display_pixels(display.identifier);
  _queue = dispatch_queue_create(
      "opendesk.capture", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,
                                                                  QOS_CLASS_USER_INTERACTIVE, 0));
  _configuration = od_configuration_make(settings);
  _stream = [[SCStream alloc] initWithFilter:(__bridge SCContentFilter *)display.filter
                               configuration:_configuration
                                    delegate:self];
  return self;
}

- (od_failure)start {
  NSError *rejected = nil;
  if (![_stream addStreamOutput:self
                           type:SCStreamOutputTypeScreen
             sampleHandlerQueue:_queue
                          error:&rejected])
    return od_failure_from_error(rejected);
  dispatch_semaphore_t answered = dispatch_semaphore_create(0);
  __block NSError *error = nil;
  [_stream startCaptureWithCompletionHandler:^(NSError *failure) {
    error = failure;
    dispatch_semaphore_signal(answered);
    if (!failure && atomic_load(&self->_abandoned))
      [self->_stream stopCaptureWithCompletionHandler:nil];
  }];
  if (dispatch_semaphore_wait(answered, dispatch_time(DISPATCH_TIME_NOW, start_timeout)))
    return od_failure_with_message("starting screen capture timed out");
  return error ? od_failure_from_error(error) : (od_failure){0};
}

- (void)stop {
  dispatch_sync(_queue, ^{
    self->_receiver = 0;
  });
  atomic_store(&_abandoned, true);
  dispatch_semaphore_t answered = dispatch_semaphore_create(0);
  [_stream stopCaptureWithCompletionHandler:^(NSError *failure) {
    dispatch_semaphore_signal(answered);
  }];
  if (dispatch_semaphore_wait(answered, dispatch_time(DISPATCH_TIME_NOW, stop_timeout)))
    NSLog(@"OpenDesk: screen capture did not confirm that it stopped");
}

- (od_failure)setFrameRate:(int)fps {
  _configuration.minimumFrameInterval = CMTimeMake(1, fps);
  dispatch_semaphore_t answered = dispatch_semaphore_create(0);
  __block NSError *error = nil;
  [_stream updateConfiguration:_configuration
             completionHandler:^(NSError *failure) {
               error = failure;
               dispatch_semaphore_signal(answered);
             }];
  if (dispatch_semaphore_wait(answered, dispatch_time(DISPATCH_TIME_NOW, stop_timeout)))
    return od_failure_with_message("changing the capture frame rate timed out");
  return error ? od_failure_from_error(error) : (od_failure){0};
}

- (BOOL)displayChanged {
  return atomic_load(&_geometryChanged) || CGMainDisplayID() != _display ||
         !CGSizeEqualToSize(display_pixels(_display), _displayPixels);
}

- (void)stream:(SCStream *)stream
    didOutputSampleBuffer:(CMSampleBufferRef)sample
                   ofType:(SCStreamOutputType)type {
  if (!_receiver || type != SCStreamOutputTypeScreen)
    return;
  NSArray *attachments = (__bridge NSArray *)CMSampleBufferGetSampleAttachmentsArray(sample, false);
  NSDictionary *info = attachments.firstObject;
  SCFrameStatus status = [info[SCStreamFrameInfoStatus] integerValue];
  CVPixelBufferRef surface = CMSampleBufferGetImageBuffer(sample);
  if (!surface || (status != SCFrameStatusComplete && status != SCFrameStatusStarted))
    return;
  [self compareGeometry:read_geometry(info)];
  odPictureCaptured(_receiver, CVPixelBufferRetain(surface),
                    nanoseconds_since(info[SCStreamFrameInfoDisplayTime]));
}

- (void)compareGeometry:(geometry)current {
  if (!_hasGeometry) {
    _firstGeometry = current;
    _hasGeometry = YES;
  } else if (!same_geometry(_firstGeometry, current)) {
    atomic_store(&_geometryChanged, true);
  }
}

- (void)stream:(SCStream *)stream didStopWithError:(NSError *)error {
  dispatch_async(_queue, ^{
    if (!self->_receiver)
      return;
    od_failure failure = od_failure_from_error(error);
    odCaptureStopped(self->_receiver, &failure);
  });
}

@end

od_failure od_capture_start(od_display display, od_capture_settings settings, uintptr_t receiver,
                            void **started) {
  @autoreleasepool {
    ODCapture *capture = [[ODCapture alloc] initWithDisplay:display
                                                   settings:settings
                                                   receiver:receiver];
    od_failure failure = [capture start];
    if (failure.kind == OD_FAILURE_NONE) {
      *started = (void *)CFBridgingRetain(capture);
    } else {
      [capture stop];
    }
    return failure;
  }
}

od_failure od_capture_set_frame_rate(void *capture, int fps) {
  @autoreleasepool {
    return [(__bridge ODCapture *)capture setFrameRate:fps];
  }
}

bool od_capture_display_changed(void *capture) {
  @autoreleasepool {
    return [(__bridge ODCapture *)capture displayChanged];
  }
}

void od_capture_stop(void *capture) {
  @autoreleasepool {
    ODCapture *owned = CFBridgingRelease(capture);
    [owned stop];
  }
}
