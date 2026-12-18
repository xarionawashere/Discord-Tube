"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { FileVideo, FolderUp, ImagePlus, ShieldCheck, X, RefreshCw, LogIn } from "lucide-react";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000").replace(/\/+$/, "");
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mkv: "video/x-matroska"
};

type AuthStatus = "checking" | "signed-in" | "signed-out";
type UploadCreation = {
  uploadSessionId: string;
  videoId: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresAt: string;
};
type UploadProgressStatus = {
  uploadSessionId: string;
  videoId: string;
  title: string;
  uploadStatus: string;
  videoStatus: string;
  processingStatus: string;
  moderationStatus: string;
  watchUrl: string | null;
};

function mimeTypeForFile(file: File): string | null {
  const allowed = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-matroska"]);
  if (allowed.has(file.type)) return file.type;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[extension] ?? null;
}

function formatSize(size: number): string {
  if (size < 1024 * 1024) return (size / 1024).toFixed(0) + " KB";
  if (size < 1024 * 1024 * 1024) return (size / (1024 * 1024)).toFixed(1) + " MB";
  return (size / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

async function responseMessage(response: Response): Promise<string> {
  try {
    const payload = await response.json() as { message?: unknown };
    if (typeof payload.message === "string") return payload.message;
  } catch {
    // An empty or non-JSON error response still gets a safe fallback.
  }
  return "İstek tamamlanamadı. Lütfen tekrar deneyin.";
}

function uploadFileToStorage(
  url: string,
  file: File,
  mimeType: string,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.timeout = 60 * 60 * 1000;
    request.setRequestHeader("Content-Type", mimeType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };
    request.onerror = () => reject(new Error("Depolama bağlantısı kesildi. İnternet bağlantınızı kontrol edin."));
    request.ontimeout = () => reject(new Error("Dosya yüklemesi zaman aşımına uğradı."));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error("Dosya depolamaya yüklenemedi (HTTP " + request.status + ")."));
    };
    request.send(file);
  });
}

