# Soporte TI DIF Académico

Prototipo Expo/React Native para la Actividad 8. Incluye autenticación con Firebase, CRUD de reportes e inventario y acceso a Firestore mediante API REST.

## Configuración rápida

1. En Firebase Console abre **Configuración del proyecto > Tus apps** y copia la clave de la app web.
2. Crea `.env` a partir de `.env.example`:

```text
EXPO_PUBLIC_FIREBASE_PROJECT_ID=soporte-ti-dif-academico
EXPO_PUBLIC_FIREBASE_API_KEY=TU_API_KEY
```

3. Crea en Firebase Authentication un usuario de prueba con correo y contraseña.
4. Ejecuta `npm install` y después `npx expo start`.
5. Abre el proyecto en Expo Go o en el navegador web.

La app demuestra inicio de sesión, creación, consulta, actualización y eliminación. Las reglas recomendadas están en `firestore.rules`.
