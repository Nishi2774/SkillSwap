const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const storage = require('../src/services/storage');

const pngFile = { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]), mimetype: 'image/png', originalname: 'me.png' };

test('storage: local disk save + delete round-trip', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skillswap-avatars-'));
  const url = await storage.saveAvatar(pngFile, 'user123', { env: {}, dir });
  assert.match(url, /^\/uploads\/avatars\/user123-\d+\.png$/);
  const saved = path.join(dir, path.basename(url));
  assert.ok(fs.existsSync(saved));
  await fs.promises.unlink(saved);
  fs.rmdirSync(dir);
});

test('storage: cloud disabled without all three Cloudinary vars', () => {
  assert.equal(storage.isCloudEnabled({}), false);
  assert.equal(storage.isCloudEnabled({ CLOUDINARY_CLOUD_NAME: 'x' }), false);
  assert.equal(storage.isCloudEnabled({
    CLOUDINARY_CLOUD_NAME: 'x', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's',
  }), true);
});

test('storage: Cloudinary signature is sha1 of sorted params + secret', () => {
  const expected = crypto.createHash('sha1')
    .update('public_id=skillswap/avatars/u1&timestamp=123' + 'topsecret').digest('hex');
  assert.equal(storage.signParams({ timestamp: 123, public_id: 'skillswap/avatars/u1' }, 'topsecret'), expected);
});

test('storage: cloud upload posts signed form and returns secure_url (mocked fetch)', async () => {
  let seenUrl; let seenForm;
  const fakeFetch = async (url, opts) => {
    seenUrl = url; seenForm = opts.body;
    return { ok: true, json: async () => ({ secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/skillswap/avatars/u1.png' }) };
  };
  const env = { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'key1', CLOUDINARY_API_SECRET: 'secret1' };
  const url = await storage.saveAvatar(pngFile, 'u1', { env, fetchImpl: fakeFetch });
  assert.equal(url, 'https://res.cloudinary.com/demo/image/upload/v1/skillswap/avatars/u1.png');
  assert.equal(seenUrl, 'https://api.cloudinary.com/v1_1/demo/image/upload');
  assert.equal(seenForm.get('api_key'), 'key1');
  assert.ok(seenForm.get('signature'));
  assert.match(seenForm.get('public_id'), /^skillswap\/avatars\/u1-\d+$/);
});

test('storage: cloud upload failure surfaces a clear error', async () => {
  const fakeFetch = async () => ({ ok: false, json: async () => ({ error: { message: 'Invalid signature' } }) });
  const env = { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' };
  await assert.rejects(() => storage.saveAvatar(pngFile, 'u1', { env, fetchImpl: fakeFetch }), /Invalid signature/);
});
