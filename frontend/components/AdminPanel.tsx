import { useCallback, useState } from "react";
import AdminSignIn from "@/components/AdminSignIn";
import AdminReservations from "@/components/AdminReservations";
import AdminCatalog from "@/components/AdminCatalog";
import AdminStockStatus from "@/components/AdminStockStatus";
import styles from "@/styles/Admin.module.css";

const TOKEN_KEY = "adminToken";

// Where the booksellers edit events, coups de cœur, hours and texts (Sanity Studio, the studio/ folder)
const STUDIO_URL = process.env.NEXT_PUBLIC_STUDIO_URL ?? "http://localhost:3333";

// Postgres: type AdminTab = "reservations" | "events" | "picks" | "catalog";
// Events and picks moved to Sanity: this admin keeps what the Express API manages
type AdminTab = "reservations" | "catalog";

const TABS: { value: AdminTab; label: string }[] = [
  { value: "reservations", label: "Réservations" },
  { value: "catalog", label: "Catalogue" },
];

export default function AdminPanel() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [tab, setTab] = useState<AdminTab>("reservations");

  function handleSignIn(newToken: string) {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
  }

  const handleSignOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }, []);

  if (!token) {
    return <AdminSignIn onSignIn={handleSignIn} />;
  }

  const tabProps = { token, onUnauthorized: handleSignOut };

  return (
    <section className={styles.panel}>
      <div className={styles.top}>
        <h1>Espace libraire</h1>
        <button className={styles.secondary} onClick={handleSignOut}>
          Se déconnecter
        </button>
      </div>

      <nav className={styles.tabs}>
        {TABS.map((item) => (
          <button
            key={item.value}
            className={item.value === tab ? `${styles.tab} ${styles.activeTab}` : styles.tab}
            onClick={() => setTab(item.value)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <p className={styles.muted}>
        Rencontres, coups de cœur, horaires et textes du site :{" "}
        <a href={STUDIO_URL} target="_blank" rel="noopener noreferrer">
          ouvrir le Studio
        </a>
      </p>

      <AdminStockStatus {...tabProps} />

      {tab === "reservations" && <AdminReservations {...tabProps} />}
      {tab === "catalog" && <AdminCatalog {...tabProps} />}
    </section>
  );
}
