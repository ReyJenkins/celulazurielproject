import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Papel = "Master" | "Admin" | "Comum";
export type StatusAcesso = "Pendente" | "Aprovado" | "Bloqueado";
export type Profile = { id: string; email: string | null; nome: string | null; papel: Papel; status_acesso: StatusAcesso };

/** Sessão atual + perfil (papel e status de acesso). Segurança real fica no RLS. */
export function useLeader() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async (nextUser: User | null) => {
      if (!active) return;
      setUser(nextUser);
      if (!nextUser) { setProfile(null); setLoading(false); return; }
      const { data } = await supabase
        .from("profiles")
        .select("id, email, nome, papel, status_acesso")
        .eq("id", nextUser.id)
        .maybeSingle();
      if (!active) return;
      setProfile((data as Profile | null) ?? null);
      setLoading(false);
    };
    void supabase.auth.getUser().then(({ data }) => load(data.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void load(session?.user ?? null);
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  const approved = profile?.status_acesso === "Aprovado";
  return {
    user,
    profile,
    loading,
    approved,
    isMaster: approved && profile?.papel === "Master",
    isLeader: approved && (profile?.papel === "Master" || profile?.papel === "Admin"),
  };
}
