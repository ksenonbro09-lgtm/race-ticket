'use strict';
(() => {
  // A QR supplies a lookup key only. Never fetch its URL or trust image contents as a profile.
  const formats = [
    /^(RACE-[0-9A-F]{16})(?:\.png)?$/i,
    /^https:\/\/death-race\.simpleocean16\.chatgpt\.site\/archive\/#(RACE-[0-9A-F]{16})$/i,
    /^https:\/\/github\.com\/[a-z\d][a-z\d-]{0,38}\/race-archive\/blob\/main\/tickets\/(?:ticket-intake\/)?(RACE-[0-9A-F]{16})\.png$/i
  ];
  function parse(text) {
    if (typeof text !== 'string' || text.length > 256) return null;
    const value = text.trim();
    for (const format of formats) {
      const match = format.exec(value);
      if (match) return match[1].toUpperCase();
    }
    return null;
  }

  async function read(file) {
    if (!(file instanceof Blob) || !file.size) throw Error('Выбери PNG тикета.');
    if (file.size > 12 * 1024 * 1024) throw Error('Размер PNG не должен превышать 12 МБ.');
    if (typeof window.jsQR !== 'function' || typeof createImageBitmap !== 'function') {
      throw Error('Чтение QR недоступно. Введи номер тикета вручную.');
    }

    // Check IHDR before allocating a decoded bitmap, including for files with a fake extension.
    const head = new DataView(await file.slice(0, 33).arrayBuffer());
    if (head.byteLength !== 33 || head.getUint32(0) !== 0x89504e47 ||
        head.getUint32(4) !== 0x0d0a1a0a || head.getUint32(8) !== 13 ||
        head.getUint32(12) !== 0x49484452) {
      throw Error('Нужен оригинал тикета в формате PNG.');
    }
    const width = head.getUint32(16), height = head.getUint32(20);
    if (!width || !height || width > 4096 || height > 6144 || width * height > 16000000) {
      throw Error('Проверь размеры изображения или введи номер тикета вручную.');
    }
    let bitmap, code;
    try {
      bitmap = await createImageBitmap(file);
      // Both generations draw the QR inside the bottom 320 px on a 1200 px wide card.
      // Ignore QR codes in the player's equipment screenshots.
      const scale = bitmap.width / 1200;
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 310;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 840 * scale, bitmap.height - 310 * scale,
        360 * scale, 310 * scale, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      code = window.jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'dontInvert' });
    } catch {
      throw Error('Не удалось прочитать PNG. Проверь файл или введи номер тикета.');
    } finally {
      bitmap?.close();
    }
    if (!code) throw Error('QR не найден. Выбери полный PNG тикета или введи номер.');
    const id = parse(code.data);
    if (!id) throw Error('QR на изображении не содержит номер тикета Death Race.');
    const named = parse(file.name);
    if (named && named !== id) throw Error('Номер в имени файла и в QR не совпадает. Проверь тикет.');
    return id;
  }
  window.RacePngTicket = Object.freeze({ parse, read });
})();
