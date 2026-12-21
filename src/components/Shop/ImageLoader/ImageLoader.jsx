import { InputControl } from '@/components/ui/Input/Input';
import { useRef, useState } from "react";
import toast from "react-hot-toast";

function ImageUploader({ onUpload, code, onSuccess, onBusyChange }) {
  const inputRef = useRef();
  const [uploading, setUploading] = useState(false);

  const uploadFiles = async (event) => {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (!files.length) return;

    setUploading(true);
    onBusyChange?.(true);
    const urls = [];
    let thumbnail;
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("code", code);

        const response = await fetch("/api/cloudinary", { method: "POST", body: formData });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.originalUrl) {
          throw new Error(data?.error || "Не вдалося завантажити фото.");
        }
        if (!urls.length) thumbnail = data.lowQualityUrl;
        urls.push(data.originalUrl);
      }
      toast.success("Фото додано");
    } catch (error) {
      const uploaded = urls.length ? `Додано ${urls.length} з ${files.length}. ` : "";
      toast.error(uploaded + error.message);
    } finally {
      setUploading(false);
      onBusyChange?.(false);
      if (urls.length) {
        onUpload(urls, thumbnail);
        onSuccess?.();
      }
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current.click()}
      >
        {uploading ? "Завантаження…" : "Обрати фото"}
      </button>

      <InputControl
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={uploadFiles}
      />
    </>
  );
}

export default ImageUploader
