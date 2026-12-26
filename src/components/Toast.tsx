import { useNotice } from '../state/NoticeContext';

export function Toast() {
  const notice = useNotice();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 z-[60] flex justify-center"
      style={{ bottom: 'calc(9rem + env(safe-area-inset-bottom, 0px))' }}
    >
      {notice && (
        <p className="rounded-full bg-white px-4 py-2.5 text-center text-sm font-semibold text-bg shadow-xl">
          {notice}
        </p>
      )}
    </div>
  );
}
