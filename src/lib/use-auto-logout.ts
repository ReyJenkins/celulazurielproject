import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutos (1.800.000 ms)
const ACTIVITY_THROTTLE_MS = 1000; // Throttle para não reiniciar o timer repetidamente a cada pixel de movimento

export function useAutoLogout() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const isAuthenticatedRef = useRef<boolean>(false);

  useEffect(() => {
    let mounted = true;

    const performLogout = async () => {
      if (!mounted) return;
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error("Erro ao realizar logout por inatividade:", err);
      }
      toast.warning("Sua sessão expirou por inatividade (30 minutos). Faça login novamente.");
      // Redireciona para a tela de autenticação da Área do Líder
      if (window.location.pathname !== "/admin") {
        window.location.href = "/admin";
      }
    };

    const resetTimer = () => {
      if (!isAuthenticatedRef.current) return;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(performLogout, INACTIVITY_TIMEOUT_MS);
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current > ACTIVITY_THROTTLE_MS) {
        lastActivityRef.current = now;
        resetTimer();
      }
    };

    // Monitora a sessão atual e alterações de estado de autenticação
    const initAuthListener = async () => {
      const { data } = await supabase.auth.getSession();
      isAuthenticatedRef.current = !!data.session?.user;
      if (isAuthenticatedRef.current) {
        resetTimer();
      }

      const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
        const isAuth = !!session?.user;
        isAuthenticatedRef.current = isAuth;
        if (isAuth) {
          resetTimer();
        } else if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
      });

      return authSub.subscription;
    };

    let authSubscription: { unsubscribe: () => void } | null = null;
    void initAuthListener().then((sub) => {
      authSubscription = sub;
    });

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];

    events.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      mounted = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      if (authSubscription) {
        authSubscription.unsubscribe();
      }
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
    };
  }, []);
}
