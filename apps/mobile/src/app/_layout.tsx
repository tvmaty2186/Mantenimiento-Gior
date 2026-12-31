import { useEffect } from 'react';
import { Stack, router, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { ProveedorSesion, useSesion } from '@/lib/sesion';
import { letraLista, useLetra } from '@/lib/letra';
import { useSeguimiento } from '@/lib/seguimiento';
import { useAvisosPush } from '@/lib/avisos';
import { useEnvioCola } from '@/lib/cola';
import { empresaParaErrores, instalarReporteErrores, reportarError } from '@/lib/errores';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { BarraDerecha, BotonVolver } from '@/components/menus';
import { useAvisosSinLeer } from '@/lib/notificaciones';
import { colores, espacio } from '@/theme';
import { FAMILIA } from '@/utils/letra';

// Errores sin atrapar → base → GitHub (ADR 064).
instalarReporteErrores();

/**
 * Pantalla amable si una pantalla se rompe: avisa, reporta el error y deja probar de nuevo o ir al inicio
 * (ADR 064 y 180): nunca deja al técnico encerrado.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportarError(error, 'pantalla');
  }, [error]);
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: espacio.l, padding: espacio.l, backgroundColor: colores.fondo }}>
      <Aviso tono="peligro">{textos.mensajes.errorInesperado}</Aviso>
      <Boton grande onPress={() => void retry()}>{textos.botones.reintentar}</Boton>
      <Boton
        variante="secundario"
        onPress={() => {
          try {
            router.replace('/');
          } catch {
            // Sin navegación (se rompió la raíz): probar de nuevo es lo único posible.
          }
          void retry();
        }}
      >
        {textos.tecnicos.irAlInicio}
      </Boton>
    </ScrollView>
  );
}

/** Cada pantalla se muestra solo cuando corresponde: sin sesión → ingresar; sin empresa → elegirla; sin términos → aceptarlos. */
function Navegacion() {
  const { cargando, sesion, empresa, terminosOk } = useSesion();
  // Posición en horario laboral, solo con sesión, empresa y términos aceptados (ADR 060).
  const listo = sesion && empresa && terminosOk ? empresa.id : null;
  useSeguimiento(listo);
  // Avisos push: registra el celular y al tocar un aviso abre la OT (ADR 061).
  useAvisosPush(listo);
  // Campanita: cantidad de avisos sin leer (ADR 066).
  useAvisosSinLeer(listo);
  // Lo hecho sin señal se manda solo cuando vuelve (ADR 062).
  useEnvioCola(listo, listo ? sesion!.user.id : null);
  useEffect(() => empresaParaErrores(empresa?.id ?? null), [empresa?.id]);
  if (cargando && !sesion) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo }}>
        <ActivityIndicator size="large" color={colores.marca} />
      </View>
    );
  }
  const conSesion = !!sesion;
  // Toda pantalla adentro de la app: Volver a la izquierda y la barra (campanita y ⋮) a la derecha (ADR 084).
  const barra = { headerLeft: () => <BotonVolver />, headerBackVisible: false, headerRight: () => <BarraDerecha /> };
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colores.marca },
        headerTintColor: colores.sobreMarca,
        headerTitleStyle: letraLista() ? { fontFamily: FAMILIA['700'], fontWeight: 'normal' } : { fontWeight: '700' },
        contentStyle: { backgroundColor: colores.fondo },
      }}
    >
      <Stack.Protected guard={!conSesion}>
        <Stack.Screen name="ingresar" options={{ title: textos.titulos.appTecnicos }} />
      </Stack.Protected>
      <Stack.Protected guard={conSesion && !empresa}>
        <Stack.Screen name="empresa" options={{ title: textos.titulos.elegirEmpresa }} />
      </Stack.Protected>
      <Stack.Protected guard={conSesion && !!empresa && !terminosOk}>
        <Stack.Screen name="terminos" options={{ title: textos.titulos.terminosApp }} />
      </Stack.Protected>
      <Stack.Protected guard={conSesion && !!empresa && terminosOk}>
        <Stack.Screen
          name="index"
          options={{ title: textos.titulos.appTecnicos, headerRight: () => <BarraDerecha /> }}
        />
        <Stack.Screen name="almanaque" options={{ ...barra, title: textos.inicio.misOt }} />
        <Stack.Screen name="turnos" options={{ ...barra, title: textos.inicio.turnos }} />
        <Stack.Screen name="locales" options={{ ...barra, title: textos.inicio.locales }} />
        <Stack.Screen name="ot/[id]" options={{ ...barra, title: '' }} />
        <Stack.Screen name="formulario" options={{ ...barra, title: '' }} />
        <Stack.Screen name="auditorias" options={{ ...barra, title: textos.inicio.auditorias }} />
        <Stack.Screen name="avisos" options={{ ...barra, title: textos.titulos.avisos }} />
        <Stack.Screen name="aviso/[id]" options={{ ...barra, title: textos.titulos.avisos }} />
        <Stack.Screen name="devolucion/[id]" options={{ ...barra, title: textos.titulos.devolucionesPorFirmar }} />
        <Stack.Screen name="entrega/[id]" options={{ ...barra, title: textos.titulos.entregasPorConfirmar }} />
        <Stack.Screen name="perfil" options={{ ...barra, title: textos.inicio.credencial }} />
        <Stack.Screen name="mi-legajo" options={{ ...barra, title: textos.titulos.miLegajo }} />
        <Stack.Screen name="auditoria/[id]" options={{ ...barra, title: '' }} />
        <Stack.Screen name="materiales" options={{ ...barra, title: textos.titulos.misPedidosMateriales }} />
        <Stack.Screen name="pedir" options={{ ...barra, title: textos.titulos.pedirMateriales }} />
        <Stack.Screen name="problema" options={{ ...barra, title: textos.problemas.titulo }} />
        <Stack.Screen name="a-cargo" options={{ ...barra, title: textos.inicio.herramientas }} />
        <Stack.Screen name="vehiculo" options={{ ...barra, title: textos.vehiculos.asignado }} />
        <Stack.Screen name="recibir-vehiculo" options={{ ...barra, title: textos.vehiculos.recibir }} />
        <Stack.Screen name="documentos-vehiculo" options={{ ...barra, title: textos.vehiculos.documentacion }} />
        <Stack.Screen name="entregar-vehiculo" options={{ ...barra, title: textos.vehiculos.entregar }} />
        <Stack.Screen name="cuadrilla" options={{ ...barra, title: textos.titulos.miCuadrilla }} />
        <Stack.Screen name="informe" options={{ ...barra, title: textos.titulos.informeDiario }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Raiz() {
  const conLetra = useLetra();
  if (!conLetra) return <View style={{ flex: 1, backgroundColor: colores.fondo }} />;
  return (
    <ProveedorSesion>
      <StatusBar style="light" />
      <Navegacion />
    </ProveedorSesion>
  );
}
