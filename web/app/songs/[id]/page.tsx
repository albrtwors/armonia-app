'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import SongDetail from '@/components/SongDetail';

export default function SongPage() {
  const params = useParams<{ id: string }>();
  return (
    <div className="space-y-4">
      <Link className="btn btn-ghost" href="/songs">
        <ArrowLeft size={14} /> Canciones
      </Link>
      <SongDetail songId={params.id} />
    </div>
  );
}
