import { useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import ImageUploader from "@/components/Shop/ImageLoader/ImageLoader";
import * as S from "./styles";

export default function ProductPhotos({ product, busy, setBusy, onChange }) {
  const [selected, setSelected] = useState(null);
  const images = [...new Set(product.images?.filter(Boolean))];
  if (!images.length && product.small_image) images.push(product.small_image);
  const preview = images.includes(selected) ? selected : images[0];

  const addPhotos = (urls, thumbnail) => {
    onChange({
      images: [...new Set([...images, ...urls])],
      small_image: product.small_image || images[0] || thumbnail || urls[0],
    });
    setSelected(urls[0]);
  };

  const removePhoto = async () => {
    if (!preview || busy || !window.confirm(`Видалити вибране фото товару ${product.code}?`)) return;
    setBusy(true);
    try {
      const query = new URLSearchParams({ image: preview });
      const response = await fetch(`/api/product/${encodeURIComponent(product.code)}/photo?${query}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(data?.images)) {
        throw new Error(data?.error || "Не вдалося видалити фото.");
      }
      onChange({ images: data.images, small_image: data.small_image });
      setSelected(null);
      if (data.warning) toast.error(data.warning);
      else toast.success("Фото видалено");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <S.Column>
      <strong>Фото товару {product.code} · {images.length}</strong>
      {preview && (
        <S.ImageWrapper>
          <Image src={preview} alt={`Товар ${product.code}`} fill unoptimized />
        </S.ImageWrapper>
      )}
      {images.length > 1 && (
        <S.Thumbnails>
          {images.map((url, index) => (
            <button key={url} type="button" aria-label={`Фото ${index + 1}`}
              aria-pressed={preview === url} onClick={() => setSelected(url)}>
              <Image src={url} alt="" fill unoptimized />
            </button>
          ))}
        </S.Thumbnails>
      )}
      <S.PhotoActions disabled={busy}>
        <ImageUploader code={product.code} onUpload={addPhotos} onBusyChange={setBusy} />
        {preview && <button type="button" onClick={removePhoto}>Видалити фото</button>}
      </S.PhotoActions>
    </S.Column>
  );
}
