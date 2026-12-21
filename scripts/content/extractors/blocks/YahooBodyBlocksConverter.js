/**
 * 將 Yahoo News bodyBlocks 正規化為共用的 Next.js block 格式。
 */

const IMAGE_SIZE_KEYS = ['resized', 'original', 'lightbox'];

export function normalizeYahooBodyBlocks(bodyBlocks) {
  if (!Array.isArray(bodyBlocks)) {
    return [];
  }

  return bodyBlocks.map(block => normalizeYahooBodyBlock(block)).filter(Boolean);
}

function normalizeYahooBodyBlock(block) {
  if (!block || typeof block !== 'object') {
    return null;
  }

  if (block.type === 'paragraph') {
    return normalizeParagraph(block);
  }

  if (block.type === 'providerImage') {
    return normalizeProviderImage(block);
  }

  return null;
}

function normalizeParagraph(block) {
  if (!Array.isArray(block.content)) {
    return null;
  }

  const text = block.content
    .filter(item => item?.type === 'text' && typeof item.text === 'string')
    .map(item => item.text)
    .join('');
  if (!text.trim()) {
    return null;
  }

  return {
    blockType: 'paragraph',
    text: text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
  };
}

function normalizeProviderImage(block) {
  const transformed = block.transformed;
  if (!transformed || typeof transformed !== 'object') {
    return null;
  }

  const imageUrl = IMAGE_SIZE_KEYS.map(key => transformed.size?.[key]?.url).find(
    url => typeof url === 'string' && url.trim()
  );
  if (!imageUrl) {
    return null;
  }

  return {
    blockType: 'image',
    image: {
      url: imageUrl,
      caption: typeof transformed.caption === 'string' ? transformed.caption : '',
    },
  };
}
