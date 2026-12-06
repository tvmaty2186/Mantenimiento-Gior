import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { ProveedorSesion, useSesion } from '@/lib/sesion';
import { useSeguimiento } from '@/lib/seguimiento';
import { useAvisosPush } from '@/lib/avisos';
import { useEnvioCola } from '@/lib/cola';
import { colores } from '@/theme';

/** Cada pantalla se muestra solo cuando corresponde: sin sesión → ingresar; sin empresa → elegirla; sin términos → aceptarlos. */
function Navegacion() {
  const { cargando, sesion, empresa, terminosOk } = useSesion();
  // Posición en horario laboral, solo con sesión, empresa y términos aceptados (ADR 060).
  const listo = sesion && empresa && terminosOk ? empresa.id : null;
  useSeguimiento(listo);
  // Avisos push: registra el celular y al tocar un aviso abre la OT (ADR 061).
  useAvisosPush(listo);
  // Lo hecho sin señal se manda solo cuando vuelve (ADR 062).
  useEnvioCola(listo, listo ? sesion!.user.id : null);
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
        <Stack.Screen name="index" options={{ title: textos.titulos.misOrdenes }} />
        <Stack.Screen name="ot/[id]" options={{ title: '' }} />
        <Stack.Screen name="formulario" options={{ title: '' }} />
        <Stack.Screen name="auditorias" options={{ title: textos.titulos.auditorias }} />
        <Stack.Screen name="auditoria/[id]" options={{ title: '' }} />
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
