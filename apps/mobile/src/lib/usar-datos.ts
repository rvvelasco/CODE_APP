import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { mensajeDeError } from './api';

/**
 * Carga datos de la API al entrar a la pantalla (y cada vez que se vuelve a
 * ella). Expone `recargar` para el gesto de deslizar hacia abajo.
 */
export function useDatos<T>(cargar: () => Promise<T>) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [recargando, setRecargando] = useState(false);
  const cargarRef = useRef(cargar);
  cargarRef.current = cargar;

  const ejecutar = useCallback(async (manual: boolean) => {
    if (manual) setRecargando(true);
    try {
      setDatos(await cargarRef.current());
      setError(null);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
      setRecargando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void ejecutar(false);
    }, [ejecutar]),
  );

  return { datos, setDatos, error, cargando, recargando, recargar: () => ejecutar(true) };
}
