import { useEffect, useState } from "react";
import styles from "@/styles/Admin.module.css";
import type { AdminTabProps } from "@/types/AdminTabProps";
import type { StockImport } from "@/types/StockImport";
import { apiRequest } from "@/utils/api";

// The import runs every night: past a day and a half, one has been missed and Fanny must see it
const STALE_AFTER_HOURS = 36;

export default function AdminStockStatus({ token, onUnauthorized }: AdminTabProps) {
  // undefined = still loading, null = no import yet
  const [lastImport, setLastImport] = useState<StockImport | null | undefined>(undefined);

  useEffect(() => {
    apiRequest<{ lastImport: StockImport | null }>(`/stock/last-import/${token}`).then((data) => {
      if (!data) {
        return; // network error: the tabs below already say so, no need to repeat it here
      }
      if (!data.result) {
        onUnauthorized();
        return;
      }
      setLastImport(data.lastImport);
    });
  }, [token, onUnauthorized]);

  if (lastImport === undefined) {
    return null;
  }
  if (lastImport === null) {
    return <p className={styles.warning}>Aucun import de stock pour l’instant.</p>;
  }

  const importedAt = new Date(lastImport.importedAt);
  const isStale = Date.now() - importedAt.getTime() > STALE_AFTER_HOURS * 60 * 60 * 1000;
  const when = importedAt.toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });

  return (
    <p className={isStale ? styles.warning : styles.muted}>
      {isStale && "Attention, l’import automatique du stock semble arrêté. "}
      Stock mis à jour le {when} (fichier du {lastImport.fileDate}, {lastImport.lineCount} livres).
    </p>
  );
}
