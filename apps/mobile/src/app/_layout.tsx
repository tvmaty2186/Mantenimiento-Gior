import { useEffect } from 'react';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { ProveedorSesion, useSesion } from '@/lib/sesion';
import { useSeguimiento } from '@/lib/seguimiento';
import { useAvisosPush } from '@/lib/avisos';
import { useEnvioCola } from '@/lib/cola';
import { empresaParaErrores, instalarReporteErrores, reportarError } from '@/lib/errores';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { BarraDerecha, MenuOpciones, MenuPrincipal } from '@/components/menus';
import { useAvisosSinLeer } from '@/lib/notificaciones';
import { colores, espacio } from '@/theme';

// Errores sin atrapar → base → GitHub (ADR 064).
instalarReporteErrores();

/** Pantalla amable si una pantalla se rompe: avisa, reporta el error y deja probar de nuevo (ADR 064). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportarError(error, 'pantalla');
  }, [error]);
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: espacio.l, padding: espacio.l, backgroundColor: colores.fondo }}>
      <Aviso tono="peligro">{textos.mensajes.errorInesperado}</Aviso>
      <Boton onPress={() => void retry()}>{textos.botones.reintentar}</Boton>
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
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colores.marca },
        headerTintColor: colores.sobreMarca,
        headerTitleStyle: { fontWeight: '700' },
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
          options={{ title: textos.titulos.misOrdenes, headerLeft: () => <MenuPrincipal />, headerRight: () => <BarraDerecha /> }}
        />
        <Stack.Screen name="ot/[id]" options={{ title: '' }} />
        <Stack.Screen name="formulario" options={{ title: '' }} />
        <Stack.Screen name="auditorias" options={{ title: textos.titulos.auditorias, headerRight: () => <BarraDerecha /> }} />
        <Stack.Screen name="avisos" options={{ title: textos.titulos.avisos, headerRight: () => <MenuOpciones /> }} />
        <Stack.Screen name="aviso/[id]" options={{ title: textos.titulos.avisos }} />
        <Stack.Screen name="entrega/[id]" options={{ title: textos.titulos.entregasPorConfirmar }} />
        <Stack.Screen name="perfil" options={{ title: textos.titulos.miPerfil, headerRight: () => <BarraDerecha /> }} />
        <Stack.Screen name="auditoria/[id]" options={{ title: '' }} />
        <Stack.Screen name="materiales" options={{ title: textos.titulos.misPedidosMateriales, headerRight: () => <BarraDerecha /> }} />
        <Stack.Screen name="pedir" options={{ title: textos.titulos.pedirMateriales }} />
        <Stack.Screen name="a-cargo" options={{ title: textos.titulos.aMiCargo, headerRight: () => <BarraDerecha /> }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Raiz() {
  return (
    <ProveedorSesion>
      <StatusBar style="light" />
      <Navegacion />
    </ProveedorSesion>
  );
}
