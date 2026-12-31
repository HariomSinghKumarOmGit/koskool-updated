import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { supabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const thumbnail = formData.get('thumbnail') as File | null;
    const folder = (formData.get('folder') as string) || 'hero';
    const bucketParam = (formData.get('bucket') as string) || 'product-images';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Sanitize folder and bucket to avoid directory traversal
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '') || 'uploads';
    const safeBucket = bucketParam === 'promotions' ? 'promotions' : 'product-images';

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const thumbBuffer = thumbnail ? Buffer.from(await thumbnail.arrayBuffer()) : null;

    // Clean filename
    const timestamp = Date.now();
    const rawName = file.name || 'image.jpg';
    const cleanName = rawName.replace(/[^a-zA-Z0-9.-]/g, '_');
    const stem = cleanName.replace(/\.[^.]+$/, '') || 'image';
    const fileName = `${timestamp}-${cleanName}`;
    const thumbFileName = `${timestamp}-${stem}.webp`;

    // On Vercel (serverless read-only filesystem), upload directly to Supabase Storage
    if (!process.env.VERCEL) {
      try {
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads', safeFolder);
        await fs.mkdir(uploadsDir, { recursive: true });
        const filePath = path.join(uploadsDir, fileName);
        await fs.writeFile(filePath, buffer);

        let thumbnailUrl: string | null = null;
        if (thumbBuffer) {
          const thumbsDir = path.join(uploadsDir, 'thumbs');
          await fs.mkdir(thumbsDir, { recursive: true });
          await fs.writeFile(path.join(thumbsDir, thumbFileName), thumbBuffer);
          thumbnailUrl = `/uploads/${safeFolder}/thumbs/${thumbFileName}`;
        }

        const publicUrl = `/uploads/${safeFolder}/${fileName}`;
        return NextResponse.json({ success: true, url: publicUrl, thumbnailUrl });
      } catch (fsErr: any) {
        const code = fsErr?.code;
        if (code !== 'EROFS' && code !== 'EACCES' && code !== 'EPERM') {
          throw fsErr;
        }
      }
    }

    // Serverless / read-only filesystem fallback: upload to Supabase Storage with immutable cache
    const storagePath = `${safeFolder}/${fileName}`;
    const { data, error } = await supabase.storage
      .from(safeBucket)
      .upload(storagePath, buffer, {
        contentType: file.type || 'application/octet-stream',
        cacheControl: '31536000',
        upsert: true,
      });

    if (!error && data?.path) {
      let thumbnailUrl: string | null = null;
      if (thumbBuffer) {
        const thumbStoragePath = `${safeFolder}/thumbs/${thumbFileName}`;
        const { data: thumbData, error: thumbErr } = await supabase.storage
          .from(safeBucket)
          .upload(thumbStoragePath, thumbBuffer, {
            contentType: 'image/webp',
            cacheControl: '31536000',
            upsert: true,
          });
        if (!thumbErr && thumbData?.path) {
          const { data: thumbPublic } = supabase.storage
            .from(safeBucket)
            .getPublicUrl(thumbData.path);
          thumbnailUrl = thumbPublic?.publicUrl || null;
        }
      }

      const { data: publicData } = supabase.storage.from(safeBucket).getPublicUrl(data.path);
      if (publicData?.publicUrl) {
        return NextResponse.json({
          success: true,
          url: publicData.publicUrl,
          thumbnailUrl,
        });
      }
    }

    // Let client helpers fall back cleanly to client-side storage or compressed data URL
    return NextResponse.json({
      success: false,
      url: null,
      fallback: true,
      message: error?.message || 'Server upload unavailable; using client fallback.',
    });
  } catch (error: any) {
    console.error('Upload error in /api/upload:', error);
    return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 });
  }
}
