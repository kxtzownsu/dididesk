#include "configuration.h"

static const NSInteger queued_surfaces = 5;

SCStreamConfiguration *od_configuration_make(od_capture_settings settings) {
  SCStreamConfiguration *configuration = [SCStreamConfiguration new];
  configuration.width = settings.width;
  configuration.height = settings.height;
  configuration.minimumFrameInterval = CMTimeMake(1, settings.fps);
  configuration.pixelFormat = kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange;
  configuration.colorSpaceName = kCGColorSpaceSRGB;
  configuration.colorMatrix = kCGDisplayStreamYCbCrMatrix_ITU_R_709_2;
  configuration.showsCursor = !settings.hide_cursor;
  configuration.queueDepth = queued_surfaces;
  return configuration;
}

od_capture_settings od_configuration_round_trip(od_capture_settings settings) {
  @autoreleasepool {
    SCStreamConfiguration *configuration = od_configuration_make(settings);
    return (od_capture_settings){
        .width = (int)configuration.width,
        .height = (int)configuration.height,
        .fps = (int)lround(1 / CMTimeGetSeconds(configuration.minimumFrameInterval)),
        .hide_cursor = !configuration.showsCursor,
    };
  }
}
