#include "decode.h"

#import <Foundation/Foundation.h>

static void receive_picture(void *context, void *frame, OSStatus status, VTDecodeInfoFlags flags,
                            CVImageBufferRef picture, CMTime presented, CMTime duration) {
  od_decoder *decoder = context;
  decoder->output_status = status;
  if (picture)
    decoder->output = CVPixelBufferRetain(picture);
}

OSStatus od_decoder_configure(od_decoder *decoder, const uint8_t *sps, size_t sps_length,
                              const uint8_t *pps, size_t pps_length) {
  @autoreleasepool {
    od_decoder_reset(decoder);
    const uint8_t *sets[] = {sps, pps};
    size_t lengths[] = {sps_length, pps_length};
    OSStatus status = CMVideoFormatDescriptionCreateFromH264ParameterSets(
        kCFAllocatorDefault, 2, sets, lengths, 4, &decoder->format);
    if (status)
      return status;
    NSDictionary *attributes = @{
      (id)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange)
    };
    VTDecompressionOutputCallbackRecord callback = {receive_picture, decoder};
    return VTDecompressionSessionCreate(kCFAllocatorDefault, decoder->format, NULL,
                                        (__bridge CFDictionaryRef)attributes, &callback,
                                        &decoder->session);
  }
}

static OSStatus make_sample(od_decoder *decoder, const uint8_t *units, size_t length,
                            CMSampleBufferRef *sample) {
  CMBlockBufferRef block = NULL;
  OSStatus status = CMBlockBufferCreateWithMemoryBlock(kCFAllocatorDefault, NULL, length,
                                                       kCFAllocatorDefault, NULL, 0, length,
                                                       kCMBlockBufferAssureMemoryNowFlag, &block);
  if (!status)
    status = CMBlockBufferReplaceDataBytes(units, block, 0, length);
  if (!status)
    status = CMSampleBufferCreateReady(kCFAllocatorDefault, block, decoder->format, 1, 0, NULL, 1,
                                       &length, sample);
  if (block)
    CFRelease(block);
  return status;
}

OSStatus od_decoder_decode(od_decoder *decoder, const uint8_t *units, size_t length, int *width,
                           int *height) {
  @autoreleasepool {
    CVPixelBufferRelease(decoder->output);
    decoder->output = NULL;
    CMSampleBufferRef sample = NULL;
    OSStatus status = make_sample(decoder, units, length, &sample);
    if (!status)
      status = VTDecompressionSessionDecodeFrame(decoder->session, sample, 0, NULL, NULL);
    if (sample)
      CFRelease(sample);
    if (!status)
      status = decoder->output_status;
    if (!status && !decoder->output)
      status = kVTVideoDecoderMalfunctionErr;
    if (status)
      return status;
    *width = (int)CVPixelBufferGetWidth(decoder->output);
    *height = (int)CVPixelBufferGetHeight(decoder->output);
    return noErr;
  }
}

OSStatus od_decoder_copy_luma(od_decoder *decoder, uint8_t *destination) {
  CVReturn status = CVPixelBufferLockBaseAddress(decoder->output, kCVPixelBufferLock_ReadOnly);
  if (status)
    return status;
  const uint8_t *source = CVPixelBufferGetBaseAddressOfPlane(decoder->output, 0);
  size_t stride = CVPixelBufferGetBytesPerRowOfPlane(decoder->output, 0);
  size_t width = CVPixelBufferGetWidth(decoder->output);
  size_t height = CVPixelBufferGetHeight(decoder->output);
  for (size_t row = 0; row < height; row++)
    memcpy(destination + row * width, source + row * stride, width);
  return CVPixelBufferUnlockBaseAddress(decoder->output, kCVPixelBufferLock_ReadOnly);
}

void od_decoder_reset(od_decoder *decoder) {
  if (decoder->session) {
    VTDecompressionSessionInvalidate(decoder->session);
    CFRelease(decoder->session);
  }
  if (decoder->format)
    CFRelease(decoder->format);
  CVPixelBufferRelease(decoder->output);
  *decoder = (od_decoder){0};
}
