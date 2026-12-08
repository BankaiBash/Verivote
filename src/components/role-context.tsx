"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Role = "voter" | "admin";

const STORAGE_KEY = "verivote-demo-role";

const RoleContext = createContext<{ role: Role; setRole: (r: Role) => void; hydrated: boolean }>({
  role: "voter",
  setRole: () => {},
  hydrated: false,
});

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<Role>("voter");
  const [hydrated, setHydrated] = useState(false);

  // Restore the persisted demo role after mount (keeps SSR markup stable).
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "voter" || saved === "admin") setRoleState(saved);
    setHydrated(true);
  }, []);

  const setRole = useCallback((r: Role) => {
    setRoleState(r);
    localStorage.setItem(STORAGE_KEY, r);
  }, []);

  return <RoleContext.Provider value={{ role, setRole, hydrated }}>{children}</RoleContext.Provider>;
}

export const useRole = () => useContext(RoleContext);
