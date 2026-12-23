#include "native.h"

#import <AppKit/AppKit.h>

static const size_t bytesPerPixel = 4;
static const double maxPixelsPerPoint = 2;

static CGContextRef createContext(uint8_t *pixels, int width, int height) {
  CGColorSpaceRef colors = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context =
      CGBitmapContextCreate(pixels, width, height, 8, width * bytesPerPixel, colors,
                            (uint32_t)kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(colors);
  return context;
}

static NSImageRep *bestRepresentation(NSImage *image) {
  double limit = image.size.width * maxPixelsPerPoint;
  NSImageRep *best = nil;
  for (NSImageRep *candidate in image.representations) {
    if (!best) {
      best = candidate;
      continue;
    }
    bool candidateFits = candidate.pixelsWide <= limit;
    bool bestFits = best.pixelsWide <= limit;
    bool larger = candidate.pixelsWide > best.pixelsWide;
    if (candidateFits != bestFits ? candidateFits : candidateFits == larger) {
      best = candidate;
    }
  }
  return best;
}

static CGSize pixelSize(NSImageRep *representation, NSSize points, int maxPixelSide) {
  double width = points.width * maxPixelsPerPoint;
  double height = points.height * maxPixelsPerPoint;
  if (representation.pixelsWide > 0 && representation.pixelsHigh > 0) {
    width = MIN(width, representation.pixelsWide);
    height = MIN(height, representation.pixelsHigh);
  }
  double fit = MIN(1, maxPixelSide / MAX(width, height));
  return CGSizeMake(MAX(1, floor(width * fit)), MAX(1, floor(height * fit)));
}

static NSCursor *systemCursor(void) {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  return NSCursor.currentSystemCursor;
#pragma clang diagnostic pop
}

CursorStatus od_cursor_read(CursorImage *image, uint8_t *pixels, int maxPixelSide) {
  @autoreleasepool {
    NSCursor *cursor = systemCursor();
    if (!cursor) {
      return CursorMissing;
    }
    NSImage *picture = cursor.image;
    NSSize points = picture.size;
    NSImageRep *representation = bestRepresentation(picture);
    if (!representation || points.width <= 0 || points.height <= 0) {
      return CursorNotDrawn;
    }
    CGSize size = pixelSize(representation, points, maxPixelSide);
    CGContextRef context = createContext(pixels, size.width, size.height);
    if (!context) {
      return CursorNotDrawn;
    }
    CGRect area = CGRectMake(0, 0, size.width, size.height);
    CGContextClearRect(context, area);
    [NSGraphicsContext saveGraphicsState];
    NSGraphicsContext.currentContext = [NSGraphicsContext graphicsContextWithCGContext:context
                                                                               flipped:NO];
    BOOL drawn = [representation drawInRect:area];
    [NSGraphicsContext restoreGraphicsState];
    CGContextRelease(context);
    if (!drawn) {
      return CursorNotDrawn;
    }
    NSPoint hotspot = cursor.hotSpot;
    *image = (CursorImage){
        .width = points.width,
        .height = points.height,
        .hotspotX = hotspot.x,
        .hotspotY = hotspot.y,
        .pixelWidth = size.width,
        .pixelHeight = size.height,
    };
    return CursorRead;
  }
}

bool od_cursor_visible(void) {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  return CGCursorIsVisible();
#pragma clang diagnostic pop
}

bool od_cursor_location(CGPoint *location) {
  CGEventRef event = CGEventCreate(NULL);
  if (!event) {
    return false;
  }
  *location = CGEventGetLocation(event);
  CFRelease(event);
  return true;
}

bool od_cursor_scale(const uint8_t *source, int sourceWidth, int sourceHeight, uint8_t *target,
                     int targetWidth, int targetHeight) {
  CGContextRef original = createContext((uint8_t *)source, sourceWidth, sourceHeight);
  CGImageRef image = original ? CGBitmapContextCreateImage(original) : NULL;
  CGContextRef scaled = createContext(target, targetWidth, targetHeight);
  bool ready = image && scaled;
  if (ready) {
    CGContextSetInterpolationQuality(scaled, kCGInterpolationHigh);
    CGContextDrawImage(scaled, CGRectMake(0, 0, targetWidth, targetHeight), image);
  }
  CGContextRelease(scaled);
  CGImageRelease(image);
  CGContextRelease(original);
  return ready;
}
