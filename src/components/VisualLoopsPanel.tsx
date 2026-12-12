import { useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import type { VideoLoopItem } from '../types/media';
import { getSourceLabel, SourceIcon } from './SourceIcon';

interface VisualLoopsPanelProps {
  visualLoops: VideoLoopItem[];
  activeVisual: VideoLoopItem;
  onSelectVisual: (item: VideoLoopItem) => void;
  onAddVideoUrl: (url: string, title?: string) => void;
  onUploadLocalVideo: (file: File) => void;
  onDeleteCustomVisual: (id: string) => void;
  videoSpeed: number;
  onChangeVideoSpeed: (rate: number) => void;
  loopsSectionRef: React.RefObject<HTMLDivElement | null>;
}

export function VisualLoopsPanel({
  visualLoops,
  activeVisual,
  onSelectVisual,
  onAddVideoUrl,
  onUploadLocalVideo,
  onDeleteCustomVisual,
  videoSpeed,
  onChangeVideoSpeed,
  loopsSectionRef,
}: VisualLoopsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoTitleInput, setVideoTitleInput] = useState('');

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = videoUrlInput.trim();
    if (!trimmed) return;
    onAddVideoUrl(trimmed, videoTitleInput.trim() || undefined);
    setVideoUrlInput('');
    setVideoTitleInput('');
    setShowUrlForm(false);
  };

  return (
    <div
      ref={loopsSectionRef}
      id="loops"
      className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            Looping Visualizer Videos &amp; Scenes
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Plays continuously in loop behind the audio visualizer. Supports MP4, WebM, and animated GIFs
            from GitHub, Google Drive, Local Folders, Dropbox / R2 / S3 links, or uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(activeVisual.kind === 'video' || activeVisual.kind === 'gif') && (
            <div
              role="group"
              aria-label="Loop playback speed"
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5"
            >
              {[0.5, 0.75, 1, 1.25].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangeVideoSpeed(rate)}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    videoSpeed === rate
                      ? 'bg-[var(--card)] text-[var(--pink)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {rate}×
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowUrlForm((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Video / GIF URL</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Video / GIF</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*,image/gif,.gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadLocalVideo(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Inline Add Video URL Form */}
      {showUrlForm && (
        <form
          onSubmit={handleUrlSubmit}
          className="mt-3 flex flex-col gap-2.5 border-t border-[var(--border)] pt-3 sm:flex-row sm:items-center"
        >
          <input
            type="url"
            required
            value={videoUrlInput}
            onChange={(e) => setVideoUrlInput(e.target.value)}
            placeholder="https://raw.githubusercontent.com/user/repo/main/loop.mp4"
            className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
          />
          <input
            type="text"
            value={videoTitleInput}
            onChange={(e) => setVideoTitleInput(e.target.value)}
            placeholder="Optional title"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none sm:w-44"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              className="rounded-lg bg-[var(--pink)] px-3.5 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] whitespace-nowrap cursor-pointer"
            >
              Save Loop
            </button>
            <button
              type="button"
              onClick={() => setShowUrlForm(false)}
              className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Loops Grid */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visualLoops.map((item) => {
          const isSelected = item.id === activeVisual.id;
          const canDelete =
            Boolean(item.localDbKey) ||
            item.source === 'url' ||
            item.source === 'cloud' ||
            item.source === 'gdrive' ||
            item.source === 'folder';
          const requiresAuthThumb = item.source === 'gdrive' || Boolean(item.isPrivateRepo);

          return (
            <div
              key={item.id}
              className={`group relative overflow-hidden rounded-lg border transition-colors ${
                isSelected
                  ? 'border-[var(--rose)] bg-black'
                  : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--rose)]/50'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectVisual(item)}
                className="block w-full text-left cursor-pointer"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  {requiresAuthThumb ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[var(--card)] to-black">
                      <SourceIcon
                        source={item.source}
                        cloudProvider={item.cloudProvider}
                        className="h-6 w-6"
                      />
                      <span className="font-mono text-[10px] text-[var(--muted)]">
                        {item.format}
                      </span>
                    </div>
                  ) : item.posterUrl ? (
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : item.isLiveStream || item.url.toLowerCase().includes('.m3u8') ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#1B1016] via-[var(--card)] to-black">
                      <SourceIcon
                        source={item.source}
                        cloudProvider={item.cloudProvider}
                        className="h-6 w-6 text-[var(--pink)]"
                      />
                      <span className="font-mono text-[10px] font-semibold tracking-wider text-[var(--rose)]">
                        {item.format || 'LIVE TV'}
                      </span>
                    </div>
                  ) : item.kind === 'backdrop' || item.kind === 'gif' ? (
                    <img
                      src={item.url}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <video
                      src={item.url}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                </div>

                <div className="px-2.5 py-2">
                  <p
                    className={`truncate text-xs font-medium ${
                      isSelected ? 'text-[var(--pink)]' : 'text-[var(--text)]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px] text-[var(--muted)]">
                    <SourceIcon
                      source={item.source}
                      cloudProvider={item.cloudProvider}
                      className="h-3 w-3"
                    />
                    <span className="truncate">
                      {item.repoSlug || getSourceLabel(item.source, item.cloudProvider)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">{item.format}</span>
                  </p>
                </div>
              </button>

              {canDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteCustomVisual(item.id);
                  }}
                  aria-label={`Remove ${item.title}`}
                  className="absolute top-1.5 right-1.5 rounded-md bg-black/75 p-1.5 text-[var(--text)] opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 hover:bg-red-600 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
