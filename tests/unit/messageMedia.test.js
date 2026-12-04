import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/utils/cloudinary.js', async (importOriginal) => ({
  ...(await importOriginal()),
  deleteAssets: vi.fn().mockResolvedValue(undefined),
}));

const { deleteAssets, publicIdFromUrl } = await import('../../src/utils/cloudinary.js');
const { mediaRefOfMessage, mediaRefsOf, purgeMedia } = await import('../../src/utils/messageMedia.js');

beforeEach(() => vi.clearAllMocks());

describe('publicIdFromUrl', () => {
  it('extracts the public id, ignoring version, transforms and extension', () => {
    expect(
      publicIdFromUrl('https://res.cloudinary.com/demo/image/upload/v1712345/message-attachments/abc123.jpg')
    ).toBe('message-attachments/abc123');
    expect(
      publicIdFromUrl('https://res.cloudinary.com/demo/image/upload/c_fill,w_200/v99/folder/sub/pic.png')
    ).toBe('folder/sub/pic');
  });

  it('returns null for non-Cloudinary or non-string input', () => {
    expect(publicIdFromUrl('https://example.com/pic.jpg')).toBeNull();
    expect(publicIdFromUrl(undefined)).toBeNull();
  });
});

describe('mediaRefOfMessage', () => {
  it('maps images to the image resource type and voice notes to "video"', () => {
    expect(mediaRefOfMessage({ type: 'image', content: { imagePublicId: 'a/b' } })).toEqual({
      publicId: 'a/b',
      resourceType: 'image',
    });
    expect(mediaRefOfMessage({ type: 'voice', content: { audioPublicId: 'v/1' } })).toEqual({
      publicId: 'v/1',
      resourceType: 'video', // Cloudinary stores audio under the "video" type
    });
  });

  it('falls back to deriving the id from the URL', () => {
    const ref = mediaRefOfMessage({
      type: 'image',
      content: { imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/x/y.jpg' },
    });
    expect(ref).toEqual({ publicId: 'x/y', resourceType: 'image' });
  });

  it('returns null for messages that own no Cloudinary file', () => {
    expect(mediaRefOfMessage({ type: 'text', content: { text: 'hi' } })).toBeNull();
    expect(mediaRefOfMessage({ type: 'gif', content: { url: 'https://giphy.com/x' } })).toBeNull();
    expect(mediaRefOfMessage(null)).toBeNull();
  });

  it('mediaRefsOf drops messages without media', () => {
    const refs = mediaRefsOf([
      { type: 'text', content: { text: 'hi' } },
      { type: 'image', content: { imagePublicId: 'one' } },
    ]);
    expect(refs).toHaveLength(1);
  });
});

describe('purgeMedia', () => {
  it('batches ids per resource type into one delete call each', async () => {
    await purgeMedia([
      { publicId: 'i1', resourceType: 'image' },
      { publicId: 'v1', resourceType: 'video' },
      { publicId: 'i2', resourceType: 'image' },
    ]);
    expect(deleteAssets).toHaveBeenCalledTimes(2);
    expect(deleteAssets).toHaveBeenCalledWith(['i1', 'i2'], 'image');
    expect(deleteAssets).toHaveBeenCalledWith(['v1'], 'video');
  });

  it('does nothing for an empty or invalid list', async () => {
    await purgeMedia([]);
    await purgeMedia(undefined);
    await purgeMedia([{ resourceType: 'image' }]);
    expect(deleteAssets).not.toHaveBeenCalled();
  });
});
