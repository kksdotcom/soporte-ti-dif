# Soporte TI DIF

Proyecto escolar de la materia Soluciones de Programación Móvil. Es un prototipo para registrar y dar seguimiento a solicitudes de soporte técnico y consultar un inventario de equipos.

La aplicación permite iniciar sesión, crear reportes, verlos, editar sus datos y eliminarlos. Está desarrollada con React Native y Expo. Utiliza Firebase Authentication para el acceso y Cloud Firestore para guardar la información.

## Ejecutar el proyecto

1. Instalar Node.js.
2. Descargar este repositorio e instalar las dependencias con `npm install`.
3. Copiar `.env.example` a `.env` y completar los datos del proyecto de Firebase.
4. Iniciar el proyecto con `npx expo start`.
5. Abrirlo en Expo Go o en un emulador Android.

Las reglas propuestas para la base de datos están en `firestore.rules`. La carpeta `tests` contiene pruebas de validación.

Este repositorio contiene el código del prototipo. El APK se entrega por separado junto con el reporte de la actividad.
