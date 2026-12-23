#include "surface.h"

#import <Foundation/Foundation.h>

CVReturn od_surface_pool_create(int width, int height, CVPixelBufferPoolRef *pool) {
  @autoreleasepool {
    NSDictionary *attributes = @{
      (id)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_32BGRA),
      (id)kCVPixelBufferWidthKey : @(width),
      (id)kCVPixelBufferHeightKey : @(height),
      (id)kCVPixelBufferIOSurfacePropertiesKey : @{},
    };
    return CVPixelBufferPoolCreate(kCFAllocatorDefault, NULL, (__bridge CFDictionaryRef)attributes,
                                   pool);
  }
}

CVReturn od_surface_create(CVPixelBufferPoolRef pool, struct __CVBuffer **surface) {
  @autoreleasepool {
    return CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, surface);
  }
}
