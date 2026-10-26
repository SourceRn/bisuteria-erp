import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "../services/supabase";
import { loginApi, getMiRol, getUsuarioActual } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [perfil, setPerfil] = useState(null); // fila de "usuarios"
  const [acceso, setAcceso] = useState(null); // { rol, etiqueta, modulos }
  const [errorAcceso, setErrorAcceso] = useState(null);
  const [cargando, setCargando] = useState(true);

  const cargarAcceso = useCallback(async () => {
    setErrorAcceso(null);
    try {
      const [rol, me] = await Promise.all([getMiRol(), getUsuarioActual()]);
      setAcceso(rol);
      setPerfil(me);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        // cuenta desactivada, sin perfil o token invalido: se cierra la sesion
        await supabase.auth.signOut();
        setSession(null);
        setPerfil(null);
        setAcceso(null);
      } else {
        setErrorAcceso(err.message); // por ejemplo, la API esta caida
      }
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) await cargarAcceso();
      setCargando(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((evento, nuevaSesion) => {
      setSession(nuevaSesion);
      if (evento === "SIGNED_OUT") {
        setPerfil(null);
        setAcceso(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [cargarAcceso]);

  async function login(correo, password) {
    const datos = await loginApi(correo, password); // valida credenciales, rol y cuenta activa
    const { data, error } = await supabase.auth.setSession({
      access_token: datos.access_token,
      refresh_token: datos.refresh_token,
    });
    if (error) throw new Error(error.message);

    setSession(data.session);
    setPerfil(datos.usuario);
    setAcceso({ rol: datos.usuario.rol, etiqueta: datos.etiqueta_rol, modulos: datos.modulos });
  }

  async function logout() {
    await supabase.auth.signOut();
  }

  const value = {
    session,
    usuario: session?.user || null,
    perfil,
    acceso,
    errorAcceso,
    cargando,
    login,
    logout,
    recargarAcceso: cargarAcceso,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}