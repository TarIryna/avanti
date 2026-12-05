import { giftDesigns } from "@/lib/gifts";
import goldLogo from "@/assets/icons/logo_gold.svg";

export const giftLogoPath = goldLogo.src;

// Numeric Code 39 encodings, with the final pattern used for start and stop.
const patterns = [0x034, 0x121, 0x061, 0x160, 0x031, 0x130, 0x070, 0x025, 0x124, 0x064, 0x094];

export function giftBarcodeBars(barcode) {
  const bars = [];
  let x = 10;
  for (const digit of `*${barcode}*`) {
    const pattern = patterns[digit === "*" ? 10 : Number(digit)];
    for (let index = 0; index < 9; index++) {
      const width = pattern & (1 << (8 - index)) ? 3 : 1;
      if (index % 2 === 0) bars.push({ x, width });
      x += width;
    }
    x++;
  }
  return { bars, width: x + 9 };
}

export const displayGiftDate = (date) => date.split("-").reverse().join(".");
export const giftArtPath = (design) => `/gifts/${design}.jpg`;

export async function downloadGift({ amount, design, barcode, validThrough, sandbox }) {
  const art = new Image();
  const logo = new Image();
  art.src = giftArtPath(design);
  logo.src = giftLogoPath;
  await Promise.all([art.decode(), logo.decode()]);

  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 1200;
  const ctx = canvas.getContext("2d");
  const center = canvas.width / 2;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(art, 0, 0, canvas.width, 600);
  ctx.textAlign = "center";
  ctx.fillStyle = "#54361e";
  ctx.font = "40px Georgia";
  ctx.fillText(giftDesigns[design], center, 256);
  ctx.font = "62px Georgia";
  ctx.fillText("Подарунковий сертифікат", center, 336);
  ctx.fillStyle = "#171513";
  ctx.font = "bold 80px Arial";
  ctx.fillText(`${amount} грн`, center, 731);

  const { bars, width } = giftBarcodeBars(barcode);
  const moduleWidth = Math.floor(1080 / width);
  const start = Math.floor((canvas.width - width * moduleWidth) / 2);
  for (const bar of bars) {
    ctx.fillRect(start + bar.x * moduleWidth, 799, bar.width * moduleWidth, 115);
  }

  ctx.font = "30px monospace";
  ctx.fillText(barcode, center, 956);
  ctx.font = "32px Arial";
  ctx.fillText(`Дійсний до ${displayGiftDate(validThrough)} включно`, center, 1013);
  if (sandbox) {
    ctx.fillStyle = "#79562c";
    ctx.font = "bold 23px Arial";
    ctx.fillText("ТЕСТОВИЙ", center, 1047);
  }
  const logoWidth = 210;
  const logoHeight = logoWidth * logo.naturalHeight / logo.naturalWidth;
  ctx.drawImage(logo, center - logoWidth / 2, sandbox ? 1054 : 1036, logoWidth, logoHeight);

  const link = document.createElement("a");
  link.download = `avanti-${amount}-gift.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
