const maxLogoEdge = 1024;

function isRaster(signature: string) {
  return signature.startsWith('\x89PNG\r\n\x1a\n') || signature.startsWith('\xff\xd8\xff') ||
    /^GIF8[79]a/.test(signature) || (signature.startsWith('RIFF') && signature.slice(8) === 'WEBP');
}

export async function prepareLogoFile(blob: Blob, filename: string): Promise<File> {
  const name = filename || 'icon';
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...header);
  if (isRaster(signature)) return new File([blob], name, { type: blob.type });
  const svg = blob.type === 'image/svg+xml' || /\.svg$/i.test(name) || /<svg[\s>]/i.test(await blob.slice(0, 2048).text());
  const ico = signature.startsWith('\x00\x00\x01\x00');
  if (!svg && !ico) throw new Error('该链接未返回支持的图标图片。');
  const localURL = URL.createObjectURL(blob.slice(0, blob.size, svg ? 'image/svg+xml' : 'image/x-icon'));
  try {
    const image = new Image();
    image.src = localURL;
    await image.decode().catch(() => { throw new Error('无法解码链接中的图标图片。'); });
    const width = image.naturalWidth, height = image.naturalHeight;
    if (!width || !height) throw new Error('图标图片尺寸无效。');
    const scale = Math.min(1, maxLogoEdge / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('无法将该图标转换为 PNG。');
    return new File([png], `${name.replace(/\.(svg|ico)$/i, '')}.png`, { type: 'image/png' });
  } finally { URL.revokeObjectURL(localURL); }
}
