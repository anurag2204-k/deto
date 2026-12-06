'use client';

import { useState, useEffect, use, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { NoteEditor } from '@/components/NoteEditor';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getNote, updateNote, deleteNote, getMe } from '@/lib/api';
import { Note, TopicFile, TopicLink } from '@/lib/types';
import {
  ArrowLeft,
  Edit3,
  Trash2,
  Clock,
  BookOpen,
  List,
  Type,
  Share2,
  Check,
  ExternalLink,
  FileText,
  Download,
} from 'lucide-react';

interface HeadingItem {
  id: string;
  text: string;
  level: number;
}

function extractHeadings(markdown: string): HeadingItem[] {
  const headings: HeadingItem[] = [];
  const lines = markdown.split('\n');

  for (const line of lines) {
    const match = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (match) {
      const level = match[1].length;
      const text = match[2].trim();
      const id = text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-');
      headings.push({ id, text, level });
    }
  }

  return headings;
}

function NoteDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [fontSize, setFontSize] = useState<'normal' | 'large'>('normal');
  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMe().then((res) => setIsOwner(res.isOwner)).catch(() => setIsOwner(false));

    getNote(id)
      .then((data) => {
        setNote(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load note');
        setLoading(false);
      });
  }, [id]);

  const headings = note?.content ? extractHeadings(note.content) : [];
  const words = note?.content ? note.content.trim().split(/\s+/).filter(Boolean).length : 0;
  const readMinutes = Math.max(1, Math.ceil(words / 200));

  const handleSave = async (data: {
    title: string;
    studiedOn: string;
    notes?: string;
    links: TopicLink[];
    files: TopicFile[];
  }) => {
    const updated = await updateNote(id, {
      title: data.title,
      content: data.notes,
      links: data.links,
      files: data.files,
    });
    setNote(updated);
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (confirm(`Permanently delete "${note?.title}"?`)) {
      await deleteNote(id);
      router.push('/');
    }
  };

  const copyPageLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const scrollToHeading = (headingId: string) => {
    const el = document.getElementById(headingId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090a10] text-slate-500 dark:text-zinc-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs">Opening note...</span>
        </div>
      </div>
    );
  }

  if (error || !note) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#090a10] text-slate-500 dark:text-zinc-400 gap-4 p-4 text-center">
        <p className="text-red-500 dark:text-red-400 text-sm">{error || 'Note not found'}</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/')}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  if (isEditing && isOwner) {
    return (
      <NoteEditor
        mode="note"
        initialNote={note}
        isEditing={true}
        onSave={handleSave}
        onCancel={() => setIsEditing(false)}
        onDelete={handleDelete}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090a10] text-slate-900 dark:text-[#f8fafc] selection:bg-indigo-500/30 transition-colors">
      {/* Top sticky Reader bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#090a10]/90 backdrop-blur-xl px-3 sm:px-4 py-2.5 sm:py-3 transition-colors">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/')}
              className="gap-1 sm:gap-1.5 text-xs text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 px-2 sm:px-3 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </Button>
            <span className="text-slate-300 dark:text-zinc-600">/</span>
            <span className="text-xs text-slate-700 dark:text-zinc-400 font-medium truncate max-w-[120px] sm:max-w-[280px]">
              {note.title}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFontSize(fontSize === 'normal' ? 'large' : 'normal')}
              className="hidden sm:inline-flex h-8 px-2.5 text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 text-xs gap-1"
              title="Toggle comfortable reading size"
            >
              <Type className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{fontSize === 'normal' ? 'A+' : 'A-'}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={copyPageLink}
              className="h-8 px-2 sm:px-2.5 text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 text-xs gap-1"
              title="Copy note link"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            </Button>

            {isOwner && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="h-8 px-2.5 sm:px-3 text-xs border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 gap-1 sm:gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleDelete}
                  className="h-8 px-2 text-slate-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10"
                  title="Delete note"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col lg:flex-row gap-8">
        <article className="flex-1 min-w-0 space-y-6">
          <div className="space-y-3 border-b border-slate-200/80 dark:border-white/10 pb-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-[11px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/20">
                Note
              </Badge>
              <span className="text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {readMinutes} min read • {words} words
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              {note.title}
            </h1>
          </div>

          {/* Note Body */}
          {note.content ? (
            <div className={fontSize === 'large' ? 'text-base sm:text-lg leading-relaxed' : 'text-sm sm:text-base leading-relaxed'}>
              <MarkdownRenderer content={note.content} />
            </div>
          ) : (
            <p className="text-sm text-slate-400 dark:text-zinc-500 italic">
              This note has no written content yet.
            </p>
          )}

          {/* Attached Links */}
          {note.links && note.links.length > 0 && (
            <div className="pt-6 border-t border-slate-200/80 dark:border-white/10 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Referenced Links ({note.links.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {note.links.map((link, idx) => (
                  <a
                    key={idx}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-zinc-900/60 hover:border-indigo-500/40 transition-colors group"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-zinc-200 truncate">
                      {link.label || link.url}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Attached Files */}
          {note.files && note.files.length > 0 && (
            <div className="pt-6 border-t border-slate-200/80 dark:border-white/10 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Attached Files ({note.files.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {note.files.map((file) => (
                  <a
                    key={file.fileId}
                    href={`/api/files/${file.fileId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-zinc-900/60 hover:border-indigo-500/40 transition-colors group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                      <span className="text-xs font-medium text-slate-800 dark:text-zinc-200 truncate">
                        {file.name}
                      </span>
                    </div>
                    <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </article>

        {/* Table of Contents */}
        {headings.length > 0 && (
          <aside className="hidden lg:block w-60 shrink-0">
            <div className="sticky top-24 p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-zinc-900/40 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-300">
                <List className="w-3.5 h-3.5 text-indigo-500" />
                <span>On this note</span>
              </div>
              <nav className="space-y-1.5">
                {headings.map((h, i) => (
                  <button
                    key={`${h.id}-${i}`}
                    type="button"
                    onClick={() => scrollToHeading(h.id)}
                    className={`block w-full text-left text-xs text-slate-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 truncate transition-colors ${
                      h.level === 2 ? 'pl-2' : h.level === 3 ? 'pl-4' : ''
                    }`}
                  >
                    {h.text}
                  </button>
                ))}
              </nav>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}

export default function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090a10] text-slate-500 dark:text-zinc-400">
          <BookOpen className="w-5 h-5 animate-pulse" />
        </div>
      }
    >
      <NoteDetailContent params={params} />
    </Suspense>
  );
}
