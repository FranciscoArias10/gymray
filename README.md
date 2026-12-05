# GymRay

Aplicación móvil de gestión para gimnasios construida con **Expo + React Native**. Permite registrar entradas y membresías, controlar la caja diaria, administrar clientes y gestionar recepcionistas desde una sola app multiplataforma (iOS, Android y Web).

## Características

- **Registro de entradas**: cobro por día o acceso gratis para socios con membresía activa.
- **Membresías**: venta y renovación por planes (semanal, mensual, trimestral), con fechas de vencimiento y avisos de renovación.
- **Clientes**: alta, búsqueda, historial de visitas y eliminación automática de clientes de un solo día.
- **Caja diaria**:
  - Apertura de caja indicando el efectivo inicial.
  - Fondo para vueltos y retiros del dueño.
  - Cierre de caja con efectivo esperado vs. contado y cálculo de diferencias.
  - Historial de movimientos y resumen semanal.
- **Recepción**: cuentas de recepcionista con permisos limitados, creadas por el dueño.
- **Multi-sede y roles**: panel de administrador para gestionar gimnasios y facturación.
- **Facturación**: período de prueba, estado de pago, suspensión y control de acceso (completo / solo lectura / bloqueado).

## Tecnologías

- [Expo](https://docs.expo.dev/) ~58
- [React Native](https://reactnative.dev/) 0.88 + React 19
- TypeScript
- React Native Web
- AsyncStorage (persistencia local)
- `react-native-svg`, `expo-linear-gradient`, `expo-image-picker`, `expo-font`

## Requisitos

- Node.js (LTS)
- npm
- App **Expo Go** o un emulador/simulador para probar en dispositivo

## Instalación

```bash
npm install
```

## Ejecutar el proyecto

```bash
npm start        # inicia el servidor de desarrollo de Expo
npm run android  # abre en Android
npm run ios      # abre en iOS
npm run web      # abre en el navegador
```

## Scripts

| Script            | Descripción                          |
| ----------------- | ------------------------------------ |
| `npm start`       | Inicia el servidor de Expo           |
| `npm run android` | Ejecuta en Android                   |
| `npm run ios`     | Ejecuta en iOS                       |
| `npm run web`     | Ejecuta en Web                       |
| `npm run lint`    | Ejecuta el linter (Expo ESLint)      |

Verificación de tipos:

```bash
npx tsc --noEmit
```

## Estructura del proyecto

```text
.
├── App.tsx               # Shell de la app, navegación principal y modales
├── index.ts              # Punto de entrada de Expo
├── app.json              # Configuración de Expo
├── src/
│   ├── store.ts          # Estado global, lógica de negocio y persistencia
│   ├── theme.ts          # Colores, tipografías y helpers de tema
│   ├── ui.tsx            # Componentes de UI reutilizables (Sheet, botones, filas…)
│   ├── icons.tsx         # Iconos SVG
│   ├── validation.ts     # Validaciones de datos
│   ├── assets/           # Imágenes
│   └── screens/          # Pantallas: Home, Clients, CheckIn, CloseCash, OpenCash,
│                         # CashMove, History, Staff, Settings, Account, Admin, Login
└── assets/               # Iconos y splash de la app
```

## Roles de usuario

- **Dueño del gimnasio**: acceso completo a clientes, caja, historial, personal y ajustes.
- **Recepcionista**: acceso limitado a registrar entradas y consultar clientes.
- **Administrador**: gestión de gimnasios, facturación y suspensión de cuentas.

## Persistencia

Los datos se guardan localmente en el dispositivo con `AsyncStorage` (clave `gymray-v1`). No se requiere backend ni conexión a servidor.

## Licencia

Proyecto privado.
