import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { config } from '../config.js';
import { productRepo, categoryRepo, notificationRepo, accountRepo } from '../models/index.js';
import { sendMail } from '../mailer.js';
import sharp from 'sharp';
import { route, sendJson, fail, field, toInt, isNumeric, charLength, ApiError, body } from '../http.js';
import { requireAdmin } from '../auth.js';
import { publish } from '../events.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxBytes },
});

function uploadSingle(req, res, next) {
  upload.single('file')(req, res, (error) => {
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError('Images must be 5 MB or smaller.', 422, { file: 'Image is too large.' }));
        return;
      }
      next(new ApiError('Upload failed. Try a smaller image.', 422, { file: 'Upload failed.' }));
      return;
    }
    next();
  });
}

function productImageValue(data) {
  const image = field(data, 'image');
  if (image === '') return null;

  if (Buffer.byteLength(image, 'utf8') > 255) {
    fail('Image path must be 255 characters or fewer.', 422, { image: 'Image path is too long.' });
  }

  if (/^https?:\/\//i.test(image)) {
    try {
      const parsed = new URL(image);
      if (!parsed.hostname) throw new Error('missing host');
    } catch {
      fail('Enter a valid image URL.', 422, { image: 'Invalid image URL.' });
    }
    return image;
  }

  if (!image.startsWith('/') || image.includes('..') || /\s/.test(image)) {
    fail('Use an uploaded image path or a full http(s) URL.', 422, { image: 'Invalid image path.' });
  }

  return image;
}

async function categoryExists(nameEn) {
  return Boolean(await categoryRepo.existsByName(nameEn));
}

async function productPayload(data, existingStock = null) {
  const name = field(data, 'name');
  if (name === '' || charLength(name) > 100) {
    fail('Product name must be 1-100 characters.', 422, { name: 'Invalid product name.' });
  }

  if (!('price' in data) || !isNumeric(data.price)) {
    fail('Enter a product price.', 422, { price: 'Invalid price.' });
  }
  const price = Number(data.price);
  if (price < 0) fail('Price must be 0 or more.', 422, { price: 'Invalid price.' });

  let compareAt = null;
  const rawCompare = data.compare_at_price ?? null;
  if (rawCompare !== null && rawCompare !== '') {
    if (!isNumeric(rawCompare)) {
      fail('Compare-at price must be a number.', 422, { compare_at_price: 'Invalid compare-at price.' });
    }
    compareAt = Number(rawCompare);
    if (compareAt < 0) {
      fail('Compare-at price must be 0 or more.', 422, { compare_at_price: 'Invalid compare-at price.' });
    }
  }

  const category = field(data, 'category');
  if (category !== '' && !(await categoryExists(category))) {
    fail('Choose an existing category.', 422, { category: 'Unknown category.' });
  }

  const description = field(data, 'description');
  if (charLength(description) > 5000) {
    fail('Description must be at most 5000 characters.', 422, { description: 'Description is too long.' });
  }

  let stock = existingStock === null || existingStock === undefined ? 100 : Number(existingStock);
  if (data.stock !== undefined && data.stock !== null && data.stock !== '') {
    if (!isNumeric(data.stock) || Number(data.stock) < 0) {
      fail('Stock must be 0 or more.', 422, { stock: 'Invalid stock.' });
    }
    stock = Math.trunc(Number(data.stock));
  }

  return {
    name,
    price,
    compare_at_price: compareAt,
    image: productImageValue(data),
    category: category !== '' ? category : null,
    description: description !== '' ? description : null,
    is_featured: data.is_featured ? 1 : 0,
    stock,
  };
}

/** Detect MIME from magic bytes, like PHP finfo(FILEINFO_MIME_TYPE). */
function sniffImage(buffer) {
  if (!buffer || buffer.length < 12) return '';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) return 'image/gif';
  return '';
}

function timestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export function productsAdminRouter() {
  const router = express.Router();

  router.post('/products/create', route(async (req, res) => {
    await requireAdmin(req);
    const payload = await productPayload(await body(req));

    const result = await productRepo.create(payload);

    publish('public', 'product.updated', { action: 'created', id: Number(result.insertId) });
    sendJson(res, { created: true, id: Number(result.insertId) }, 201);
  }));

  router.post('/products/update', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id <= 0) fail('Invalid product id.', 400);
    const existing = await productRepo.findDetail(id);
    if (!existing) fail('Product not found.', 404);

    const oldStock = Number(existing.stock ?? 100);
    const payload = await productPayload(data, oldStock);

    await productRepo.update(id, payload);

    publish('public', 'product.updated', { action: 'updated', id });

    const today = new Date().toISOString().slice(0, 10);
    const emailFn = async (accountId) => {
      const a = await accountRepo.findById(accountId).catch(() => null);
      if (a?.email && a.email_verified_at) {
        await sendMail({
          to: a.email,
          subject: 'Back in stock: ' + (payload.name || existing.name || ''),
          text: `${payload.name || existing.name || 'An item you like'} is back in stock.`,
        });
      }
    };
    if (oldStock === 0 && payload.stock > 0) {
      await notificationRepo.notifyWishlistUsers(id, {
        type: 'wishlist.back_in_stock',
        titleKey: 'notifications.wishlistBackInStock',
        vars: { title: payload.name },
        link: `/product/${id}`,
        dedupeKey: `restock:${id}:${today}`,
        prefKey: 'stock_alerts',
        emailFn,
      });
    } else if (oldStock > 0 && payload.stock === 0) {
      await notificationRepo.notifyWishlistUsers(id, {
        type: 'wishlist.out_of_stock',
        titleKey: 'notifications.wishlistOutOfStock',
        vars: { title: payload.name },
        link: `/product/${id}`,
        dedupeKey: `oos:${id}:${today}`,
        prefKey: 'stock_alerts',
      });
    }

    sendJson(res, { updated: true, id });
  }));

  router.post('/products/delete', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id <= 0) fail('Invalid product id.', 400);
    if (!(await productRepo.findById(id))) fail('Product not found.', 404);

    const orderRow = await productRepo.countOrderItems(id);
    const orderCount = Number(orderRow?.n ?? 0);
    if (orderCount > 0) {
      fail(
        orderCount === 1
          ? 'This product appears in 1 order and cannot be deleted.'
          : `This product appears in ${orderCount} orders and cannot be deleted.`,
        409,
        { order_count: String(orderCount) }
      );
    }

    await productRepo.deleteWithRelations(id);

    publish('public', 'product.updated', { action: 'deleted', id });
    sendJson(res, { deleted: true, id });
  }));

  router.post('/products/upload-image', uploadSingle, route(async (req, res) => {
    await requireAdmin(req);

    if (!req.file) {
      fail('Choose an image to upload.', 422, { file: 'No file received.' });
    }
    if (req.file.size > config.uploadMaxBytes) {
      fail('Images must be 5 MB or smaller.', 422, { file: 'Image is too large.' });
    }

    const mime = sniffImage(req.file.buffer);
    const extensions = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };
    if (!extensions[mime]) {
      fail('Upload a JPEG, PNG, WebP or GIF image.', 422, { file: 'Unsupported image type.' });
    }

    try {
      await fs.mkdir(config.uploadDir, { recursive: true, mode: 0o775 });
    } catch {
      fail('Could not create the upload folder.', 500);
    }

    const baseName = `product-${timestamp()}-${crypto.randomBytes(4).toString('hex')}`;
    let filename = `${baseName}.${extensions[mime]}`;
    let buffer = req.file.buffer;
    let processedMime = mime;
    let thumbFilename = null;

    // Normalize still images to WebP (max 1000px) plus a 320px thumbnail.
    // GIFs keep their animation untouched; any sharp failure keeps the original.
    if (mime !== 'image/gif') {
      try {
        buffer = await sharp(req.file.buffer)
          .rotate()
          .resize({ width: 1000, withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();
        filename = `${baseName}.webp`;
        processedMime = 'image/webp';
        thumbFilename = `${baseName}-thumb.webp`;
        const thumbBuffer = await sharp(buffer)
          .resize({ width: 320, withoutEnlargement: true })
          .webp({ quality: 75 })
          .toBuffer();
        try {
          await fs.writeFile(`${config.uploadDir}/${thumbFilename}`, thumbBuffer);
        } catch {
          thumbFilename = null;
        }
      } catch {
        filename = `${baseName}.${extensions[mime]}`;
        buffer = req.file.buffer;
        processedMime = mime;
        thumbFilename = null;
      }
    }

    try {
      await fs.writeFile(`${config.uploadDir}/${filename}`, buffer);
    } catch {
      fail('Could not save the uploaded image.', 500);
    }

    sendJson(res, {
      url: `/uploads/products/${filename}`,
      ...(thumbFilename ? { thumb_url: `/uploads/products/${thumbFilename}` } : {}),
      mime: processedMime,
      size: buffer.length,
    }, 201);
  }));

  return router;
}
