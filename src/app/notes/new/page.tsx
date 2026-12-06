'use client';

import { useRouter } from 'next/navigation';
import { NoteEditor } from '@/components/NoteEditor';
import { createNote } from '@/lib/api';
import { TopicFile, TopicLink } from '@/lib/types';

export default function NewNotePage() {
  const router = useRouter();

  const handleSave = async (data: {
    title: string;
    studiedOn: string;
    notes?: string;
    links: TopicLink[];
    files: TopicFile[];
  }) => {
    const created = await createNote({
      title: data.title,
      content: data.notes,
      links: data.links,
      files: data.files,
    });
    router.push(`/notes/${created._id}`);
    router.refresh();
  };

  return (
    <NoteEditor
      mode="note"
      onSave={handleSave}
      onCancel={() => router.push('/')}
    />
  );
}
