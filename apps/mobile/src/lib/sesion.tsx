import type { SesionDTO, UsuarioDTO } from '@app/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { guardar, leer } from './almacen';
import { configurarSesion, llamar } from './api';

const CLAVE_TOKEN = 'sesion.token';

interface ValorSesion {
  cargando: boolean;
  usuario: UsuarioDTO | null;
  iniciar: (sesion: SesionDTO) => Promise<void>;
  cerrar: () => Promise<void>;
  actualizarUsuario: (u: UsuarioDTO) => void;
}

const Contexto = createContext<ValorSesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [usuario, setUsuario] = useState<UsuarioDTO | null>(null);

  const olvidar = useCallback(async () => {
    configurarSesion(null);
    setUsuario(null);
    await guardar(CLAVE_TOKEN, null);
  }, []);

  // Al abrir la app: si hay un token guardado, se valida contra la API.
  useEffect(() => {
    (async () => {
      const token = await leer(CLAVE_TOKEN);
      if (token) {
        configurarSesion(token, () => void olvidar());
        try {
          setUsuario(await llamar<UsuarioDTO>('/me'));
        } catch {
          // Sin conexión o token vencido: se vuelve a pedir el ingreso.
          await olvidar();
        }
      }
      setCargando(false);
    })();
  }, [olvidar]);

  const iniciar = useCallback(
    async (s: SesionDTO) => {
      configurarSesion(s.token, () => void olvidar());
      await guardar(CLAVE_TOKEN, s.token);
      setUsuario(s.usuario);
    },
    [olvidar],
  );

  const cerrar = useCallback(async () => {
    try {
      await llamar('/auth/salir', { metodo: 'POST' });
    } catch {
      // Aunque falle la llamada, se cierra localmente.
    }
    await olvidar();
  }, [olvidar]);

  const valor = useMemo(
    () => ({ cargando, usuario, iniciar, cerrar, actualizarUsuario: setUsuario }),
    [cargando, usuario, iniciar, cerrar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): ValorSesion {
  const v = useContext(Contexto);
  if (!v) throw new Error('useSesion fuera de ProveedorSesion');
  return v;
}

/** Para pantallas que solo se ven con sesión iniciada. */
export function useUsuario(): UsuarioDTO {
  const { usuario } = useSesion();
  if (!usuario) throw new Error('Pantalla protegida sin usuario');
  return usuario;
}
