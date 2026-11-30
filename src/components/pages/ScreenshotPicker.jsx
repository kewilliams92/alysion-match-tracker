import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ImagePlus, XClose } from "@untitledui/icons";

export const MAX_IMAGES = 3;
const MAX_SIDE = 2560;

/** Shrink to at most 2560px on the long side (keeps phone-screenshot text sharp) and re-save as JPEG. Re-saving also drops GPS and other photo data. */
export async function prepareImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  let q = 0.85, blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
  while (blob && blob.size > 1.8 * 1024 * 1024 && q > 0.4) { q -= 0.15; blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q)); }
  if (!blob) throw new Error("bad image");
  return blob;
}

/** Up to 3 screenshots: pick, drag in, or paste. Shows thumbnails with a remove button. */
export default function ScreenshotPicker({ images, setImages, disabled, onError }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const left = MAX_IMAGES - images.length;

  async function add(files) {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) { onError?.("Only images can be added: PNG, JPG or WebP."); return; }
    if (list.length > left) onError?.(`You can add up to ${MAX_IMAGES} screenshots.`);
    const out = [];
    for (const f of list.slice(0, left)) {
      try { const blob = await prepareImage(f); out.push({ id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob), name: f.name }); }
      catch { onError?.(`Couldn't read ${f.name || "that image"}. Try a PNG or JPG.`); }
    }
    if (out.length) setImages((cur) => [...cur, ...out].slice(0, MAX_IMAGES));
  }
  const remove = (id) => setImages((cur) => { const x = cur.find((i) => i.id === id); if (x) URL.revokeObjectURL(x.url); return cur.filter((i) => i.id !== id); });

  // paste a screenshot straight from the clipboard anywhere on the page
  useEffect(() => {
    if (disabled) return;
    const on = (e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length && left > 0) { e.preventDefault(); add(f); } };
    addEventListener("paste", on); return () => removeEventListener("paste", on);
  });

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-secondary">Screenshots <span className="font-normal text-tertiary">(optional)</span></span>
      <div className="grid grid-cols-3 gap-3">
        <AnimatePresence initial={false}>
          {images.map((img) => (
            <motion.div key={img.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
              className="relative aspect-[4/3] overflow-hidden rounded-lg bg-secondary ring-1 ring-secondary">
              <img src={img.url} alt={img.name ? `Screenshot: ${img.name}` : "Screenshot"} className="size-full object-cover" />
              <button type="button" onClick={() => remove(img.id)} aria-label={`Remove ${img.name || "screenshot"}`}
                className="absolute right-1.5 top-1.5 grid size-7 cursor-pointer place-items-center rounded-full border-0 bg-black/65 text-white hover:bg-black/80">
                <XClose className="size-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {left > 0 && (
          <button type="button" disabled={disabled} onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
            className={`flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-2 text-center text-sm disabled:cursor-not-allowed disabled:opacity-50 ${drag ? "border-[var(--solid)] bg-secondary text-primary" : "border-primary bg-transparent text-tertiary hover:bg-primary_hover"}`}>
            <ImagePlus className="size-6" aria-hidden="true" />
            <span className="font-semibold text-secondary">Add image</span>
            <span className="text-xs">{images.length ? `${left} more` : `Up to ${MAX_IMAGES}`}</span>
          </button>
        )}
      </div>
      <p className="m-0 mt-1.5 text-sm text-tertiary">Tap to choose, drag images in, or paste a screenshot. Only you and the site owner can see them.</p>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
