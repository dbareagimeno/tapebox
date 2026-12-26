import { useNotice } from '../state/NoticeContext';

export function Toast() {
  const notice = useNotice();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 top-[calc(0.75rem+env(safe-area-inset-top,0px))] z-[60] flex justify-center"
    >
      {notice && (
        <p className="rounded-full bg-white px-4 py-2.5 text-center text-sm font-semibold text-bg shadow-xl">
          {notice}
        </p>
      )}
    </div>
  );
}
