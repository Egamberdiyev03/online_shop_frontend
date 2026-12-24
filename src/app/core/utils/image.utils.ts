/** Server (nginx) 1 MB dan katta so'rovni rad etadi, qolgan maydonlar uchun ham joy qoldiramiz */
const MAX_UPLOAD_BYTES = 900 * 1024;

/** Navbatma-navbat sinaladi: uzun tomoni (px) va JPEG sifati */
type Attempts = ReadonlyArray<[maxSide: number, quality: number]>;

const PHOTO_ATTEMPTS: Attempts = [
  [1600, 0.85],
  [1600, 0.7],
  [1200, 0.7],
  [800, 0.6]
];

/** Chekdagi mayda yozuv va raqamlar o'qilishi kerak: o'lcham imkon qadar saqlanadi, avval sifat pasayadi */
const RECEIPT_ATTEMPTS: Attempts = [
  [4000, 0.85],
  [4000, 0.7],
  [3000, 0.75],
  [2400, 0.75],
  [2000, 0.7]
];

/**
 * Rasmni yuklashga tayyorlaydi: faylni xotiraga nusxalaydi, katta bo'lsa JPEG qilib kichraytiradi.
 * Rasmni o'qib yoki ochib bo'lmasa, xato qaytaradi.
 */
export async function prepareImageForUpload(file: File, attempts: Attempts = PHOTO_ATTEMPTS): Promise<File> {
  // Nusxa shart: galereya faylni tanlovdan keyin o'zgartirsa, brauzer aslini yubormaydi
  const copy = new File([await file.arrayBuffer()], file.name, { type: file.type, lastModified: file.lastModified });
  if (copy.size <= MAX_UPLOAD_BYTES) return copy;

  const url = URL.createObjectURL(copy);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    for (const [maxSide, quality] of attempts) {
      const blob = await toJpeg(img, maxSide, quality);
      if (blob.size <= MAX_UPLOAD_BYTES) {
        const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
      }
    }
    throw new Error('Rasmni kichraytirib bo\'lmadi');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Chekni yuklashga tayyorlaydi. PDF o'zgarmaydi. Rasmni kichraytirib bo'lmasa, asl fayl qaytadi:
 * kichraytirish to'lov yuborishga hech qachon to'siq bo'lmasligi kerak.
 */
export function prepareReceiptForUpload(file: File): Promise<File> {
  return shrinkOrKeep(file, RECEIPT_ATTEMPTS);
}

/** Oddiy suratni kichraytiradi, iloji bo'lmasa asl faylni qaytaradi */
export function preparePhotoForUpload(file: File): Promise<File> {
  return shrinkOrKeep(file, PHOTO_ATTEMPTS);
}

async function shrinkOrKeep(file: File, attempts: Attempts): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  try {
    return await prepareImageForUpload(file, attempts);
  } catch {
    return file;
  }
}

function toJpeg(img: HTMLImageElement, maxSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));

  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas ochilmadi'));
  // JPEG shaffoflikni saqlamaydi: PNG foni qora emas, oq bo'lsin
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Rasm saqlanmadi'))), 'image/jpeg', quality)
  );
}
