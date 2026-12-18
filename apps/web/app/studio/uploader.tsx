"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { FileVideo, FolderUp, ImagePlus, ShieldCheck, X } from "lucide-react";

export function Uploader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Teknoloji");

  function selectFile(next: File | undefined) {
    if (!next) return;
    setFile(next);
    if (!title) setTitle(next.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "));
  }
  function onChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0]);
  }
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  }
  function formatSize(size: number) {
    if (size < 1024 * 1024) return (size / 1024).toFixed(0) + " KB";
    return (size / (1024 * 1024)).toFixed(1) + " MB";
  }

  return (
    <div className="uploader">
      <input ref={inputRef} type="file" accept="video/mp4,video/webm,video/quicktime,video/x-matroska" className="visually-hidden" onChange={onChange} />
      <div className={"drop-zone" + (dragging ? " is-dragging" : "") + (file ? " has-file" : "")} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
        {file ? <><div className="drop-icon"><FileVideo size={27} /></div><div className="drop-title">{file.name}</div><p>{formatSize(file.size)} · Yerel dosya seçildi</p><button type="button" className="remove-file" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ""; }}><X size={14} /> Dosyayı kaldır</button></> : <><div className="drop-icon"><FolderUp size={27} /></div><div className="drop-title">Videonu buraya bırak</div><p>veya bilgisayarından bir dosya seç</p><button type="button" className="button-primary browse-button" onClick={() => inputRef.current?.click()}>Dosya seç <FolderUp size={15} /></button><small>MP4, WebM veya MOV · Yerel demo; dosya henüz yüklenmiyor</small></>}
      </div>
      <div className="field-grid"><label className="form-field"><span>Video başlığı</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Videona bir isim ver" /><small>{title.length}/120 karakter</small></label><label className="form-field"><span>Kategori</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option>Teknoloji</option><option>Oyun</option><option>Müzik</option><option>Bilim</option><option>Eğitim</option><option>Sinematik</option><option>Tasarım</option><option>Yaşam</option></select><small>En uygun kategoriyi seç.</small></label><label className="form-field full-field"><span>Açıklama</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={3000} rows={4} placeholder="Videonun hikâyesini anlat..." /><small>{description.length}/3000 karakter</small></label></div>
      <div className="upload-safety"><ShieldCheck size={17} /><span>Yayın öncesi dosya kontrolü ve gerekirse moderasyon uygulanacak. Bu ekran şimdilik yalnızca yerel ön izleme yapar.</span></div>
      <div className="uploader-footer"><div className="thumb-placeholder"><ImagePlus size={17} /><span>Küçük resim<br /><small>Sonraki aşamada</small></span></div><button type="button" className="button-primary publish-disabled" disabled title="Gerçek yükleme API'si henüz bağlı değil">{file && title.trim() ? "Yükleme API'si bekleniyor" : "Video seç"} <span>→</span></button></div>
      <div className="uploader-state-note">Demo durumu: {file ? "Dosya seçildi; sunucuya gönderilmedi." : "Henüz dosya seçilmedi."} Kategori: {category}.</div>
    </div>
  );
}
