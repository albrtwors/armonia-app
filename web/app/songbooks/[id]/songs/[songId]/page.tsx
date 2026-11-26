'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { get } from '@/lib/api';
import type { Songbook } from '@/lib/types';
import CommentsPanel from '@/components/CommentsPanel';
import SongDetail from '@/components/SongDetail';

export default function SongbookSongPage() {
  const params = useParams<{ id: string; songId: string }>();
  const songbookId = params.id;
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    get<{ songbook: Songbook }>(`/songbooks/${songbookId}`)
      .then((data) => {
        if (!cancelled) setDate(data.songbook.date ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [songbookId]);

  return (
    <div className="space-y-4">
      <Link className="btn btn-ghost" href={`/songbooks/${songbookId}`}>
        <ArrowLeft size={14} /> Cancionero
      </Link>
      {date ? (
        <p className="chip w-fit">
          <CalendarDays size={13} /> {date}
        </p>
      ) : null}
      <SongDetail songId={params.songId} />
      <CommentsPanel targetType="songbook" targetId={songbookId} />
    </div>
  );
}