export function Uploader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("technology");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">("private");
  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLine, setStatusLine] = useState("Video dosyanı seç; yükleme ve işleme durumu burada gösterilecek.");
  const [error, setError] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [uploadedVideoId, setUploadedVideoId] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<UploadProgressStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(API_BASE_URL + "/api/v1/auth/me", { credentials: "include", cache: "no-store" })
      .then((response) => {
        if (!cancelled) setAuthStatus(response.ok ? "signed-in" : "signed-out");
      })
      .catch(() => {
        if (!cancelled) setAuthStatus("signed-out");
      });
    return () => { cancelled = true; };
  }, []);

  function selectFile(next: File | undefined) {
    if (!next) return;
    setFile(next);
    setError(null);
    setUploadedVideoId(null);
    setProcessingStatus(null);
    setProgress(0);
    if (!title) setTitle(next.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "));
    const mimeType = mimeTypeForFile(next);
    if (!mimeType) setError("Yalnızca MP4, WebM, MOV ve MKV video dosyaları destekleniyor.");
    else if (next.size <= 0 || next.size > MAX_UPLOAD_BYTES) setError("Dosya boyutu 1 bayt ile 8 GiB arasında olmalı.");
    else setStatusLine("Dosya seçildi. Başlık ve ayrıntıları kontrol edip yüklemeyi başlat.");
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0]);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  }

  async function refreshStatus(sessionId = activeSession): Promise<UploadProgressStatus | null> {
    if (!sessionId) return null;
    try {
      const response = await fetch(API_BASE_URL + "/api/v1/uploads/" + encodeURIComponent(sessionId), {
        credentials: "include",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000)
      });
      if (!response.ok) throw new Error(await responseMessage(response));
      const status = await response.json() as UploadProgressStatus;
      setProcessingStatus(status);
      setUploadedVideoId(status.videoId);
      if (status.processingStatus === "ready") {
        setStatusLine("Video işlendi. Yayından önce moderasyon incelemesi bekliyor.");
      } else if (status.processingStatus === "failed") {
        setStatusLine("Video işlenemedi. Daha sonra yeni bir yükleme başlatabilirsiniz.");
      } else if (status.uploadStatus === "uploaded") {
        setStatusLine("Yükleme tamamlandı; video işleme kuyruğunda.");
      }
      return status;
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Video durumu alınamadı.");
      return null;
    }
  }

  async function waitForProcessing(sessionId: string): Promise<void> {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 3000));
      let status: UploadProgressStatus | null = null;
      try {
        const response = await fetch(API_BASE_URL + "/api/v1/uploads/" + encodeURIComponent(sessionId), {
          credentials: "include",
          cache: "no-store",
          signal: AbortSignal.timeout(15_000)
        });
        if (response.ok) status = await response.json() as UploadProgressStatus;
        else if (response.status === 401) throw new Error("Oturum sona erdi. Discord ile tekrar giriş yapın.");
      } catch (pollError) {
        if (pollError instanceof Error && pollError.message.includes("Oturum sona erdi")) throw pollError;
        continue;
      }
      if (!status) continue;
      setProcessingStatus(status);
      setUploadedVideoId(status.videoId);
      if (status.processingStatus === "ready") {
        setStatusLine("Video işlendi. Yayından önce moderasyon incelemesi bekliyor.");
        return;
      }
      if (status.processingStatus === "failed") {
        throw new Error("Video işlenemedi. Dosyanın gerçek bir video olduğundan emin olun ve yeniden deneyin.");
      }
      setStatusLine(status.processingStatus === "processing" ? "FFmpeg videoyu dönüştürüyor…" : "Video işleme kuyruğunda bekliyor…");
    }
    setStatusLine("Dosya yüklendi. Video işleme devam ediyor; aşağıdaki düğmeyle durumu yeniden kontrol edebilirsiniz.");
  }

  async function startUpload() {
    if (authStatus !== "signed-in") {
      setError("Yükleme yapmak için önce Discord ile giriş yapmalısınız.");
      return;
    }
    if (!file) {
      setError("Önce bir video dosyası seçin.");
      return;
    }
    const mimeType = mimeTypeForFile(file);
    if (!mimeType || file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      setError("Dosya türü veya boyutu desteklenmiyor.");
      return;
    }
    if (!title.trim()) {
      setError("Video başlığı boş bırakılamaz.");
      return;
    }

    setBusy(true);
    setError(null);
    setProgress(0);
    setProcessingStatus(null);
    setUploadedVideoId(null);
    try {
      setStatusLine("Güvenli yükleme oturumu oluşturuluyor…");
      const creationResponse = await fetch(API_BASE_URL + "/api/v1/uploads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description,
          fileName: file.name,
          mimeType,
          size: file.size,
          categorySlug: category,
          visibility
        }),
        signal: AbortSignal.timeout(20_000)
      });
      if (!creationResponse.ok) throw new Error(await responseMessage(creationResponse));
      const created = await creationResponse.json() as UploadCreation;
      setActiveSession(created.uploadSessionId);
      setUploadedVideoId(created.videoId);

      setStatusLine("Video dosyası depolamaya yükleniyor…");
      await uploadFileToStorage(created.uploadUrl, file, created.headers["Content-Type"] ?? mimeType, setProgress);

      setStatusLine("Dosya doğrulanıyor ve işleme kuyruğa alınıyor…");
      const completeResponse = await fetch(API_BASE_URL + "/api/v1/uploads/" + encodeURIComponent(created.uploadSessionId) + "/complete", {
        method: "POST",
        credentials: "include",
        signal: AbortSignal.timeout(30_000)
      });
      if (!completeResponse.ok) throw new Error(await responseMessage(completeResponse));
      const completed = await completeResponse.json() as UploadProgressStatus;
      setProcessingStatus(completed);
      setStatusLine("Yükleme tamamlandı. FFmpeg işleme sırası bekleniyor…");
      await waitForProcessing(created.uploadSessionId);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Video yüklenemedi.");
      if (!activeSession) setStatusLine("Yükleme başlatılamadı.");
    } finally {
      setBusy(false);
    }
  }

  function clearSelectedFile() {
    if (busy) return;
    setFile(null);
    setProgress(0);
    setError(null);
    setUploadedVideoId(null);
    setProcessingStatus(null);
    if (inputRef.current) inputRef.current.value = "";
    setStatusLine("Video dosyanı seç; yükleme ve işleme durumu burada gösterilecek.");
  }

  return (
    <div className="uploader">
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mkv,.mov"
        className="visually-hidden"
        onChange={onChange}
      />
      <div
        className={"drop-zone" + (dragging ? " is-dragging" : "") + (file ? " has-file" : "")}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {file ? (
          <>
            <div className="drop-icon"><FileVideo size={27} /></div>
            <div className="drop-title">{file.name}</div>
            <p>{formatSize(file.size)} · Dosya hazır</p>
            <button type="button" className="remove-file" disabled={busy} onClick={clearSelectedFile}><X size={14} /> Dosyayı kaldır</button>
          </>
        ) : (
          <>
            <div className="drop-icon"><FolderUp size={27} /></div>
            <div className="drop-title">Videonu buraya bırak</div>
            <p>veya cihazından bir dosya seç</p>
            <button type="button" className="button-primary browse-button" disabled={busy} onClick={() => inputRef.current?.click()}>Dosya seç <FolderUp size={15} /></button>
            <small>MP4, WebM, MOV veya MKV · En fazla 8 GiB</small>
          </>
        )}
      </div>

      <div className="field-grid">
        <label className="form-field">
          <span>Video başlığı</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Videona bir isim ver" disabled={busy} />
          <small>{title.length}/120 karakter</small>
        </label>
        <label className="form-field">
          <span>Kategori</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)} disabled={busy}>
            <option value="technology">Teknoloji</option>
            <option value="gaming">Oyun</option>
            <option value="music">Müzik</option>
            <option value="science">Bilim</option>
            <option value="education">Eğitim</option>
            <option value="cinematic">Sinematik</option>
            <option value="design">Tasarım</option>
            <option value="lifestyle">Yaşam</option>
          </select>
          <small>En uygun kategoriyi seç.</small>
        </label>
        <label className="form-field full-field">
          <span>Açıklama</span>
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={3000} rows={4} placeholder="Videonun hikâyesini anlat…" disabled={busy} />
          <small>{description.length}/3000 karakter</small>
        </label>
        <label className="form-field">
          <span>Görünürlük isteği</span>
          <select value={visibility} onChange={(event) => setVisibility(event.target.value as "private" | "unlisted" | "public")} disabled={busy}>
            <option value="private">Özel — yalnızca ben</option>
            <option value="unlisted">Liste dışı — bağlantısı olanlar</option>
            <option value="public">Herkese açık (inceleme sonrası)</option>
          </select>
          <small>Hiçbir video moderasyon kararı verilmeden herkese açık olmaz.</small>
        </label>
      </div>

      <div className="upload-safety"><ShieldCheck size={17} /><span>Orijinal dosya özel depolamada kalır. Dosya doğrulanır ve FFmpeg ile işlenir; yayın öncesi moderasyon incelemesi uygulanır.</span></div>
      {(busy || progress > 0 || activeSession) ? (
        <div className="upload-live-status">
          {progress > 0 ? (
            <div className="upload-progress-track" role="progressbar" aria-label="Dosya yükleme ilerlemesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
              <span style={{ width: progress + "%" }} />
            </div>
          ) : null}
          <p>{statusLine}</p>
          {processingStatus ? <small>Yükleme: {processingStatus.uploadStatus} · İşleme: {processingStatus.processingStatus} · İnceleme: {processingStatus.moderationStatus}</small> : null}
          {activeSession && !busy ? <button type="button" className="upload-status-refresh" onClick={() => { void refreshStatus(); }}><RefreshCw size={13} /> Durumu kontrol et</button> : null}
          {uploadedVideoId && processingStatus?.processingStatus === "ready" ? <a className="upload-watch-link" href={"/watch/" + uploadedVideoId}>Ön izlemeyi aç <span>↗</span></a> : null}
        </div>
      ) : null}
      {error ? <p className="upload-error" role="alert">{error}</p> : null}
      <div className="uploader-footer">
        <div className="thumb-placeholder"><ImagePlus size={17} /><span>Küçük resim<br /><small>FFmpeg otomatik oluşturur</small></span></div>
        {authStatus === "signed-out" ? (
          <a className="button-primary browse-button" href={API_BASE_URL + "/api/v1/auth/discord"}><LogIn size={15} /> Discord ile giriş yap</a>
        ) : (
          <button type="button" className="button-primary publish-disabled" disabled={busy || !file || authStatus === "checking" || Boolean(error && !mimeTypeForFile(file))} onClick={() => { void startUpload(); }}>
            {busy ? "İşleniyor…" : authStatus === "checking" ? "Hesap kontrol ediliyor…" : "Yükle ve işle"} <span>→</span>
          </button>
        )}
      </div>
      <div className="uploader-state-note">{statusLine}</div>
    </div>
  );
}
