import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getDb } from '@/lib/mongodb';
import { requireOwner } from '@/lib/auth';
import {
  validateTitle,
  validateNotes,
  sanitizeLinks,
  sanitizeFiles,
} from '@/lib/validate';
import { NoteDoc, serializeNote } from '@/lib/types';

export async function GET() {
  try {
    const db = await getDb();
    const collection = db.collection<NoteDoc>('notes');

    const docs = await collection
      .find({}, { projection: { _id: 1, title: 1, updatedAt: 1 } })
      .sort({ updatedAt: -1, createdAt: -1 })
      .toArray();

    return NextResponse.json(
      docs.map((d) => ({
        _id: d._id.toString(),
        title: d.title,
        updatedAt: d.updatedAt instanceof Date ? d.updatedAt.toISOString() : String(d.updatedAt),
      }))
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = requireOwner(request);
  if (authError) return authError;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const titleVal = validateTitle(body.title);
  if (!titleVal.valid) {
    return NextResponse.json({ error: titleVal.error }, { status: 400 });
  }

  const contentVal = validateNotes(body.content);
  if (!contentVal.valid) {
    return NextResponse.json({ error: contentVal.error }, { status: 400 });
  }

  const linksVal = sanitizeLinks(body.links);
  if (!linksVal.valid) {
    return NextResponse.json({ error: linksVal.error }, { status: 400 });
  }

  const filesVal = sanitizeFiles(body.files);
  if (!filesVal.valid) {
    return NextResponse.json({ error: filesVal.error }, { status: 400 });
  }

  try {
    const db = await getDb();
    const collection = db.collection<NoteDoc>('notes');
    const now = new Date();

    const newNote: NoteDoc = {
      _id: new ObjectId(),
      title: titleVal.value!,
      content: contentVal.value,
      links: linksVal.value,
      files: filesVal.value,
      createdAt: now,
      updatedAt: now,
    };

    await collection.insertOne(newNote);
    return NextResponse.json(serializeNote(newNote), { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    );
  }
}
