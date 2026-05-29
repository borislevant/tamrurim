import { useEffect, useState } from "react";

// Non-blocking notice (SPEC §2.6): study mode keeps working from cache offline.
export function OfflineBanner() {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="bg-warn/15 text-text text-[13px] text-center py-2 px-4">
      אין חיבור לאינטרנט — מצב לימוד זמין במלואו במצב לא מקוון.
    </div>
  );
}
