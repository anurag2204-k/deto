import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getDb, getBucket } from '@/lib/mongodb';
import { requireOwner } from '@/lib/auth';
import {
  isValidObjectId,
  validateTitle,
  validateNotes,
  sanitizeLinks,
  sanitizeFiles,
} from '@/lib/validate';
import { NoteDoc, serializeNote } from '@/lib/types';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
    }

    const db = await getDb();
    const doc = await db.collection<NoteDoc>('notes').findOne({ _id: new ObjectId(id) });
    if (!doc) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    return NextResponse.json(serializeNote(doc));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = requireOwner(request);
  if (authError) return authError;

  const { id } = await context.params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const db = await getDb();
    const collection = db.collection<NoteDoc>('notes');
    const existing = await collection.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    const updates: Partial<NoteDoc> = {
      updatedAt: new Date(),
    };

    if (body.title !== undefined) {
      const titleVal = validateTitle(body.title);
      if (!titleVal.valid) {
        return NextResponse.json({ error: titleVal.error }, { status: 400 });
      }
      updates.title = titleVal.value!;
    }

    if (body.content !== undefined) {
      const contentVal = validateNotes(body.content);
      if (!contentVal.valid) {
        return NextResponse.json({ error: contentVal.error }, { status: 400 });
      }
      updates.content = contentVal.value;
    }

    if (body.links !== undefined) {
      const linksVal = sanitizeLinks(body.links);
      if (!linksVal.valid) {
        return NextResponse.json({ error: linksVal.error }, { status: 400 });
      }
      updates.links = linksVal.value;
    }

    if (body.files !== undefined) {
      const filesVal = sanitizeFiles(body.files);
      if (!filesVal.valid) {
        return NextResponse.json({ error: filesVal.error }, { status: 400 });
      }
      updates.files = filesVal.value;
    }

    await collection.updateOne({ _id: new ObjectId(id) }, { $set: updates });
    const updated = await collection.findOne({ _id: new ObjectId(id) });
    if (!updated) {
      return NextResponse.json({ error: 'Failed to retrieve updated note' }, { status: 500 });
    }

    return NextResponse.json(serializeNote(updated));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = requireOwner(request);
  if (authError) return authError;

  const { id } = await context.params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
  }

  try {
    const db = await getDb();
    const collection = db.collection<NoteDoc>('notes');
    const existing = await collection.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    if (existing.files && existing.files.length > 0) {
      const bucket = await getBucket();
      await Promise.all(
        existing.files.map((f) => bucket.delete(f.fileId).catch(() => {}))
      );
    }

    await collection.deleteOne({ _id: new ObjectId(id) });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    );
  }
}
