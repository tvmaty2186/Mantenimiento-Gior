import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Pantalla } from '@/components/pantalla';
import { configurada } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import { mensajeError } from '@/utils/errores';
import { colores, letra } from '@/theme';

export default function Ingresar() {
  const [email, setEmail] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ingresar() {
    if (!email.trim() || !contrasena) {
      setError(textos.mensajes.credencialesInvalidas);
      return;
    }
    setEnviando(true);
    setError(null);
    // Sin "@": es el nombre de usuario (ADR 093). La base devuelve el mail solo si la
    // contraseña es correcta y corta después de varios intentos (ADR 102).
    let mail = email.trim();
    if (!mail.includes('@')) {
      const { data, error: eu } = await supabase.rpc('ingresar_con_usuario', { p_usuario: mail, p_contrasena: contrasena });
      if (eu) {
        setEnviando(false);
        setError(mensajeError(new Error(eu.message)));
        return;
      }
      mail = typeof data === 'string' ? data : `${mail}@usuario-inexistente.invalid`;
    }
    const { error: e } = await supabase.auth.signInWithPassword({ email: mail, password: contrasena });
    setEnviando(false);
    if (e) setError(mensajeError(e));
  }

  return (
    <Pantalla>
      <Text accessibilityRole="header" style={estilos.titulo}>{textos.titulos.ingresar}</Text>
      {!configurada ? <Aviso tono="peligro">{textos.mensajes.appSinConfigurar}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      <Campo
        etiqueta={textos.etiquetas.emailOUsuario}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
      />
      <Campo
        etiqueta={textos.etiquetas.contrasena}
        value={contrasena}
        onChangeText={setContrasena}
        contrasena
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={ingresar}
      />
      <Boton onPress={ingresar} cargando={enviando} deshabilitado={!configurada}>
        {textos.botones.ingresar}
      </Boton>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontSize: letra.titulo, fontWeight: '700', color: colores.texto },
});
