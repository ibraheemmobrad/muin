// معاينة البطاقة داخل الشاشة: الصورة نفسها التي تُشارَك، ووصفها مكتوبًا لقارئ الشاشة
import { useEffect, useState } from 'react';
import * as S from './state';
import * as E from './engine';
import type { Kind, Student } from './model';

export function CardPreview({ s, kind, ak }: { s: Student; kind: 'card' | 'appt'; ak?: Kind }) {
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  const [fail, setFail] = useState(false);
  const key = S.version() + '|' + s.id + '|' + kind + '|' + (ak || '');
  useEffect(() => {
    let url = '';
    let dead = false;
    setFail(false);
    (kind === 'card' ? S.cardFile(s) : S.apptFile(s, ak))
      .then(r => {
        if (dead) return;
        url = URL.createObjectURL(r.file);
        setSrc(url);
        setAlt(kind === 'card' ? E.describeCard(r.D as never) : E.describeAppt(r.D as never));
      })
      .catch(() => !dead && setFail(true));
    return () => {
      dead = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);
  if (fail)
    return (
      <p className="hint" role="status">
        تعذّر رسم المعاينة. يمكنك مشاركة البطاقة مباشرة.
      </p>
    );
  if (!src) return <p className="hint">أجهّز المعاينة…</p>;
  return (
    <figure className="preview">
      <img src={src} alt={alt} />
    </figure>
  );
}
